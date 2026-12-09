import { describe, expect, it } from 'vitest';
import {
  DEFAULT_CAPTION_STYLE,
  DEFAULT_CROP,
  DEFAULT_SILENCE_CONFIG,
  HINGLISH_DEMO_SEGMENTS,
  KINETIX_FAQ,
} from '../src/data/presets';
import type { SavedProjectSnapshot } from '../src/types/studio';

describe('Kinetix Local presets & SavedProjectSnapshot contract', () => {
  it('provides Hinglish demo segments with dual roman + devanagari text', () => {
    expect(HINGLISH_DEMO_SEGMENTS.length).toBeGreaterThanOrEqual(3);
    const firstWord = HINGLISH_DEMO_SEGMENTS[0].words[0];
    expect(firstWord.text).toBe('Yaar');
    expect(firstWord.devanagariText).toBe('यार');
  });

  it('supports SavedProjectSnapshot with embedded videoBlob, language, and summary', () => {
    const fakeBlob = new Blob(['video-bytes'], { type: 'video/mp4' });
    const snapshot: SavedProjectSnapshot = {
      id: 'proj-test-1',
      fileName: 'tamil-reel.mp4',
      duration: 18.5,
      updatedAt: 1700000000000,
      captions: HINGLISH_DEMO_SEGMENTS,
      keepSegments: [{ id: 'k1', start: 0, end: 18.5, enabled: true }],
      silenceConfig: DEFAULT_SILENCE_CONFIG,
      crop: DEFAULT_CROP,
      captionStyle: DEFAULT_CAPTION_STYLE,
      skipSilences: true,
      language: 'ta',
      videoBlob: fakeBlob,
      videoMimeType: 'video/mp4',
      videoSizeBytes: fakeBlob.size,
      hasEmbeddedVideo: true,
      summary: {
        headline: 'Test Summary',
        tldr: 'Offline verification summary.',
        keyPoints: [{ time: '00:02', point: 'Start of clip' }],
        actionItems: ['Export MP4'],
        socialCaption: '#kinetixlocal',
        source: 'offline-extractive',
      },
    };

    expect(snapshot.language).toBe('ta');
    expect(snapshot.videoBlob?.size).toBe(fakeBlob.size);
    expect(snapshot.summary?.source).toBe('offline-extractive');
    expect(KINETIX_FAQ.length).toBeGreaterThanOrEqual(4);
  });
});
