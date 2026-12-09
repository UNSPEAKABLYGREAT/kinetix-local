import { describe, expect, it } from 'vitest';
import {
  detectSpeechSegmentsSync,
  encodeWavBlob,
  getEditedDuration,
} from '../src/utils/audioAnalysis';

describe('audioAnalysis', () => {
  it('detects speech islands separated by silence and applies padding', () => {
    const sampleRate = 1000;
    const samples = new Float32Array(4000); // 4 seconds total

    // Speech burst 1: 0.5s - 1.2s (loud 0.4 amplitude)
    for (let i = 500; i < 1200; i++) {
      samples[i] = 0.4 * Math.sin(i * 0.1);
    }
    // Silence from 1.2s - 2.5s (1.3s gap > 400ms minSilence)
    // Speech burst 2: 2.5s - 3.2s
    for (let i = 2500; i < 3200; i++) {
      samples[i] = 0.4 * Math.sin(i * 0.1);
    }

    const segments = detectSpeechSegmentsSync(samples, sampleRate, {
      thresholdDb: -30,
      minSilenceMs: 400,
      paddingMs: 100,
    });

    expect(segments.length).toBe(2);
    expect(segments[0].start).toBeGreaterThanOrEqual(0.35);
    expect(segments[0].start).toBeLessThanOrEqual(0.5);
    expect(segments[0].end).toBeGreaterThanOrEqual(1.2);
    expect(segments[1].start).toBeGreaterThanOrEqual(2.35);
    expect(segments[1].end).toBeGreaterThanOrEqual(3.2);

    const edited = getEditedDuration(segments, 4);
    expect(edited).toBeLessThan(2.5);
    expect(edited).toBeGreaterThan(1.4);
  });

  it('keeps entire duration as fallback when input is silent', () => {
    const samples = new Float32Array(2000);
    const segments = detectSpeechSegmentsSync(samples, 1000, {
      thresholdDb: -34,
      minSilenceMs: 400,
      paddingMs: 100,
    });
    expect(segments).toHaveLength(1);
    expect(segments[0]).toMatchObject({ start: 0, end: 2, enabled: true });
  });

  it('encodes valid RIFF WAV header for 16kHz PCM audio', async () => {
    const pcm = new Float32Array([0, 0.5, -0.5, 1]);
    const wav = encodeWavBlob(pcm, 16000);
    expect(wav.type).toBe('audio/wav');
    expect(wav.size).toBe(44 + pcm.length * 2);

    const bytes = new Uint8Array(await wav.arrayBuffer());
    const riff = String.fromCharCode(...bytes.slice(0, 4));
    const wave = String.fromCharCode(...bytes.slice(8, 12));
    expect(riff).toBe('RIFF');
    expect(wave).toBe('WAVE');
  });
});
