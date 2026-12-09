export type AspectRatioPreset = '9:16' | '1:1' | '4:5' | '16:9';

export type CaptionPresetId =
  | 'pop-highlight'
  | 'pill-box'
  | 'classic-subtitle'
  | 'bold-uppercase'
  | 'karaoke-glow'
  | 'frosted-glass';

export type CaptionTextAlign = 'left' | 'center' | 'right';

export type WhisperEngine =
  | 'byok-gemini'
  | 'local-webgpu'
  | 'local-wasm'
  | 'byok-groq'
  | 'byok-openai';

export type DesktopInspectorTab = 'style' | 'summary' | 'crop';

export type MobileDrawerTab = 'captions' | 'style' | 'summary' | 'crop';

export interface ViralClipSuggestion {
  id: string;
  title: string;
  hook: string;
  start: number;
  end: number;
  score: number;
  reason: string;
}

export interface VideoSummary {
  headline: string;
  tldr: string;
  keyPoints: Array<{ time: string; point: string }>;
  actionItems: string[];
  socialCaption: string;
  source: 'gemini-3.8-flash' | 'offline-extractive';
}

export interface CaptionWord {
  id: string;
  text: string;
  start: number; // seconds in source video
  end: number;
  devanagariText?: string; // optional instant script toggle on sample Hinglish demo
}

export interface CaptionSegment {
  id: string;
  start: number; // seconds in source video
  end: number;
  text: string;
  words: CaptionWord[];
}

export interface KeepSegment {
  id: string;
  start: number;
  end: number;
  enabled: boolean;
}

export interface SilenceDetectionConfig {
  thresholdDb: number; // e.g. -34 dB
  minSilenceMs: number; // e.g. 450 ms
  paddingMs: number; // e.g. 120 ms
}

export interface CropConfig {
  aspectRatio: AspectRatioPreset;
  panX: number; // -1 to 1 (0 = centered)
  panY: number; // -1 to 1 (0 = centered)
  zoom: number; // 1 to 2.5
}

export interface CaptionStyle {
  preset: CaptionPresetId;
  fontFamily: string;
  fontWeight: '500' | '700' | '800' | '900';
  fontSizePx: number; // relative to 1080px canvas width
  primaryColor: string;
  highlightColor: string;
  outlineColor: string;
  outlineWidthPx: number;
  backgroundColor: string;
  backgroundOpacity: number;
  borderRadiusPx: number;
  letterSpacingPx: number;
  lineHeightMultiplier: number;
  rotationDeg: number;
  popScale: number;
  shadowEnabled: boolean;
  textAlign: CaptionTextAlign;
  positionXPercent: number; // 15 to 85 (% from left)
  positionYPercent: number; // 12 to 88 (% from top)
  maxWidthPercent: number; // 50 to 92 (% of frame width)
  maxWordsPerLine: number;
  uppercase: boolean;
}

export interface ExportProgress {
  phase: 'preparing' | 'encoding-audio' | 'encoding-video' | 'muxing' | 'done' | 'error';
  progress: number; // 0 to 1
  message: string;
}

export interface WhisperProgress {
  status: 'idle' | 'downloading' | 'transcribing' | 'ready' | 'error';
  progress: number; // 0 to 1
  message: string;
}

export interface ByokSettings {
  geminiApiKey: string;
  groqApiKey: string;
  openaiApiKey: string;
  preferredEngine: WhisperEngine;
  localModelId:
    | 'Xenova/whisper-base'
    | 'Xenova/whisper-base.en'
    | 'Xenova/whisper-tiny.en'
    | 'onnx-community/whisper-tiny.en'
    | 'onnx-community/whisper-base.en'
    | 'onnx-community/whisper-tiny';
  language: string;
  autoCaptionOnLoad: boolean;
}

export interface SavedProjectSnapshot {
  id: string;
  fileName: string;
  duration: number;
  updatedAt: number;
  captions: CaptionSegment[];
  keepSegments: KeepSegment[];
  silenceConfig: SilenceDetectionConfig;
  crop: CropConfig;
  captionStyle: CaptionStyle;
  skipSilences: boolean;
  language?: string;
  summary?: VideoSummary | null;
  videoBlob?: Blob;
  videoMimeType?: string;
  videoSizeBytes?: number;
  hasEmbeddedVideo?: boolean;
}
