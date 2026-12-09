import type { KeepSegment, SilenceDetectionConfig } from '../types/studio';
import { createFrameBudget } from './yieldToMain';

export interface DecodedAudioResult {
  samples16k: Float32Array;
  sampleRate: number;
  duration: number;
  audioBuffer: AudioBuffer;
}

/**
 * Decodes video/audio file locally in-browser and resamples a mono 16kHz Float32Array for Whisper & silence analysis.
 */
export async function extractAudioFromMedia(file: Blob): Promise<DecodedAudioResult> {
  const arrayBuffer = await file.arrayBuffer();
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  try {
    const audioBuffer = await ctx.decodeAudioData(arrayBuffer);
    const targetRate = 16000;
    const length = Math.max(1, Math.ceil(audioBuffer.duration * targetRate));
    const offline = new OfflineAudioContext(1, length, targetRate);
    const source = offline.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(offline.destination);
    source.start(0);
    const rendered = await offline.startRendering();
    return {
      samples16k: rendered.getChannelData(0),
      sampleRate: targetRate,
      duration: audioBuffer.duration,
      audioBuffer,
    };
  } finally {
    await ctx.close();
  }
}

/**
 * Computes normalized peak values [0..1] for rendering the waveform timeline without blocking UI.
 */
export async function computeWaveformPeaks(
  samples: Float32Array,
  peakCount = 240
): Promise<number[]> {
  if (samples.length === 0 || peakCount <= 0) return [];
  const checkBudget = createFrameBudget(50);
  const blockSize = Math.max(1, Math.floor(samples.length / peakCount));
  const peaks: number[] = new Array(peakCount).fill(0);
  let maxPeak = 0.001;

  for (let i = 0; i < peakCount; i++) {
    const start = i * blockSize;
    const end = Math.min(samples.length, start + blockSize);
    let peak = 0;
    for (let j = start; j < end; j++) {
      const abs = Math.abs(samples[j]);
      if (abs > peak) peak = abs;
    }
    peaks[i] = peak;
    if (peak > maxPeak) maxPeak = peak;
    if (i % 40 === 0) await checkBudget();
  }

  return peaks.map((p) => Number((p / maxPeak).toFixed(3)));
}

/**
 * Pure synchronous silence/speech detector suitable for both worker/async use and unit testing.
 */
export function detectSpeechSegmentsSync(
  samples: Float32Array,
  sampleRate: number,
  config: SilenceDetectionConfig
): KeepSegment[] {
  const totalDuration = samples.length / sampleRate;
  if (samples.length === 0 || totalDuration <= 0) return [];

  const windowSec = 0.02; // 20ms analysis window
  const windowSamples = Math.max(1, Math.floor(sampleRate * windowSec));
  const thresholdLinear = Math.pow(10, config.thresholdDb / 20);
  const minSilenceSec = config.minSilenceMs / 1000;
  const paddingSec = config.paddingMs / 1000;

  const numWindows = Math.ceil(samples.length / windowSamples);
  const activeFlags = new Uint8Array(numWindows);

  for (let w = 0; w < numWindows; w++) {
    const start = w * windowSamples;
    const end = Math.min(samples.length, start + windowSamples);
    let sumSq = 0;
    for (let i = start; i < end; i++) {
      const s = samples[i];
      sumSq += s * s;
    }
    const rms = Math.sqrt(sumSq / Math.max(1, end - start));
    activeFlags[w] = rms >= thresholdLinear ? 1 : 0;
  }

  // Group contiguous active windows into raw speech intervals
  const rawIntervals: Array<{ start: number; end: number }> = [];
  let inSpeech = false;
  let speechStart = 0;

  for (let w = 0; w < numWindows; w++) {
    const t = w * windowSec;
    if (activeFlags[w] === 1 && !inSpeech) {
      inSpeech = true;
      speechStart = t;
    } else if (activeFlags[w] === 0 && inSpeech) {
      inSpeech = false;
      rawIntervals.push({ start: speechStart, end: Math.min(totalDuration, t) });
    }
  }
  if (inSpeech) {
    rawIntervals.push({ start: speechStart, end: totalDuration });
  }

  if (rawIntervals.length === 0) {
    // Fallback: keep whole clip if audio was completely silent so user isn't left with 0s output
    return [{ id: 'keep-0', start: 0, end: totalDuration, enabled: true }];
  }

  // Add padding and merge intervals separated by less than minSilenceSec
  const padded = rawIntervals.map((iv) => ({
    start: Math.max(0, iv.start - paddingSec),
    end: Math.min(totalDuration, iv.end + paddingSec),
  }));

  const merged: Array<{ start: number; end: number }> = [padded[0]];
  for (let i = 1; i < padded.length; i++) {
    const prev = merged[merged.length - 1];
    const curr = padded[i];
    if (curr.start - prev.end < minSilenceSec) {
      prev.end = Math.max(prev.end, curr.end);
    } else {
      merged.push({ ...curr });
    }
  }

  return merged.map((seg, idx) => ({
    id: `keep-${idx}`,
    start: Number(seg.start.toFixed(3)),
    end: Number(seg.end.toFixed(3)),
    enabled: true,
  }));
}

/**
 * Async wrapper that yields under long audio arrays to keep INP snappy.
 */
export async function detectSpeechSegments(
  samples: Float32Array,
  sampleRate: number,
  config: SilenceDetectionConfig
): Promise<KeepSegment[]> {
  await createFrameBudget(50)();
  return detectSpeechSegmentsSync(samples, sampleRate, config);
}

/**
 * Encodes mono Float32 PCM into a compact 16-bit WAV Blob for optional BYOK Whisper API calls.
 */
export function encodeWavBlob(samples: Float32Array, sampleRate = 16000): Blob {
  const numSamples = samples.length;
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + numSamples * 2, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeString(36, 'data');
  view.setUint32(40, numSamples * 2, true);

  let offset = 44;
  for (let i = 0; i < numSamples; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    offset += 2;
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

export function getEditedDuration(segments: KeepSegment[], fallbackDuration: number): number {
  const active = segments.filter((s) => s.enabled);
  if (active.length === 0) return fallbackDuration;
  return active.reduce((sum, seg) => sum + Math.max(0, seg.end - seg.start), 0);
}
