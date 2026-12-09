import type { CaptionSegment, CaptionWord, KeepSegment } from '../types/studio';

function makeId(prefix: string, index: number): string {
  return `${prefix}-${index}-${Math.random().toString(36).slice(2, 7)}`;
}

export function groupWordsIntoSegments(
  words: Array<{ text: string; start: number; end: number }>,
  maxWordsPerSegment = 6,
  maxGapSeconds = 0.7
): CaptionSegment[] {
  if (words.length === 0) return [];

  const segments: CaptionSegment[] = [];
  let bucket: CaptionWord[] = [];

  const flush = () => {
    if (bucket.length === 0) return;
    segments.push({
      id: makeId('seg', segments.length),
      start: bucket[0].start,
      end: bucket[bucket.length - 1].end,
      text: bucket.map((w) => w.text).join(' ').trim(),
      words: bucket,
    });
    bucket = [];
  };

  for (let i = 0; i < words.length; i++) {
    const raw = words[i];
    const cleanText = raw.text.trim();
    if (!cleanText) continue;

    const prev = bucket[bucket.length - 1];
    const gap = prev ? raw.start - prev.end : 0;
    const endsSentence = prev ? /[.!?।？！。]$/.test(prev.text) : false;

    if (bucket.length >= maxWordsPerSegment || gap > maxGapSeconds || endsSentence) {
      flush();
    }

    bucket.push({
      id: makeId('w', i),
      text: cleanText,
      start: Math.max(0, raw.start),
      end: Math.max(raw.start + 0.05, raw.end),
    });
  }

  flush();
  return segments;
}

const CJK_RUN_RE = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/;

function tokenizeCaptionString(text: string): string[] {
  const spaceTokens = text.trim().split(/\s+/).filter(Boolean);
  const out: string[] = [];

  const SegmenterCtor = (
    Intl as unknown as {
      Segmenter?: new (
        locales?: string | string[],
        options?: { granularity: 'grapheme' | 'word' | 'sentence' }
      ) => { segment: (input: string) => Iterable<{ segment: string; isWordLike?: boolean }> };
    }
  ).Segmenter;

  for (const tok of spaceTokens) {
    if (!CJK_RUN_RE.test(tok) || tok.length <= 3) {
      out.push(tok);
      continue;
    }

    if (SegmenterCtor) {
      const seg = new SegmenterCtor(undefined, { granularity: 'word' });
      const parts: string[] = [];
      for (const s of seg.segment(tok)) {
        if (s.segment.trim()) parts.push(s.segment);
      }
      if (parts.length > 1) {
        out.push(...parts);
        continue;
      }
    }

    // Fallback: chunk unspaced CJK text into readable 2-character tokens
    for (let i = 0; i < tok.length; i += 2) {
      out.push(tok.slice(i, i + 2));
    }
  }

  return out;
}

export function splitTextToWords(
  text: string,
  start: number,
  end: number,
  prefix = 'w'
): CaptionWord[] {
  const tokens = tokenizeCaptionString(text);
  if (tokens.length === 0) return [];
  const safeEnd = Math.max(start + 0.1, end);
  const step = (safeEnd - start) / tokens.length;
  return tokens.map((token, idx) => ({
    id: makeId(prefix, idx),
    text: token,
    start: Number((start + idx * step).toFixed(3)),
    end: Number((start + (idx + 1) * step).toFixed(3)),
  }));
}

export function findActiveCaption(
  captions: CaptionSegment[],
  timeSec: number
): { segment: CaptionSegment | null; activeWordIndex: number } {
  for (const seg of captions) {
    if (timeSec >= seg.start && timeSec <= seg.end) {
      let activeWordIndex = -1;
      for (let i = 0; i < seg.words.length; i++) {
        const w = seg.words[i];
        if (timeSec >= w.start && timeSec <= w.end) {
          activeWordIndex = i;
          break;
        }
        if (timeSec > w.end) {
          activeWordIndex = i;
        }
      }
      return { segment: seg, activeWordIndex };
    }
  }
  return { segment: null, activeWordIndex: -1 };
}

/**
 * Maps source-timeline captions onto the compacted export timeline where disabled
 * keepSegments (silences) have been removed.
 */
