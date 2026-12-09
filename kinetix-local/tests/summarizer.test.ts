import { describe, expect, it, vi } from 'vitest';
import {
  summarizeTranscriptOffline,
  summarizeVideoTranscript,
} from '../src/utils/summarizer';

const createMock = vi.fn();

vi.mock('@google/genai', () => ({
  GoogleGenAI: vi.fn().mockImplementation(() => ({
    interactions: {
      create: createMock,
    },
  })),
}));

describe('summarizer', () => {
  const sampleCaptions = [
    {
      id: 'c1',
      start: 0.4,
      end: 2.5,
      text: 'Agriculture drives major climate emissions across Europe.',
      words: [],
    },
    {
      id: 'c2',
      start: 2.8,
      end: 5.2,
      text: 'We must protect peatland habitats and cut carbon output.',
      words: [],
    },
  ];

  it('summarizes locally offline when no Gemini key is supplied', async () => {
    const res = await summarizeVideoTranscript({
      apiKey: '',
      captions: sampleCaptions,
      duration: 12,
    });

    expect(res.source).toBe('offline-extractive');
    expect(res.headline).toContain('Key Focus:');
    expect(res.tldr).toContain('12s clip covering');
    expect(res.keyPoints.length).toBeGreaterThan(0);
    expect(res.socialCaption).toContain('#clipstudio');
  });

  it('uses Google AI Studio gemini-3.8-flash when an API key is provided', async () => {
    createMock.mockResolvedValueOnce({
      output_text: JSON.stringify({
        headline: 'Protecting Peatlands Cuts EU Emissions',
        tldr: 'Speaker urges immediate protection of European peatlands and farming reform.',
        keyPoints: [{ time: '00:00', point: 'Agriculture impacts climate.' }],
        actionItems: ['Share 9:16 opener clip'],
        socialCaption: 'Protect our habitats #climate #eu #shorts',
      }),
    });

    const res = await summarizeVideoTranscript({
      apiKey: 'AIza-test-key',
      captions: sampleCaptions,
      duration: 12,
    });

    expect(createMock).toHaveBeenCalledWith(
      expect.objectContaining({ model: 'gemini-3.8-flash' })
    );
    expect(res.source).toBe('gemini-3.8-flash');
    expect(res.headline).toBe('Protecting Peatlands Cuts EU Emissions');
  });

  it('throws cleanly if captions are empty', () => {
    expect(() => summarizeTranscriptOffline([], 10)).toThrow();
  });

  it('preserves Hindi and Tamil Unicode scripts cleanly in offline summaries', () => {
    const hindiRes = summarizeTranscriptOffline(
      [
        {
          id: 'h1',
          start: 0,
          end: 3,
          text: 'नमस्ते दोस्तों आज हम स्वच्छ ऊर्जा और भविष्य के बारे में बात करेंगे।',
          words: [],
        },
        {
          id: 'h2',
          start: 3.5,
          end: 7,
          text: 'स्वच्छ ऊर्जा हर घर के लिए बहुत जरूरी है।',
          words: [],
        },
      ],
      14
    );
    expect(hindiRes.headline).toContain('स्वच्छ');
    expect(hindiRes.keyPoints.length).toBeGreaterThan(0);

    const tamilRes = summarizeTranscriptOffline(
      [
        {
          id: 't1',
          start: 0,
          end: 3,
          text: 'வணக்கம் நண்பர்களே இன்று நாம் பசுமை தொழில்நுட்பம் பற்றி பேசுவோம்.',
          words: [],
        },
        {
          id: 't2',
          start: 3.5,
          end: 7,
          text: 'பசுமை தொழில்நுட்பம் எதிர்காலத்திற்கு மிகவும் அவசியம்.',
          words: [],
        },
      ],
      14
    );
    expect(tamilRes.headline).toContain('பசுமை');
    expect(tamilRes.socialCaption).toContain('#பசுமை');
  });
});
