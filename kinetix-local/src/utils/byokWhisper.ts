import type { CaptionSegment } from '../types/studio';
import { encodeWavBlob } from './audioAnalysis';
import { groupWordsIntoSegments, splitTextToWords } from './captions';

interface VerboseWord {
  word: string;
  start: number;
  end: number;
}

interface VerboseSegment {
  text: string;
  start: number;
  end: number;
}

interface VerboseWhisperResponse {
  text?: string;
  words?: VerboseWord[];
  segments?: VerboseSegment[];
}

export async function transcribeWithByokApi(params: {
  provider: 'groq' | 'openai';
  apiKey: string;
  samples16k: Float32Array;
  language?: string;
}): Promise<CaptionSegment[]> {
  const { provider, apiKey, samples16k, language } = params;
  const trimmedKey = apiKey.trim();
  if (!trimmedKey) {
    throw new Error(`Please add your ${provider === 'groq' ? 'Groq' : 'OpenAI'} API key in Engine Settings.`);
  }

  const wavBlob = encodeWavBlob(samples16k, 16000);
  if (wavBlob.size > 24 * 1024 * 1024) {
    throw new Error('Extracted 16kHz audio exceeds the 24MB API upload limit. Use Local Whisper for very long videos.');
  }

  const endpoint =
    provider === 'groq'
      ? 'https://api.groq.com/openai/v1/audio/transcriptions'
      : 'https://api.openai.com/v1/audio/transcriptions';

  const model = provider === 'groq' ? 'whisper-large-v3-turbo' : 'whisper-1';

  const form = new FormData();
  form.append('file', wavBlob, 'audio.wav');
  form.append('model', model);
  form.append('response_format', 'verbose_json');
  form.append('timestamp_granularities[]', 'word');
  form.append('timestamp_granularities[]', 'segment');
  if (language && language !== 'auto') {
    form.append('language', language);
  }

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${trimmedKey}`,
    },
    body: form,
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`${provider.toUpperCase()} API error (${response.status}): ${errText || response.statusText}`);
  }

  const data = (await response.json()) as VerboseWhisperResponse;

  if (Array.isArray(data.words) && data.words.length > 0) {
    return groupWordsIntoSegments(
      data.words.map((w) => ({
        text: w.word,
        start: w.start,
        end: w.end,
      }))
    );
  }

  if (Array.isArray(data.segments) && data.segments.length > 0) {
    return data.segments.map((seg, idx) => ({
      id: `byok-seg-${idx}`,
      start: seg.start,
      end: seg.end,
      text: seg.text.trim(),
      words: splitTextToWords(seg.text, seg.start, seg.end, `byok-w-${idx}`),
    }));
  }

  if (data.text) {
    const dur = samples16k.length / 16000;
    return [
      {
        id: 'byok-seg-0',
        start: 0,
        end: dur,
        text: data.text.trim(),
        words: splitTextToWords(data.text, 0, dur, 'byok-w-0'),
      },
    ];
  }

  return [];
}