export function remapCaptionsToEditedTimeline(
  captions: CaptionSegment[],
  keepSegments: KeepSegment[]
): CaptionSegment[] {
  const active = keepSegments
    .filter((s) => s.enabled && s.end > s.start)
    .sort((a, b) => a.start - b.start);

  if (active.length === 0) return [];

  const offsets: Array<{ srcStart: number; srcEnd: number; dstStart: number }> = [];
  let cursor = 0;
  for (const seg of active) {
    offsets.push({ srcStart: seg.start, srcEnd: seg.end, dstStart: cursor });
    cursor += seg.end - seg.start;
  }

  const mapTime = (srcTime: number): number | null => {
    for (const o of offsets) {
      if (srcTime >= o.srcStart && srcTime <= o.srcEnd) {
        return o.dstStart + (srcTime - o.srcStart);
      }
    }
    return null;
  };

  const remapped: CaptionSegment[] = [];

  for (const seg of captions) {
    const newWords: CaptionWord[] = [];
    for (const w of seg.words) {
      const matchedWindow = offsets.find((o) => w.end > o.srcStart && w.start < o.srcEnd);
      if (!matchedWindow) continue;
      const clampedStart = Math.max(w.start, matchedWindow.srcStart);
      const clampedEnd = Math.min(w.end, matchedWindow.srcEnd);
      const dstStart = mapTime(clampedStart);
      const dstEnd = mapTime(clampedEnd);
      if (dstStart === null || dstEnd === null || dstEnd <= dstStart) continue;
      newWords.push({
        ...w,
        start: dstStart,
        end: dstEnd,
      });
    }

    if (newWords.length > 0) {
      remapped.push({
        ...seg,
        start: newWords[0].start,
        end: newWords[newWords.length - 1].end,
        text: newWords.map((w) => w.text).join(' '),
        words: newWords,
      });
    }
  }

  return remapped;
}

function formatSrtTimestamp(sec: number): string {
  const clamped = Math.max(0, sec);
  const hours = Math.floor(clamped / 3600);
  const minutes = Math.floor((clamped % 3600) / 60);
  const seconds = Math.floor(clamped % 60);
  const millis = Math.round((clamped - Math.floor(clamped)) * 1000);
  const pad = (n: number, len = 2) => String(n).padStart(len, '0');
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)},${pad(millis, 3)}`;
}

function formatVttTimestamp(sec: number): string {
  return formatSrtTimestamp(sec).replace(',', '.');
}

export function toSRT(captions: CaptionSegment[]): string {
  return captions
    .map(
      (seg, index) =>
        `${index + 1}\n${formatSrtTimestamp(seg.start)} --> ${formatSrtTimestamp(seg.end)}\n${seg.text}`
    )
    .join('\n\n');
}

export function toVTT(captions: CaptionSegment[]): string {
  const body = captions
    .map(
      (seg) =>
        `${formatVttTimestamp(seg.start)} --> ${formatVttTimestamp(seg.end)}\n${seg.text}`
    )
    .join('\n\n');
  return `WEBVTT\n\n${body}`;
}

function parseTimestamp(raw: string): number {
  const normalized = raw.trim().replace(',', '.');
  const parts = normalized.split(':').map(Number);
  if (parts.length === 3) {
    return parts[0] * 3600 + parts[1] * 60 + parts[2];
  }
  if (parts.length === 2) {
    return parts[0] * 60 + parts[1];
  }
  return 0;
}

export function parseSubtitles(content: string): CaptionSegment[] {
  const cleaned = content.replace(/^WEBVTT[^\n]*\n+/i, '').trim();
  if (!cleaned) return [];
  const blocks = cleaned.split(/\r?\n\s*\r?\n/);
  const result: CaptionSegment[] = [];

  for (const block of blocks) {
    const lines = block.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const arrowLineIndex = lines.findIndex((l) => l.includes('-->'));
    if (arrowLineIndex === -1) continue;
    const [startRaw, endRaw] = lines[arrowLineIndex].split('-->').map((s) => s.trim().split(' ')[0]);
    const start = parseTimestamp(startRaw);
    const end = parseTimestamp(endRaw);
    const text = lines.slice(arrowLineIndex + 1).join(' ').trim();
    if (!text) continue;
    const words = splitTextToWords(text, start, end, `imp-${result.length}`);
    result.push({
      id: makeId('seg', result.length),
      start,
      end: Math.max(start + 0.1, end),
      text,
      words,
    });
  }

  return result;
}
