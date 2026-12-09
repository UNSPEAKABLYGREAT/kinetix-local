import { ArrayBufferTarget, Muxer } from 'mp4-muxer';
import { type AdvertAudioMixMode, renderAdvertMasterAudio } from './advertAudio';
import {
  ADVERT_DURATION_SEC,
  type AdvertAspect,
  getAdvertDimensions,
  renderAdvertFrame,
} from './advertRenderer';
import { yieldToMain } from './yieldToMain';

export interface AdvertExportResult {
  blob: Blob;
  extension: 'mp4' | 'webm';
  mimeType: string;
}

export async function exportAdvertVideo(params: {
  aspect: AdvertAspect;
  quality?: 'fast-720p' | 'ultra-1080p';
  audioMode?: AdvertAudioMixMode | 'silent';
  onProgress: (progress: number, message: string) => void;
  signal?: AbortSignal;
}): Promise<AdvertExportResult> {
  const {
    aspect,
    quality = 'fast-720p',
    audioMode = 'full',
    onProgress,
    signal,
  } = params;
  const { width, height, fps } = getAdvertDimensions(aspect, quality);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) throw new Error('Canvas 2D unavailable.');

  onProgress(0.03, audioMode === 'silent' ? 'Preparing video encoder...' : 'Mixing narrator & soundtrack audio...');
  const audioBuffer =
    audioMode === 'silent' ? null : await renderAdvertMasterAudio(audioMode);

  if (typeof VideoEncoder !== 'undefined' && typeof VideoFrame !== 'undefined') {
    const codec =
      quality === 'fast-720p'
        ? 'avc1.42E01F'
        : aspect === '9:16' || width > 1280
        ? 'avc1.640032'
        : 'avc1.640028';
    const support = await VideoEncoder.isConfigSupported({
      codec,
      width,
      height,
      bitrate: quality === 'fast-720p' ? 3_800_000 : 8_500_000,
      framerate: fps,
      latencyMode: quality === 'fast-720p' ? 'realtime' : 'quality',
    }).catch(() => ({ supported: false }));

    const fallbackCodec = support.supported ? codec : 'avc1.4d002a';

    const canEncodeAac =
      Boolean(audioBuffer) &&
      typeof AudioEncoder !== 'undefined' &&
      typeof AudioData !== 'undefined' &&
      (await AudioEncoder.isConfigSupported({
        codec: 'mp4a.40.2',
        sampleRate: audioBuffer!.sampleRate,
        numberOfChannels: 2,
        bitrate: 128_000,
      })
        .then((s) => Boolean(s.supported))
        .catch(() => false));

    const muxer = new Muxer({
      target: new ArrayBufferTarget(),
      video: {
        codec: 'avc',
        width,
        height,
      },
      audio: canEncodeAac && audioBuffer
        ? {
            codec: 'aac',
            numberOfChannels: 2,
            sampleRate: audioBuffer.sampleRate,
          }
        : undefined,
      fastStart: 'in-memory',
      firstTimestampBehavior: 'offset',
    });

    let encoderError: Error | null = null;
    const videoEncoder = new VideoEncoder({
      output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
      error: (err) => {
        encoderError = err instanceof Error ? err : new Error(String(err));
      },
    });

    videoEncoder.configure({
      codec: fallbackCodec,
      width,
      height,
      bitrate: quality === 'fast-720p' ? 3_800_000 : 8_500_000,
      framerate: fps,
      latencyMode: quality === 'fast-720p' ? 'realtime' : 'quality',
    });

    let audioEncoder: AudioEncoder | null = null;
    if (canEncodeAac && audioBuffer) {
      audioEncoder = new AudioEncoder({
        output: (chunk, meta) => muxer.addAudioChunk(chunk, meta),
        error: (err) => {
          encoderError = err instanceof Error ? err : new Error(String(err));
        },
      });
      audioEncoder.configure({
        codec: 'mp4a.40.2',
        sampleRate: audioBuffer.sampleRate,
        numberOfChannels: 2,
        bitrate: 128_000,
      });
    }

    const totalFrames = Math.round(ADVERT_DURATION_SEC * fps);
    const frameDurUs = Math.round(1_000_000 / fps);

    try {
      // Encode stereo AAC narrator + soundtrack mix with backpressure guard
      if (audioEncoder && audioBuffer) {
        onProgress(0.08, 'Encoding stereo narrator + synth mix...');
        const chunkSamples = audioBuffer.sampleRate; // 1.0s chunks
        const left = audioBuffer.getChannelData(0);
        const right = audioBuffer.getChannelData(Math.min(1, audioBuffer.numberOfChannels - 1));

        for (let offset = 0; offset < audioBuffer.length; offset += chunkSamples) {
          if (signal?.aborted) throw new DOMException('Cancelled', 'AbortError');
          if (encoderError) throw encoderError;

          while (audioEncoder.encodeQueueSize > 8) {
            await new Promise((r) => setTimeout(r, 8));
            if (signal?.aborted) throw new DOMException('Cancelled', 'AbortError');
          }

          const len = Math.min(chunkSamples, audioBuffer.length - offset);
          const planar = new Float32Array(len * 2);
          planar.set(left.subarray(offset, offset + len), 0);
          planar.set(right.subarray(offset, offset + len), len);

          const audioData = new AudioData({
            format: 'f32-planar',
            sampleRate: audioBuffer.sampleRate,
            numberOfFrames: len,
            numberOfChannels: 2,
            timestamp: Math.round((offset / audioBuffer.sampleRate) * 1_000_000),
            data: planar,
          });
          audioEncoder.encode(audioData);
          audioData.close();
        }
        await audioEncoder.flush();
      }

      // Encode H.264 video frames
      for (let i = 0; i < totalFrames; i++) {
        if (signal?.aborted) throw new DOMException('Cancelled', 'AbortError');
        if (encoderError) throw encoderError;

        while (videoEncoder.encodeQueueSize > 8) {
          await new Promise((r) => setTimeout(r, 8));
          if (signal?.aborted) throw new DOMException('Cancelled', 'AbortError');
        }

        const t = (i / totalFrames) * ADVERT_DURATION_SEC;
        renderAdvertFrame(ctx, width, height, t);

        const timestampUs = i * frameDurUs;
        const frame = new VideoFrame(canvas, { timestamp: timestampUs, duration: frameDurUs });
        videoEncoder.encode(frame, { keyFrame: i % (fps * 2) === 0 });
        frame.close();

        if (i % 12 === 0 || i === totalFrames - 1) {
          onProgress(
            0.14 + (i / totalFrames) * 0.82,
            `Rendering ${width}×${height} @ ${fps}fps (${Math.round(((i + 1) / totalFrames) * 100)}%)`
          );
          await yieldToMain();
        }
      }

      onProgress(0.97, 'Muxing narrated audio & video MP4...');
      await videoEncoder.flush();
      muxer.finalize();
      const { buffer } = muxer.target;
      const blob = new Blob([buffer], { type: 'video/mp4' });
      onProgress(
        1,
        `Ready! ${(blob.size / (1024 * 1024)).toFixed(2)} MB ${
          canEncodeAac ? 'Narrated MP4' : 'Video MP4'
        }`
      );
      return { blob, extension: 'mp4', mimeType: 'video/mp4' };
    } finally {
      try {
        if (audioEncoder && audioEncoder.state !== 'closed') audioEncoder.close();
      } catch {
        // ignore close error
      }
      try {
        if (videoEncoder.state !== 'closed') videoEncoder.close();
      } catch {
        // ignore close error
      }
    }
  }

  // Fallback WebM capture
  const stream = canvas.captureStream(24);
  const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
    ? 'video/webm;codecs=vp9'
    : 'video/webm';
  const recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 4_500_000 });
  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };

  const done = new Promise<Blob>((resolve) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: mime }));
  });

  recorder.start(150);
  const start = performance.now();
  while (true) {
    if (signal?.aborted) {
      recorder.stop();
      throw new DOMException('Cancelled', 'AbortError');
    }
    const elapsed = (performance.now() - start) / 1000;
    if (elapsed >= ADVERT_DURATION_SEC) break;
    renderAdvertFrame(ctx, width, height, elapsed);
    onProgress(0.1 + (elapsed / ADVERT_DURATION_SEC) * 0.85, 'Recording WebM advert...');
    await new Promise((r) => setTimeout(r, 16));
  }
  recorder.stop();
  const blob = await done;
  onProgress(1, 'Ready!');
  return { blob, extension: 'webm', mimeType: mime };
}
