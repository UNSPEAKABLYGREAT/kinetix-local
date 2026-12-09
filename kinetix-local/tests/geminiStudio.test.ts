import { describe, expect, it, vi } from 'vitest';
import {
  findViralClipsWithGemini,
  transcribeWithGoogleAiStudio,
} from '../src/utils/geminiStudio';

const createMock = vi.fn();

vi.mock('@google/genai', () => ({
  GoogleGenAI: vi.fn().mockImplementation(() => ({
    interactions: {
      create: createMock,
    },
  })),
}));

describe('geminiStudio', () => {
  it('parses word_info annotations from gemini-3.5-transcribe', async () => {
    createMock.mockResolvedValueOnce({
      output_text: 'Zero uploads.',
      steps: [
        {
          type: 'model_output',
          content: [
            {
              type: 'text',
              text: 'Zero uploads.',
              annotations: [
                {
                  type: 'word_info',
                  text: 'Zero',
                  start_offset: '0.250s',
                  end_offset: '0.600s',
                },
                {
                  type: 'word_info',
                  text: 'uploads.',
                  start_offset: '0.650s',
                  end_offset: '1.100s',
                },
              ],
            },
          ],
        },
      ],
    });

    const segs = await transcribeWithGoogleAiStudio({
      apiKey: 'AIza-test-key',
      samples16k: new Float32Array(16000),
      language: 'en',
    });

    expect(createMock).toHaveBeenCalledWith(
      expect.objectContaining({ model: 'gemini-3.5-transcribe' })
    );
    expect(segs).toHaveLength(1);
    expect(segs[0].text).toBe('Zero uploads.');
    expect(segs[0].words[0].start).toBeCloseTo(0.25, 2);
    expect(segs[0].words[1].end).toBeCloseTo(1.1, 2);
  });

  it('returns ranked viral clips from gemini-3.8-flash', async () => {
    createMock.mockResolvedValueOnce({
      output_text: JSON.stringify([
        {
          title: 'Zero Server Bills',
          hook: 'Zero uploads, zero cloud fees.',
          start: 0.35,
          end: 4.5,
          score: 94,
          reason: 'Strong contrarian opener with clear benefit.',
        },
      ]),
    });

    const clips = await findViralClipsWithGemini({
      apiKey: 'AIza-test-key',
      duration: 10,
      captions: [
        {
          id: 's1',
          start: 0.35,
          end: 2.1,
          text: 'Zero uploads, zero cloud fees.',
          words: [],
        },
      ],
    });

    expect(createMock).toHaveBeenCalledWith(
      expect.objectContaining({ model: 'gemini-3.8-flash' })
    );
    expect(clips).toHaveLength(1);
    expect(clips[0].title).toBe('Zero Server Bills');
    expect(clips[0].score).toBe(94);
  });
});
