import { GoogleGenAI } from '@google/genai';
import type { CaptionSegment, VideoSummary } from '../types/studio';
import { encodeWavBlob } from './audioAnalysis';

const STOP_WORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with',
  'by', 'from', 'is', 'are', 'was', 'were', 'be', 'been', 'being', 'have', 'has',
  'had', 'do', 'does', 'did', 'will', 'would', 'could', 'should', 'can', 'may',
  'this', 'that', 'these', 'those', 'it', 'its', 'i', 'you', 'we', 'they', 'he',
  'she', 'my', 'your', 'our', 'their', 'just', 'very', 'so', 'not', 'no', 'yes',
  'about', 'into', 'than', 'then', 'there', 'here', 'what', 'which', 'who', 'when',
  'where', 'why', 'how', 'all', 'also', 'more', 'most', 'other', 'some', 'such',
  'thats', 'dont', 'im', 'youre', 'ive', 'weve',
]);

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += chunkSize) {
    parts.push(String.fromCharCode(...bytes.subarray(i, i + chunkSize)));
  }
  return btoa(parts.join(''));
}

function cleanSentence(raw: string): string {
  const trimmed = raw
    .replace(/\s+/g, ' ')
    .replace(/,\s*(and|but|which|that|so|because)$/i, '')
    .replace(/\s+(and|but|which|that|the|a|an|of|to|in|with|have|has)$/i, '')
    .trim();
  if (!trimmed) return '';
  return /[.!?।？！。]$/.test(trimmed) ? trimmed : `${trimmed}.`;
}

function buildCohesiveSentences(captions: CaptionSegment[]): Array<{ start: number; text: string }> {
  const joined = captions.map((seg) => ({
    start: seg.start,
    text: seg.text.trim(),
  }));

  const sentences: Array<{ start: number; text: string }> = [];
  let buf = '';
  let bufStart = joined[0]?.start ?? 0;

  for (const item of joined) {
    if (!item.text) continue;
    if (!buf) bufStart = item.start;

    // Split if item itself contains sentence-ending punctuation inside it
    const combined = buf ? `${buf} ${item.text}` : item.text;
    const match = combined.match(/^(.+?[.!?।？！。])\s+(.+)$/);
    if (match) {
      const finished = cleanSentence(match[1]);
      if (finished.length > 6) sentences.push({ start: bufStart, text: finished });
      buf = match[2];
      bufStart = item.start;
    } else if (/[.!?।？！。]$/.test(item.text)) {
      const finished = cleanSentence(combined);
      if (finished.length > 6) sentences.push({ start: bufStart, text: finished });
      buf = '';
    } else if (combined.length >= 160) {
      const finished = cleanSentence(combined);
      if (finished.length > 6) sentences.push({ start: bufStart, text: finished });
      buf = '';
    } else {
      buf = combined;
    }
  }

  if (buf) {
    const finished = cleanSentence(buf);
    if (finished.length > 4) sentences.push({ start: bufStart, text: finished });
  }

  // Fallback if all caption lines were tiny fragments
  if (sentences.length === 0 && captions.length > 0) {
    return captions.map((c) => ({ start: c.start, text: cleanSentence(c.text) })).filter((s) => s.text);
  }

  return sentences;
}

function extractUnicodeTokens(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((tok) => tok.length > 2 && !STOP_WORDS.has(tok));
}

/**
 * Deterministic offline extractive summarizer so summarizing works 100% offline
 * inside the Android APK and browser even without any cloud API key.
 */
