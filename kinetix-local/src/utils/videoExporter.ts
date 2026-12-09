import { ArrayBufferTarget, Muxer } from 'mp4-muxer';
import type {
  CaptionSegment,
  CaptionStyle,
  CropConfig,
  ExportProgress,
  KeepSegment,
} from '../types/studio';
import { getOutputDimensions, renderStudioFrame } from './captionRenderer';
import { remapCaptionsToEditedTimeline } from './captions';
import { yieldToMain } from './yieldToMain';

export interface ExportVideoParams {
  videoUrl: string;
  audioBuffer: AudioBuffer | null;
  duration: number;
  keepSegments: KeepSegment[];
  skipSilences: boolean;
  crop: CropConfig;
  captions: CaptionSegment[];
  captionStyle: CaptionStyle;
  onProgress: (p: ExportProgress) => void;
  signal?: AbortSignal;
}

export interface ExportVideoResult {
  blob: Blob;
  extension: 'mp4' | 'webm';
  mimeType: string;
}

function resolveActiveSegments(
  keepSegments: KeepSegment[],
  skipSilences: boolean,
  duration: number
): KeepSegment[] {
  if (!skipSilences || keepSegments.length === 0) {
    return [{ id: 'full', start: 0, end: duration, enabled: true }];
  }
  const active = keepSegments
    .filter((s) => s.enabled && s.end > s.start + 0.02)
    .sort((a, b) => a.start - b.start);
  if (active.length === 0) {
    return [{ id: 'full', start: 0, end: duration, enabled: true }];
  }
  return active;
}

function mapOutTimeToSourceTime(
  outTimeSec: number,
  segments: KeepSegment[]
): number {
  let cursor = 0;
  for (const seg of segments) {
    const len = seg.end - seg.start;
    if (outTimeSec <= cursor + len || seg === segments[segments.length - 1]) {
      return Math.min(seg.end, seg.start + Math.max(0, outTimeSec - cursor));
    }
    cursor += len;
  }
  return segments[segments.length - 1].end;
}

async function seekVideoElement(video: HTMLVideoElement, targetSec: number): Promise<void> {
  const clampedTarget = Math.max(0, Math.min(targetSec, Math.max(0, (video.duration || targetSec) - 0.02)));
  if (Math.abs(video.currentTime - clampedTarget) < 0.008 && video.readyState >= 2) {
    return;
  }
  await new Promise<void>((resolve, reject) => {
    let settled = false;
    const cleanup = () => {
      clearTimeout(timer);
      video.removeEventListener('seeked', onSeeked);
      video.removeEventListener('error', onError);
    };
    const onSeeked = () => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve();
    };
    const onError = () => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error('Failed seeking source video during export.'));
    };
    const timer = setTimeout(onSeeked, 1200);
    video.addEventListener('seeked', onSeeked, { once: true });
    video.addEventListener('error', onError, { once: true });
    video.currentTime = clampedTarget;
  });
}

async function buildEditedAudioChannels(
  audioBuffer: AudioBuffer,
  segments: KeepSegment[],
  targetSampleRate = 48000
): Promise<{ left: Float32Array; right: Float32Array; sampleRate: number }> {
  const totalOutDuration = segments.reduce((s, seg) => s + (seg.end - seg.start), 0);
  const totalFrames = Math.max(1, Math.ceil(totalOutDuration * targetSampleRate));

  let sourceBuffer = audioBuffer;
  if (audioBuffer.sampleRate !== targetSampleRate) {
    const resampler = new OfflineAudioContext(
      2,
      Math.max(1, Math.ceil(audioBuffer.duration * targetSampleRate)),
      targetSampleRate
    );
    const src = resampler.createBufferSource();
    src.buffer = audioBuffer;
    src.connect(resampler.destination);
    src.start(0);
    sourceBuffer = await resampler.startRendering();
  }

  const srcLeft = sourceBuffer.getChannelData(0);
  const srcRight = sourceBuffer.numberOfChannels > 1 ? sourceBuffer.getChannelData(1) : srcLeft;

  const outLeft = new Float32Array(totalFrames);
  const outRight = new Float32Array(totalFrames);
  const fadeSamples = Math.min(240, Math.floor(targetSampleRate * 0.005));

  let writePos = 0;
  for (const seg of segments) {
    const startIdx = Math.max(0, Math.floor(seg.start * targetSampleRate));
    const endIdx = Math.min(srcLeft.length, Math.floor(seg.end * targetSampleRate));
    const count = Math.max(0, endIdx - startIdx);

    for (let i = 0; i < count && writePos + i < totalFrames; i++) {
      let env = 1;
      if (i < fadeSamples) env = i / fadeSamples;
      else if (count - 1 - i < fadeSamples) env = (count - 1 - i) / fadeSamples;

      outLeft[writePos + i] = srcLeft[startIdx + i] * env;
      outRight[writePos + i] = srcRight[startIdx + i] * env;
    }
    writePos += count;
  }

  return { left: outLeft, right: outRight, sampleRate: targetSampleRate };
}

