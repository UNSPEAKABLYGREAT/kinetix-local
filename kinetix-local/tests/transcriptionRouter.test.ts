import { describe, expect, it } from 'vitest';
import { DEFAULT_BYOK_SETTINGS } from '../src/utils/storage';
import { resolveTranscriptionEngine } from '../src/utils/transcriptionRouter';

describe('transcriptionRouter', () => {
  it('enables autoCaptionOnLoad and defaults to bundled multilingual whisper-base', () => {
    expect(DEFAULT_BYOK_SETTINGS.autoCaptionOnLoad).toBe(true);
    expect(DEFAULT_BYOK_SETTINGS.localModelId).toBe('Xenova/whisper-base');
    expect(DEFAULT_BYOK_SETTINGS.language).toBe('en');
  });

  it('falls back to local-webgpu on auto-upload when BYOK Gemini key is missing', () => {
    const resolved = resolveTranscriptionEngine(
      { ...DEFAULT_BYOK_SETTINGS, preferredEngine: 'byok-gemini', geminiApiKey: '' },
      true
    );
    expect(resolved.engine).toBe('local-webgpu');
    expect(resolved.fallbackUsed).toBe(true);
  });

  it('uses Google AI Studio directly when geminiApiKey is provided', () => {
    const resolved = resolveTranscriptionEngine(
      { ...DEFAULT_BYOK_SETTINGS, preferredEngine: 'byok-gemini', geminiApiKey: 'AIza-123' },
      true
    );
    expect(resolved.engine).toBe('byok-gemini');
    expect(resolved.fallbackUsed).toBe(false);
  });
});