export function summarizeTranscriptOffline(
  captions: CaptionSegment[],
  duration: number
): VideoSummary {
  if (captions.length === 0) {
    throw new Error('No transcript lines yet. Transcribe the video first to generate a summary.');
  }

  const sentences = buildCohesiveSentences(captions);

  const freq = new Map<string, number>();
  for (const s of sentences) {
    for (const tok of extractUnicodeTokens(s.text)) {
      freq.set(tok, (freq.get(tok) ?? 0) + 1);
    }
  }

  const scored = sentences.map((s, idx) => {
    const tokens = extractUnicodeTokens(s.text);
    let score = 0;
    for (const tok of tokens) {
      score += freq.get(tok) ?? 0;
    }
    const normScore = score / Math.max(4, Math.sqrt(tokens.length));
    const positionBoost = idx === 0 ? 1.2 : idx === sentences.length - 1 ? 1.15 : 1;
    return { ...s, idx, score: normScore * positionBoost };
  });

  const topSentences = [...scored]
    .sort((a, b) => b.score - a.score)
    .slice(0, Math.min(4, scored.length))
    .sort((a, b) => a.idx - b.idx);

  const topKeywords = [...freq.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([word]) => word);

  const topicLabel =
    topKeywords.length >= 2
      ? `${topKeywords[0].charAt(0).toUpperCase() + topKeywords[0].slice(1)} & ${topKeywords[1]}`
      : topSentences[0]?.text ?? 'Video Summary';

  const headline =
    topKeywords.length >= 2
      ? `Key Focus: ${topKeywords.slice(0, 3).map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(', ')}`
      : (topSentences[0]?.text ?? 'Video Summary').slice(0, 72);

  const tldrParts = topSentences.slice(0, 2).map((s) => s.text);
  const tldr =
    tldrParts.length > 0
      ? `${Math.max(1, Math.round(duration))}s clip covering ${topicLabel.toLowerCase()}. ${tldrParts.join(' ')}`
      : `Summary of ${Math.max(1, Math.round(duration))}s recording.`;

  const keyPoints = topSentences.map((s) => ({
    time: formatClock(s.start),
    point: s.text,
  }));

  const actionItems = [
    `Lead with the opening clip around ${formatClock(captions[0].start)} for vertical 9:16 retention.`,
    `Highlight the core point at ${keyPoints[Math.min(1, keyPoints.length - 1)].time} (${Math.round(duration)}s source).`,
    'Export MP4 with burned-in captions for silent mobile autoplay.',
  ];

  const hashtags = topKeywords.map((w) => `#${w}`).join(' ');
  const socialCaption = `${topSentences[0]?.text ?? headline}\n\n${hashtags} #shorts #clipstudio`.trim();

  return {
    headline,
    tldr,
    keyPoints,
    actionItems,
    socialCaption,
    source: 'offline-extractive',
  };
}

export async function summarizeVideoTranscript(params: {
  apiKey?: string;
  captions: CaptionSegment[];
  duration: number;
  samples16k?: Float32Array | null;
}): Promise<VideoSummary> {
  const { apiKey, captions, duration, samples16k } = params;
  const trimmedKey = apiKey?.trim() ?? '';

  if (captions.length === 0 && (!trimmedKey || !samples16k)) {
    throw new Error('Generate or import captions first so there is speech to summarize.');
  }

  if (!trimmedKey) {
    return summarizeTranscriptOffline(captions, duration);
  }

  const ai = new GoogleGenAI({ apiKey: trimmedKey });

  const schema = {
    type: 'object',
    properties: {
      headline: { type: 'string' },
      tldr: { type: 'string' },
      keyPoints: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            time: { type: 'string' },
            point: { type: 'string' },
          },
          required: ['time', 'point'],
        },
      },
      actionItems: {
        type: 'array',
        items: { type: 'string' },
      },
      socialCaption: { type: 'string' },
    },
    required: ['headline', 'tldr', 'keyPoints', 'actionItems', 'socialCaption'],
  };

  let input: string | Array<{ type: 'text'; text: string } | { type: 'audio'; data: string; mime_type: string }>;

  if (captions.length > 0) {
    const transcript = captions
      .map((s) => `[${formatClock(s.start)}] ${s.text}`)
      .join('\n');

    input = [
      'Summarize this timestamped video transcript cleanly for a creator dashboard.',
      `Total duration: ${duration.toFixed(1)}s.`,
      'Return JSON with: headline (max 10 words), tldr (2 concise sentences), keyPoints (3 to 5 items with { time: "MM:SS", point: string }), actionItems (2 to 3 creator next steps), and socialCaption (short engaging caption with 3 hashtags).',
      '',
      transcript,
    ].join('\n');
  } else {
    // Direct audio summarization via Google AI Studio when no transcript exists yet!
    const wavBlob = encodeWavBlob(samples16k!, 16000);
    const base64Audio = arrayBufferToBase64(await wavBlob.arrayBuffer());
    input = [
      {
        type: 'text',
        text: `Listen to this audio (${duration.toFixed(1)}s) and return a structured JSON summary with headline (max 10 words), tldr (2 concise sentences), keyPoints (3 to 5 items with { time: "MM:SS", point: string }), actionItems (2 to 3 creator next steps), and socialCaption (short engaging caption with 3 hashtags).`,
      },
      {
        type: 'audio',
        data: base64Audio,
        mime_type: 'audio/wav',
      },
    ];
  }

  const response = await ai.interactions.create({
    model: 'gemini-3.8-flash',
    input,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema,
    },
  });

  const raw = response.output_text?.trim() ?? '{}';
  const parsed = JSON.parse(raw) as Omit<VideoSummary, 'source'>;

  return {
    headline: parsed.headline || 'Video Summary',
    tldr: parsed.tldr || '',
    keyPoints: Array.isArray(parsed.keyPoints) ? parsed.keyPoints : [],
    actionItems: Array.isArray(parsed.actionItems) ? parsed.actionItems : [],
    socialCaption: parsed.socialCaption || '',
    source: 'gemini-3.8-flash',
  };
}