async function pickSupportedVideoConfig(
  targetWidth: number,
  targetHeight: number,
  fps: number
): Promise<{ config: VideoEncoderConfig; width: number; height: number } | null> {
  if (typeof VideoEncoder === 'undefined') return null;

  const sizes = [
    { width: targetWidth, height: targetHeight },
    {
      width: Math.round(targetWidth * 0.6667) & ~1,
      height: Math.round(targetHeight * 0.6667) & ~1,
    },
  ];
  const codecs = ['avc1.4d002a', 'avc1.42001f', 'avc1.640028'];

  for (const sz of sizes) {
    for (const codec of codecs) {
      const cfg: VideoEncoderConfig = {
        codec,
        width: sz.width,
        height: sz.height,
        bitrate: sz.width >= 1080 ? 5_500_000 : 3_200_000,
        framerate: fps,
      };
      try {
        const res = await VideoEncoder.isConfigSupported(cfg);
        if (res.supported) {
          return { config: cfg, width: sz.width, height: sz.height };
        }
      } catch {
        // Try next codec/resolution
      }
    }
  }
  return null;
}

export async function exportEditedVideo(params: ExportVideoParams): Promise<ExportVideoResult> {
  const {
    videoUrl,
    audioBuffer,
    duration,
    keepSegments,
    skipSilences,
    crop,
    captions,
    captionStyle,
    onProgress,
    signal,
  } = params;

  onProgress({ phase: 'preparing', progress: 0.02, message: 'Preparing timeline & encoder...' });

  const activeSegments = resolveActiveSegments(keepSegments, skipSilences, duration);
  const totalOutDuration = activeSegments.reduce((s, seg) => s + (seg.end - seg.start), 0);
  const remappedCaptions = skipSilences
    ? remapCaptionsToEditedTimeline(captions, activeSegments)
    : captions;

  const { width: idealW, height: idealH } = getOutputDimensions(crop.aspectRatio);
  const fps = 30;
  const supportedVideo = await pickSupportedVideoConfig(idealW, idealH, fps);

  const hiddenVideo = document.createElement('video');
  hiddenVideo.src = videoUrl;
  hiddenVideo.muted = true;
  hiddenVideo.playsInline = true;
  hiddenVideo.preload = 'auto';

  if (hiddenVideo.readyState < 2) {
    await new Promise<void>((resolve, reject) => {
      const cleanup = () => {
        clearTimeout(timer);
        hiddenVideo.removeEventListener('loadeddata', onReady);
        hiddenVideo.removeEventListener('canplay', onReady);
        hiddenVideo.removeEventListener('error', onErr);
      };
      const onReady = () => {
        cleanup();
        resolve();
      };
      const onErr = () => {
        cleanup();
        reject(new Error('Could not load source video for export.'));
      };
      const timer = setTimeout(() => {
        cleanup();
        reject(new Error('Timed out waiting for video metadata during export.'));
      }, 10000);
      hiddenVideo.addEventListener('loadeddata', onReady, { once: true });
      hiddenVideo.addEventListener('canplay', onReady, { once: true });
      hiddenVideo.addEventListener('error', onErr, { once: true });
    });
  }

  if (!supportedVideo) {
    return exportViaMediaRecorderFallback({
      video: hiddenVideo,
      outWidth: idealW,
      outHeight: idealH,
      activeSegments,
      totalOutDuration,
      crop,
      remappedCaptions,
      captionStyle,
      onProgress,
      signal,
    });
  }

  try {
    return await exportViaWebCodecsMp4({
      hiddenVideo,
      audioBuffer,
      activeSegments,
      totalOutDuration,
      crop,
      remappedCaptions,
      captionStyle,
      supportedVideo,
      fps,
      onProgress,
      signal,
    });
  } catch (err) {
    if (signal?.aborted) throw err;
    onProgress({
      phase: 'encoding-video',
      progress: 0.05,
      message: 'Switching to compatible video saver...',
    });
    return exportViaMediaRecorderFallback({
      video: hiddenVideo,
      outWidth: idealW,
      outHeight: idealH,
      activeSegments,
      totalOutDuration,
      crop,
      remappedCaptions,
      captionStyle,
      onProgress,
      signal,
    });
  }
}

