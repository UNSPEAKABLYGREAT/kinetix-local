import { GoogleGenAI } from '@google/genai';
import type { CaptionSegment, ViralClipSuggestion } from '../types/studio';
import { encodeWavBlob } from './audioAnalysis';
import { groupWordsIntoSegments, splitTextToWords } from './captions';

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    parts.push(String.fromCharCode(...slice));
  }
  return btoa(parts.join(''));
}

function parseGoogleDurationSeconds(offset: string | undefined): number {
  if (!offset) return 0;
  const trimmed = offset.trim();
  if (trimmed.endsWith('s')) {
    const val = Number.parseFloat(trimmed.slice(0, -1));
    return Number.isFinite(val) ? Math.max(0, val) : 0;
  }
  const val = Number.parseFloat(trimmed);
  return Number.isFinite(val) ? Math.max(0, val) : 0;
}

interface AnnotationLike {
  type?: string;
  text?: string;
  start_offset?: string;
  end_offset?: string;
}

interface ContentLike {
  annotations?: AnnotationLike[];
}

interface StepLike {
  content?: ContentLike[];
}

export async function transcribeWithGoogleAiStudio(params: {
  apiKey: string;
  samples16k: Float32Array;
  language?: string;
}): Promise<CaptionSegment[]> {
  const { apiKey, samples16k, language } = params;
  const trimmedKey = apiKey.trim();
  if (!trimmedKey) {
    throw new Error('Add your Google AI Studio (Gemini) API key in Engine Settings first.');
  }

  const wavBlob = encodeWavBlob(samples16k, 16000);
  if (wavBlob.size > 18 * 1024 * 1024) {
    throw new Error('Audio exceeds 18MB inline limit. Use Local Whisper for very long recordings.');
  }

  const base64Audio = arrayBufferToBase64(await wavBlob.arrayBuffer());
  const ai = new GoogleGenAI({ apiKey: trimmedKey });

  const transcriptionConfig: {
    language_codes?: string[];
    mode: {
      type: 'verbatim';
      timestamp_granularities: string[];
    };
  } = {
    mode: {
      type: 'verbatim',
      timestamp_granularities: ['word'],
    },
  };

  if (language && language !== 'auto') {
    transcriptionConfig.language_codes = [language];
  }

  const response = await ai.interactions.create({
    model: 'gemini-3.5-transcribe',
    input: [
      {
        type: 'audio',
        data: base64Audio,
        mime_type: 'audio/wav',
      },
    ],
    generation_config: {
      transcription_config: transcriptionConfig,
    },
  });

  const wordTokens: Array<{ text: string; start: number; end: number }> = [];
  const steps = (response as unknown as { steps?: StepLike[] }).steps ?? [];
  for (const step of steps) {
    for (const content of step.content ?? []) {
      for (const ann of content.annotations ?? []) {
        if (ann.type === 'word_info' && ann.text) {
          const start = parseGoogleDurationSeconds(ann.start_offset);
          const end = Math.max(start + 0.06, parseGoogleDurationSeconds(ann.end_offset));
          wordTokens.push({ text: ann.text, start, end });
        }
      }
    }
  }

  if (wordTokens.length > 0) {
    return groupWordsIntoSegments(wordTokens);
  }

  const text = response.output_text?.trim();
  if (text) {
    const dur = Math.max(1, samples16k.length / 16000);
    const words = splitTextToWords(text, 0, dur, 'gem-w-0');
    return groupWordsIntoSegments(words);
  }

  return [];
}

export async function findViralClipsWithGemini(params: {
  apiKey: string;
  captions: CaptionSegment[];
  duration: number;
}): Promise<ViralClipSuggestion[]> {
  const { apiKey, captions, duration } = params;
  const trimmedKey = apiKey.trim();
  if (!trimmedKey) {
    throw new Error('Add your Google AI Studio API key in Engine Settings to run AI Viral Clip Finder.');
  }
  if (captions.length === 0) {
    throw new Error('Generate or load captions first so Gemini can analyze the script.');
  }

  const transcriptLines = captions
    .map((s) => `[${s.start.toFixed(2)}s - ${s.end.toFixed(2)}s] ${s.text}`)
    .join('\n');

  const ai = new GoogleGenAI({ apiKey: trimmedKey });

  const response = await ai.interactions.create({
    model: 'gemini-3.8-flash',
    input: [
      'You are an expert short-form video editor (TikTok, Reels, YouTube Shorts).',
      `Analyze this timestamped transcript (total video duration: ${duration.toFixed(2)}s) and pick the top 1 to 3 strongest self-contained short clips.`,
      'Return JSON matching the schema with valid start/end seconds inside [0, duration], a catchy title, an opening hook line, a 1-100 score, and a brief reason.',
      '',
      transcriptLines,
    ].join('\n'),
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'array',
        description: 'Ranked short-form clip suggestions',
        items: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            hook: { type: 'string' },
            start: { type: 'number' },
            end: { type: 'number' },
            score: { type: 'number' },
            reason: { type: 'string' },
          },
          required: ['title', 'hook', 'start', 'end', 'score', 'reason'],
        },
      },
    },
  });

  const raw = response.output_text?.trim() ?? '[]';
  const parsed = JSON.parse(raw) as Array<{
    title: string;
    hook: string;
    start: number;
    end: number;
    score: number;
    reason: string;
  }>;

  return parsed.slice(0, 4).map((item, idx) => ({
    id: `viral-${idx}-${Date.now()}`,
    title: item.title || `Clip ${idx + 1}`,
    hook: item.hook || '',
    start: Math.max(0, Math.min(duration, Number(item.start) || 0)),
    end: Math.max(0.2, Math.min(duration, Number(item.end) || duration)),
    score: Math.max(1, Math.min(100, Math.round(Number(item.score) || 80))),
    reason: item.reason || '',
  }));
}

export async function polishCaptionsWithGemini(params: {
  apiKey: string;
  captions: CaptionSegment[];
}): Promise<CaptionSegment[]> {
  const { apiKey, captions } = params;
  const trimmedKey = apiKey.trim();
  if (!trimmedKey) {
    throw new Error('Add your Google AI Studio API key in Engine Settings to polish captions.');
  }
  if (captions.length === 0) return captions;

  const payload = captions.map((seg) => ({ id: seg.id, text: seg.text }));
  const ai = new GoogleGenAI({ apiKey: trimmedKey });

  const response = await ai.interactions.create({
    model: 'gemini-3.5-flash-lite',
    input: [
      'Clean up punctuation, capitalization, and obvious speech-to-text typos in these caption segments without changing their meaning or adding extra lines.',
      'Return a JSON array of { id, text } objects preserving every id.',
      JSON.stringify(payload),
    ].join('\n\n'),
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            text: { type: 'string' },
          },
          required: ['id', 'text'],
        },
      },
    },
  });

  const raw = response.output_text?.trim() ?? '[]';
  const cleaned = JSON.parse(raw) as Array<{ id: string; text: string }>;
  const map = new Map(cleaned.map((item) => [item.id, item.text]));

  return captions.map((seg) => {
    const nextText = map.get(seg.id)?.trim();
    if (!nextText || nextText === seg.text) return seg;
    return {
      ...seg,
      text: nextText,
      words: splitTextToWords(nextText, seg.start, seg.end, seg.id),
    };
  });
}
