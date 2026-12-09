import { describe, expect, it } from 'vitest';
import {
  CAPTION_FONT_OPTIONS,
  CAPTION_THEME_PRESETS,
  hexToRgba,
} from '../src/utils/captionRenderer';
import {
  findActiveCaption,
  groupWordsIntoSegments,
  parseSubtitles,
  remapCaptionsToEditedTimeline,
  splitTextToWords,
  toSRT,
  toVTT,
} from '../src/utils/captions';

describe('captionRenderer helpers', () => {
  it('provides multiple font options, theme presets, and converts hex colors to rgba', () => {
    expect(CAPTION_FONT_OPTIONS.length).toBeGreaterThanOrEqual(5);
    expect(CAPTION_THEME_PRESETS.length).toBeGreaterThanOrEqual(4);
    expect(hexToRgba('#0f172a', 0.85)).toBe('rgba(15, 23, 42, 0.85)');
  });
});

describe('captions', () => {
  it('groups word tokens into sentence-aware segments and finds active word', () => {
    const segments = groupWordsIntoSegments([
      { text: 'Hello', start: 0.1, end: 0.4 },
      { text: 'world!', start: 0.45, end: 0.8 },
      { text: 'Next', start: 1.0, end: 1.3 },
      { text: 'clip.', start: 1.35, end: 1.7 },
    ]);

    expect(segments).toHaveLength(2);
    expect(segments[0].text).toBe('Hello world!');
    expect(segments[1].text).toBe('Next clip.');

    const match = findActiveCaption(segments, 0.5);
    expect(match.segment?.text).toBe('Hello world!');
    expect(match.activeWordIndex).toBe(1);
  });

  it('remaps caption timestamps accurately after silence cuts', () => {
    const captions = groupWordsIntoSegments([
      { text: 'First', start: 1.0, end: 1.5 },
      { text: 'Second', start: 5.0, end: 5.6 },
    ]);
    const keepSegments = [
      { id: 'k1', start: 0.8, end: 1.8, enabled: true }, // 1.0s length -> dst [0..1]
      { id: 'k2', start: 4.8, end: 6.0, enabled: true }, // 1.2s length -> dst [1..2.2]
    ];

    const remapped = remapCaptionsToEditedTimeline(captions, keepSegments);
    expect(remapped).toHaveLength(2);
    expect(remapped[0].start).toBeCloseTo(0.2, 2);
    expect(remapped[0].end).toBeCloseTo(0.7, 2);
    expect(remapped[1].start).toBeCloseTo(1.2, 2);
    expect(remapped[1].end).toBeCloseTo(1.8, 2);
  });

  it('round-trips SRT and WebVTT formats', () => {
    const segments = groupWordsIntoSegments([
      { text: 'Zero', start: 0.5, end: 1.0 },
      { text: 'uploads.', start: 1.05, end: 1.8 },
    ]);
    const srt = toSRT(segments);
    const vtt = toVTT(segments);

    expect(srt).toContain('00:00:00,500 --> 00:00:01,800');
    expect(vtt).toContain('WEBVTT');

    const parsed = parseSubtitles(vtt);
    expect(parsed).toHaveLength(1);
    expect(parsed[0].text).toBe('Zero uploads.');
    expect(parsed[0].start).toBeCloseTo(0.5, 2);
  });

  it('splits phrase-level Whisper chunks into word-timed caption segments', () => {
    const words = splitTextToWords('Agriculture and climate change today.', 1.0, 3.5, 'c0');
    expect(words).toHaveLength(5);
    const segments = groupWordsIntoSegments(words, 4);
    expect(segments).toHaveLength(2);
    expect(segments[0].words).toHaveLength(4);
    expect(segments[1].text).toBe('today.');
  });

  it('splits unspaced Japanese/Chinese CJK text and Devanagari danda sentences cleanly', () => {
    const jaWords = splitTextToWords('今日は自動字幕と要約機能をテストします。', 0, 4, 'ja');
    expect(jaWords.length).toBeGreaterThan(2);

    const hiWords = splitTextToWords('नमस्ते। आप कैसे हैं', 0, 4, 'hi');
    const hiSegs = groupWordsIntoSegments(hiWords, 6);
    expect(hiSegs).toHaveLength(2);
    expect(hiSegs[0].text).toBe('नमस्ते।');
  });
});