async function exportViaWebCodecsMp4(params: {
  hiddenVideo: HTMLVideoElement;
  audioBuffer: AudioBuffer | null;
  activeSegments: KeepSegment[];
  totalOutDuration: number;
  crop: CropConfig;
  remappedCaptions: CaptionSegment[];
  captionStyle: CaptionStyle;
  supportedVideo: { config: VideoEncoderConfig; width: number; height: number };
  fps: number;
  onProgress: (p: ExportProgress) => void;
  signal?: AbortSignal;
}): Promise<ExportVideoResult> {
  const {
    hiddenVideo,
    audioBuffer,
    activeSegments,
    totalOutDuration,
    crop,
    remappedCaptions,
    captionStyle,
    supportedVideo,
    fps,
    onProgress,
    signal,
  } = params;

  const { config: videoConfig, width: outWidth, height: outHeight } = supportedVideo;
  const canvas = document.createElement('canvas');
  canvas.width = outWidth;
  canvas.height = outHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not initialize 2D export canvas.');

  let audioEncoderSupported = false;
  if (audioBuffer && typeof AudioEncoder !== 'undefined') {
    try {
      const aRes = await AudioEncoder.isConfigSupported({
        codec: 'mp4a.40.2',
        sampleRate: 48000,
        numberOfChannels: 2,
        bitrate: 128_000,
      });
      audioEncoderSupported = Boolean(aRes.supported);
    } catch {
      audioEncoderSupported = false;
    }
  }

  const target = new ArrayBufferTarget();
  const muxer = new Muxer({
    target,
    video: {
      codec: 'avc',
      width: outWidth,
      height: outHeight,
    },
    audio: audioEncoderSupported
      ? {
          codec: 'aac',
          numberOfChannels: 2,
          sampleRate: 48000,
        }
      : undefined,
    fastStart: 'in-memory',
  });

  let encoderError: Error | null = null;

  const videoEncoder = new VideoEncoder({
    output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
    error: (err) => {
      encoderError = err;
    },
  });
  videoEncoder.configure(videoConfig);
  let audioEncoder: AudioEncoder | null = null;

  try {
    if (audioEncoderSupported && audioBuffer) {
      onProgress({ phase: 'encoding-audio', progress: 0.08, message: 'Preparing audio track...' });
      audioEncoder = new AudioEncoder({
        output: (chunk, meta) => muxer.addAudioChunk(chunk, meta),
        error: (err) => {
          encoderError = err;
        },
      });
      audioEncoder.configure({
        codec: 'mp4a.40.2',
        sampleRate: 48000,
        numberOfChannels: 2,
        bitrate: 128_000,
      });

      const { left, right, sampleRate } = await buildEditedAudioChannels(
        audioBuffer,
        activeSegments,
        48000
      );
      const chunkSize = 1024;
      for (let offset = 0; offset < left.length; offset += chunkSize) {
        if (signal?.aborted) throw new Error('Export cancelled.');
        const count = Math.min(chunkSize, left.length - offset);
        const planar = new Float32Array(count * 2);
        planar.set(left.subarray(offset, offset + count), 0);
        planar.set(right.subarray(offset, offset + count), count);

        const audioData = new AudioData({
          format: 'f32-planar',
          sampleRate,
          numberOfFrames: count,
          numberOfChannels: 2,
          timestamp: Math.round((offset / sampleRate) * 1_000_000),
          data: planar,
        });
        audioEncoder.encode(audioData);
        audioData.close();

        if (audioEncoder.encodeQueueSize > 24) {
          await new Promise((r) => setTimeout(r, 8));
        } else if (offset % (chunkSize * 40) === 0) {
          await yieldToMain();
        }
      }
      await audioEncoder.flush();
      audioEncoder.close();
      audioEncoder = null;
    }

    const totalFrames = Math.max(1, Math.ceil(totalOutDuration * fps));
    const frameDurationUs = Math.round(1_000_000 / fps);

    for (let frameIdx = 0; frameIdx < totalFrames; frameIdx++) {
      if (signal?.aborted) {
        throw new Error('Export cancelled.');
      }
      if (encoderError) throw encoderError;

      const outTimeSec = frameIdx / fps;
      const srcTimeSec = mapOutTimeToSourceTime(outTimeSec, activeSegments);
      await seekVideoElement(hiddenVideo, srcTimeSec);

      renderStudioFrame(
        ctx,
        hiddenVideo,
        hiddenVideo.videoWidth,
        hiddenVideo.videoHeight,
        outWidth,
        outHeight,
        crop,
        remappedCaptions,
        captionStyle,
        outTimeSec
      );

      const frame = new VideoFrame(canvas, {
        timestamp: Math.round(outTimeSec * 1_000_000),
        duration: frameDurationUs,
      });
      videoEncoder.encode(frame, { keyFrame: frameIdx % (fps * 2) === 0 });
      frame.close();

      if (videoEncoder.encodeQueueSize > 8) {
        await new Promise((r) => setTimeout(r, 8));
      }

      if (frameIdx === 0 || frameIdx % 4 === 0 || frameIdx === totalFrames - 1) {
        const pct = 0.15 + 0.8 * ((frameIdx + 1) / totalFrames);
        onProgress({
          phase: 'encoding-video',
          progress: pct,
          message: `Saving video ${Math.round(pct * 100)}% (${frameIdx + 1}/${totalFrames} frames)`,
        });
        await yieldToMain();
      }
    }

    onProgress({ phase: 'muxing', progress: 0.97, message: 'Finishing MP4 file...' });
    await videoEncoder.flush();
    if (encoderError) throw encoderError;

    muxer.finalize();
    const blob = new Blob([target.buffer], { type: 'video/mp4' });
    onProgress({ phase: 'done', progress: 1, message: 'Video ready to download!' });

    return { blob, extension: 'mp4', mimeType: 'video/mp4' };
  } finally {
    if (audioEncoder && audioEncoder.state !== 'closed') {
      try {
        audioEncoder.close();
      } catch {
        // Ignore cleanup errors
      }
    }
    if (videoEncoder.state !== 'closed') {
      try {
        videoEncoder.close();
      } catch {
        // Ignore cleanup errors
      }
    }
  }
}

