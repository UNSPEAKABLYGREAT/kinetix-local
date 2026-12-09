import type { ByokSettings, WhisperEngine } from '../types/studio';

export interface ResolvedEngine {
  engine: WhisperEngine;
  fallbackUsed: boolean;
  reason?: string;
}

/**
 * Resolves the active transcription engine, gracefully falling back to local Whisper
 * during automatic upload transcription if a BYOK engine is selected without an API key.
 */
export function resolveTranscriptionEngine(
  settings: ByokSettings,
  isAutomatic: boolean
): ResolvedEngine {
  const { preferredEngine, geminiApiKey, groqApiKey, openaiApiKey } = settings;

  if (preferredEngine === 'byok-gemini' && !geminiApiKey.trim()) {
    if (isAutomatic) {
      return {
        engine: 'local-webgpu',
        fallbackUsed: true,
        reason: 'Writing captions on your device (add a Google AI key in Settings for cloud mode).',
      };
    }
  }

  if (preferredEngine === 'byok-groq' && !groqApiKey.trim() && isAutomatic) {
    return {
      engine: 'local-webgpu',
      fallbackUsed: true,
      reason: 'Writing captions on your device...',
    };
  }

  if (preferredEngine === 'byok-openai' && !openaiApiKey.trim() && isAutomatic) {
    return {
      engine: 'local-webgpu',
      fallbackUsed: true,
      reason: 'Writing captions on your device...',
    };
  }

  return { engine: preferredEngine, fallbackUsed: false };
}
