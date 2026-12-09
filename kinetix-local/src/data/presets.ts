import type {
  ByokSettings,
  CaptionSegment,
  CaptionStyle,
  CropConfig,
  SilenceDetectionConfig,
} from '../types/studio';

export const DEFAULT_CROP: CropConfig = {
  aspectRatio: '9:16',
  panX: 0,
  panY: 0,
  zoom: 1,
};

export const DEFAULT_SILENCE_CONFIG: SilenceDetectionConfig = {
  thresholdDb: -34,
  minSilenceMs: 450,
  paddingMs: 120,
};

export const DEFAULT_CAPTION_STYLE: CaptionStyle = {
  preset: 'pop-highlight',
  fontFamily: '"Geist Variable", "Inter", system-ui, sans-serif',
  fontWeight: '800',
  fontSizePx: 54,
  primaryColor: '#FFFFFF',
  highlightColor: '#F59E0B',
  outlineColor: '#070708',
  outlineWidthPx: 6,
  backgroundColor: '#121216',
  backgroundOpacity: 0.78,
  borderRadiusPx: 14,
  letterSpacingPx: 0,
  lineHeightMultiplier: 1.25,
  rotationDeg: 0,
  popScale: 1.12,
  shadowEnabled: true,
  textAlign: 'center',
  positionXPercent: 50,
  positionYPercent: 78,
  maxWidthPercent: 84,
  maxWordsPerLine: 4,
  uppercase: false,
};

export const SWATCH_COLORS = ['#FFFFFF', '#F59E0B', '#10B981', '#38BDF8', '#FB7185', '#A78BFA'];

export const LOCAL_MODEL_OPTIONS: Array<{
  id: ByokSettings['localModelId'];
  label: string;
  badge: string;
}> = [
  {
    id: 'Xenova/whisper-base',
    label: 'Whisper Base • 99 Languages (Offline)',
    badge: '74M Bundled',
  },
  {
    id: 'onnx-community/whisper-base.en',
    label: 'Whisper Base EN • English Fast',
    badge: '85MB Cache',
  },
  {
    id: 'onnx-community/whisper-tiny.en',
    label: 'Whisper Tiny EN • Ultra-Light',
    badge: '45MB Cache',
  },
  {
    id: 'onnx-community/whisper-tiny',
    label: 'Whisper Tiny • 99 Languages',
    badge: '55MB Cache',
  },
];

export const HINGLISH_DEMO_SEGMENTS: CaptionSegment[] = [
  {
    id: 'h-seg-1',
    start: 0.2,
    end: 1.55,
    text: 'Yaar honestly, cloud upload karna slow tha.',
    words: [
      { id: 'hw-1', text: 'Yaar', devanagariText: 'यार', start: 0.2, end: 0.44 },
      { id: 'hw-2', text: 'honestly,', devanagariText: 'ऑनेस्टली,', start: 0.45, end: 0.72 },
      { id: 'hw-3', text: 'cloud', devanagariText: 'क्लाउड', start: 0.73, end: 0.96 },
      { id: 'hw-4', text: 'upload', devanagariText: 'अपलोड', start: 0.97, end: 1.2 },
      { id: 'hw-5', text: 'karna', devanagariText: 'करना', start: 1.21, end: 1.38 },
      { id: 'hw-6', text: 'slow', devanagariText: 'स्लो', start: 1.39, end: 1.48 },
      { id: 'hw-7', text: 'tha.', devanagariText: 'था।', start: 1.49, end: 1.55 },
    ],
  },
  {
    id: 'h-seg-2',
    start: 2.35,
    end: 3.55,
    text: 'Kinetix runs offline with zero fees.',
    words: [
      { id: 'hw-8', text: 'Kinetix', devanagariText: 'Kinetix', start: 2.35, end: 2.58 },
      { id: 'hw-9', text: 'runs', devanagariText: 'चलता', start: 2.59, end: 2.78 },
      { id: 'hw-10', text: 'offline', devanagariText: 'ऑफ़लाइन', start: 2.79, end: 3.04 },
      { id: 'hw-11', text: 'with', devanagariText: 'बिना', start: 3.05, end: 3.22 },
      { id: 'hw-12', text: 'zero', devanagariText: 'ज़ीरो', start: 3.23, end: 3.4 },
      { id: 'hw-13', text: 'fees.', devanagariText: 'फीस।', start: 3.41, end: 3.55 },
    ],
  },
  {
    id: 'h-seg-3',
    start: 4.05,
    end: 4.7,
    text: 'Instant Hinglish & 99 languages ready!',
    words: [
      { id: 'hw-14', text: 'Instant', devanagariText: 'तुरंत', start: 4.05, end: 4.18 },
      { id: 'hw-15', text: 'Hinglish', devanagariText: 'हिंग्लिश', start: 4.19, end: 4.32 },
      { id: 'hw-16', text: '&', devanagariText: 'और', start: 4.33, end: 4.39 },
      { id: 'hw-17', text: '99', devanagariText: '99', start: 4.4, end: 4.48 },
      { id: 'hw-18', text: 'languages', devanagariText: 'भाषाएँ', start: 4.49, end: 4.61 },
      { id: 'hw-19', text: 'ready!', devanagariText: 'रेडी!', start: 4.62, end: 4.7 },
    ],
  },
];

export const KINETIX_FAQ = [
  {
    q: 'Does my video ever leave my computer or phone?',
    a: 'Never. Audio extraction, silence detection, 99-language Whisper captions, canvas styling, and MP4 encoding all execute locally inside your browser or Android app. Only optional Cloud AI keys you paste ever contact an external API.',
  },
  {
    q: 'How do Saved Videos work between sessions?',
    a: 'Every clip you open — including the video itself, edited captions, language choice, style preset, silence cuts, and summary — is saved locally in your browser IndexedDB so you can reload, reopen in 1 click, and re-export anytime.',
  },
  {
    q: 'Can I speak Hindi, Tamil, or 99 other languages?',
    a: 'Yes. Kinetix Local ships with the quantized multilingual Whisper Base engine built in offline, supporting Tamil, Hindi, Telugu, Spanish, Arabic, Japanese, English, and 90+ more languages with zero extra downloads.',
  },
  {
    q: 'Can I upload my own brand fonts and export clean MP4 files?',
    a: 'Yes. Upload any .ttf, .otf, or .woff2 font, customize 9-point placement or drag captions freely on screen, export SRT/VTT subtitles, and render hardware-accelerated 1080p MP4 clips with zero watermarks or subscription gates.',
  },
];