async function exportViaMediaRecorderFallback(params: {
  video: HTMLVideoElement;
  outWidth: number;
  outHeight: number;
  activeSegments: KeepSegment[];
  totalOutDuration: number;
  crop: CropConfig;
  remappedCaptions: CaptionSegment[];
  captionStyle: CaptionStyle;
  onProgress: (p: ExportProgress) => void;
  signal?: AbortSignal;
}): Promise<ExportVideoResult> {
  const {
    video,
    outWidth,
    outHeight,
    activeSegments,
    totalOutDuration,
    crop,
    remappedCaptions,
    captionStyle,
    onProgress,
    signal,
  } = params;

  const canvas = document.createElement('canvas');
  canvas.width = outWidth;
  canvas.height = outHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable.');

  const stream = canvas.captureStream(30);
  const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
    ? 'video/webm;codecs=vp9'
    : 'video/webm';
  const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 4_000_000 });
  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };

  const done = new Promise<Blob>((resolve) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType }));
  });

  recorder.start(100);
  let outElapsed = 0;

  for (const seg of activeSegments) {
    if (signal?.aborted) {
      recorder.stop();
      throw new Error('Export cancelled.');
    }
    video.currentTime = seg.start;
    await video.play();

    await new Promise<void>((resolve) => {
      const tick = () => {
        if (signal?.aborted || video.currentTime >= seg.end || video.ended) {
          video.pause();
          resolve();
          return;
        }
        const currentOut = outElapsed + (video.currentTime - seg.start);
        renderStudioFrame(
          ctx,
          video,
          video.videoWidth,
          video.videoHeight,
          outWidth,
          outHeight,
          crop,
          remappedCaptions,
          captionStyle,
          currentOut
        );
        onProgress({
          phase: 'encoding-video',
          progress: Math.min(0.95, currentOut / Math.max(0.1, totalOutDuration)),
          message: `Recording fallback WebM (${Math.round((currentOut / Math.max(0.1, totalOutDuration)) * 100)}%)`,
        });
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    outElapsed += seg.end - seg.start;
  }

  recorder.stop();
  const blob = await done;
  onProgress({ phase: 'done', progress: 1, message: 'WebM export ready!' });
  return { blob, extension: 'webm', mimeType };
}
