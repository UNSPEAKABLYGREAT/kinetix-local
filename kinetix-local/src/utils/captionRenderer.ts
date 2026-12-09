import type {
  AspectRatioPreset,
  CaptionSegment,
  CaptionStyle,
  CaptionTextAlign,
  CropConfig,
} from '../types/studio';
import { findActiveCaption } from './captions';

export function getOutputDimensions(preset: AspectRatioPreset): { width: number; height: number } {
  switch (preset) {
    case '9:16':
      return { width: 1080, height: 1920 };
    case '1:1':
      return { width: 1080, height: 1080 };
    case '4:5':
      return { width: 1080, height: 1350 };
    case '16:9':
      return { width: 1920, height: 1080 };
  }
}

export const CAPTION_FONT_OPTIONS: Array<{ label: string; value: string }> = [
  {
    label: 'Plus Jakarta Sans',
    value: '"Plus Jakarta Sans", Inter, system-ui, -apple-system, sans-serif',
  },
  {
    label: 'Space Grotesk',
    value: '"Space Grotesk", Inter, system-ui, -apple-system, sans-serif',
  },
  {
    label: 'Anton Bold',
    value: 'Anton, Impact, "Arial Black", sans-serif',
  },
  {
    label: 'Oswald Tall',
    value: 'Oswald, "Arial Narrow", sans-serif',
  },
  {
    label: 'Playfair Serif',
    value: '"Playfair Display", Georgia, serif',
  },
  {
    label: 'Mono Typewriter',
    value: '"JetBrains Mono", ui-monospace, monospace',
  },
];

export const CAPTION_ANCHOR_POSITIONS: Array<{
  id: string;
  label: string;
  x: number;
  y: number;
  align: CaptionTextAlign;
}> = [
  { id: 'tl', label: 'Top Left', x: 24, y: 18, align: 'left' },
  { id: 'tc', label: 'Top Center', x: 50, y: 18, align: 'center' },
  { id: 'tr', label: 'Top Right', x: 76, y: 18, align: 'right' },
  { id: 'ml', label: 'Middle Left', x: 24, y: 50, align: 'left' },
  { id: 'mc', label: 'Center', x: 50, y: 50, align: 'center' },
  { id: 'mr', label: 'Middle Right', x: 76, y: 50, align: 'right' },
  { id: 'bl', label: 'Bottom Left', x: 24, y: 80, align: 'left' },
  { id: 'bc', label: 'Bottom Center', x: 50, y: 80, align: 'center' },
  { id: 'br', label: 'Bottom Right', x: 76, y: 80, align: 'right' },
];

export const DEFAULT_CAPTION_STYLE: CaptionStyle = {
  preset: 'pop-highlight',
  fontFamily: CAPTION_FONT_OPTIONS[0].value,
  fontWeight: '800',
  fontSizePx: 62,
  primaryColor: '#ffffff',
  highlightColor: '#facc15',
  outlineColor: '#111111',
  outlineWidthPx: 10,
  backgroundColor: '#171717',
  backgroundOpacity: 0.82,
  borderRadiusPx: 14,
  letterSpacingPx: 0,
  lineHeightMultiplier: 1.32,
  rotationDeg: 0,
  popScale: 1.1,
  shadowEnabled: true,
  textAlign: 'center',
  positionXPercent: 50,
  positionYPercent: 78,
  maxWidthPercent: 84,
  maxWordsPerLine: 4,
  uppercase: false,
};

export const CAPTION_THEME_PRESETS: Array<{
  id: string;
  label: string;
  patch: Partial<CaptionStyle>;
}> = [
  {
    id: 'hormozi-gold',
    label: 'Creator Gold',
    patch: {
      preset: 'pop-highlight',
      fontFamily: CAPTION_FONT_OPTIONS[2].value,
      fontWeight: '900',
      primaryColor: '#ffffff',
      highlightColor: '#facc15',
      outlineColor: '#000000',
      outlineWidthPx: 12,
      uppercase: true,
      shadowEnabled: true,
      popScale: 1.12,
    },
  },
  {
    id: 'terracotta-pill',
    label: 'Terracotta Pill',
    patch: {
      preset: 'pill-box',
      fontFamily: CAPTION_FONT_OPTIONS[0].value,
      fontWeight: '800',
      primaryColor: '#ffffff',
      highlightColor: '#e05a3a',
      outlineColor: '#171717',
      outlineWidthPx: 8,
      borderRadiusPx: 18,
      uppercase: false,
    },
  },
  {
    id: 'frosted-minimal',
    label: 'Frosted Minimal',
    patch: {
      preset: 'frosted-glass',
      fontFamily: CAPTION_FONT_OPTIONS[0].value,
      fontWeight: '700',
      primaryColor: '#171717',
      highlightColor: '#e05a3a',
      backgroundColor: '#ffffff',
      backgroundOpacity: 0.88,
      outlineWidthPx: 0,
      borderRadiusPx: 18,
      shadowEnabled: true,
      uppercase: false,
    },
  },
  {
    id: 'editorial-serif',
    label: 'Editorial Serif',
    patch: {
      preset: 'classic-subtitle',
      fontFamily: CAPTION_FONT_OPTIONS[4].value,
      fontWeight: '700',
      primaryColor: '#faf5e8',
      highlightColor: '#f9cf58',
      backgroundColor: '#171717',
      backgroundOpacity: 0.88,
      borderRadiusPx: 12,
      outlineWidthPx: 4,
      uppercase: false,
    },
  },
];

export const DEFAULT_CROP_CONFIG: CropConfig = {
  aspectRatio: '9:16',
  panX: 0,
  panY: 0,
  zoom: 1,
};

export function hexToRgba(hexOrColor: string, alpha: number): string {
  const clamped = Math.max(0, Math.min(1, alpha));
  const raw = hexOrColor.trim();
  if (!raw.startsWith('#')) return raw;
  let hex = raw.slice(1);
  if (hex.length === 3) {
    hex = hex
      .split('')
      .map((c) => c + c)
      .join('');
  }
  if (hex.length !== 6) return raw;
  const r = Number.parseInt(hex.slice(0, 2), 16);
  const g = Number.parseInt(hex.slice(2, 4), 16);
  const b = Number.parseInt(hex.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${clamped.toFixed(2)})`;
}

interface WrappedLine {
  words: Array<{ text: string; isActive: boolean; isSpoken: boolean }>;
  fullText: string;
  isRtl: boolean;
  joiner: string;
}

const RTL_CHAR_RE = /[\u0590-\u05ff\u0600-\u06ff\u0750-\u077f\u08a0-\u08ff\ufb50-\ufdff\ufe70-\ufeff]/;
const CJK_CHAR_RE = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/;

function buildWrappedLines(
  ctx: CanvasRenderingContext2D,
  segment: CaptionSegment,
  activeWordIndex: number,
  maxLineWidth: number,
  maxWordsPerLine: number,
  uppercase: boolean
): WrappedLine[] {
  const isRtl = RTL_CHAR_RE.test(segment.text);
  const isCjkOnly = CJK_CHAR_RE.test(segment.text) && !/\s/.test(segment.text.trim());
  const joiner = isCjkOnly ? '' : ' ';
  const effectiveMaxWords = isCjkOnly ? Math.max(maxWordsPerLine, 12) : maxWordsPerLine;

  // Break any oversized single token (e.g. unspaced CJK imported SRT) before measuring lines
  const expandedTokens: Array<{ text: string; isActive: boolean; isSpoken: boolean }> = [];
  for (let i = 0; i < segment.words.length; i++) {
    const rawWord = segment.words[i].text;
    const displayText = uppercase ? rawWord.toUpperCase() : rawWord;
    const isActive = i === activeWordIndex;
    const isSpoken = activeWordIndex >= 0 && i <= activeWordIndex;

    if (ctx.measureText(displayText).width > maxLineWidth && displayText.length > 2) {
      let chunk = '';
      for (const ch of Array.from(displayText)) {
        if (chunk && ctx.measureText(chunk + ch).width > maxLineWidth * 0.92) {
          expandedTokens.push({ text: chunk, isActive, isSpoken });
          chunk = ch;
        } else {
          chunk += ch;
        }
      }
      if (chunk) expandedTokens.push({ text: chunk, isActive, isSpoken });
    } else {
      expandedTokens.push({ text: displayText, isActive, isSpoken });
    }
  }

  const lines: WrappedLine[] = [];
  let currentWords: Array<{ text: string; isActive: boolean; isSpoken: boolean }> = [];

  for (const tok of expandedTokens) {
    const candidate = [...currentWords.map((w) => w.text), tok.text].join(joiner);
    const width = ctx.measureText(candidate).width;

    if (
      currentWords.length > 0 &&
      (width > maxLineWidth || currentWords.length >= effectiveMaxWords)
    ) {
      lines.push({
        words: currentWords,
        fullText: currentWords.map((w) => w.text).join(joiner),
        isRtl,
        joiner,
      });
      currentWords = [];
    }

    currentWords.push(tok);
  }

  if (currentWords.length > 0) {
    lines.push({
      words: currentWords,
      fullText: currentWords.map((w) => w.text).join(joiner),
      isRtl,
      joiner,
    });
  }

  return lines;
}

/**
 * Renders one video frame with aspect-ratio crop + pan/zoom + custom X/Y/aligned/rotated captions.
 * Used identically for both live preview and offline WebCodecs MP4 export.
 */
export function renderStudioFrame(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  source: HTMLVideoElement | HTMLCanvasElement | OffscreenCanvas | ImageBitmap,
  sourceWidth: number,
  sourceHeight: number,
  outWidth: number,
  outHeight: number,
  crop: CropConfig,
  captions: CaptionSegment[],
  captionStyle: CaptionStyle,
  currentTimeSec: number
): void {
  ctx.save();
  ctx.fillStyle = '#111111';
  ctx.fillRect(0, 0, outWidth, outHeight);

  if (sourceWidth > 0 && sourceHeight > 0) {
    const outAspect = outWidth / outHeight;
    const srcAspect = sourceWidth / sourceHeight;

    let baseCropW: number;
    let baseCropH: number;
    if (srcAspect > outAspect) {
      baseCropH = sourceHeight;
      baseCropW = sourceHeight * outAspect;
    } else {
      baseCropW = sourceWidth;
      baseCropH = sourceWidth / outAspect;
    }

    const zoom = Math.max(1, crop.zoom);
    const cropW = baseCropW / zoom;
    const cropH = baseCropH / zoom;

    const maxPanX = Math.max(0, (sourceWidth - cropW) / 2);
    const maxPanY = Math.max(0, (sourceHeight - cropH) / 2);
    const sx = (sourceWidth - cropW) / 2 + crop.panX * maxPanX;
    const sy = (sourceHeight - cropH) / 2 + crop.panY * maxPanY;

    ctx.drawImage(source, sx, sy, cropW, cropH, 0, 0, outWidth, outHeight);
  }

  const { segment, activeWordIndex } = findActiveCaption(captions, currentTimeSec);
  if (segment) {
    const c2d = ctx as CanvasRenderingContext2D & { letterSpacing?: string };
    const scale = outWidth / 1080;
    const fontSize = Math.round(captionStyle.fontSizePx * scale);
    const weight = captionStyle.fontWeight || '800';
    c2d.font = `${weight} ${fontSize}px ${captionStyle.fontFamily}`;
    c2d.textBaseline = 'middle';
    c2d.textAlign = 'left';
    if ('letterSpacing' in c2d) {
      c2d.letterSpacing = `${(captionStyle.letterSpacingPx ?? 0) * scale}px`;
    }

    const maxWidthPct = Math.max(40, Math.min(94, captionStyle.maxWidthPercent ?? 84));
    const maxLineWidth = outWidth * (maxWidthPct / 100);
    const lines = buildWrappedLines(
      c2d,
      segment,
      activeWordIndex,
      maxLineWidth,
      captionStyle.maxWordsPerLine,
      captionStyle.uppercase || captionStyle.preset === 'bold-uppercase'
    );

    const lineHeight = fontSize * (captionStyle.lineHeightMultiplier ?? 1.32);
    const totalHeight = lines.length * lineHeight;
    const anchorX = ((captionStyle.positionXPercent ?? 50) / 100) * outWidth;
    const anchorY = (captionStyle.positionYPercent / 100) * outHeight;

    const radius = (captionStyle.borderRadiusPx ?? 14) * scale;
    const outlinePx = (captionStyle.outlineWidthPx ?? 10) * scale;
    const align = captionStyle.textAlign ?? 'center';
    const rotationRad = ((captionStyle.rotationDeg ?? 0) * Math.PI) / 180;

    c2d.save();
    if (rotationRad !== 0) {
      c2d.translate(anchorX, anchorY);
      c2d.rotate(rotationRad);
      c2d.translate(-anchorX, -anchorY);
    }

    // Measure widest line for frosted-glass block background
    const baseSpaceWidth = c2d.measureText(' ').width;
    const lineMetrics = lines.map((line) => {
      const gapWidth = line.joiner === '' ? 0 : baseSpaceWidth;
      const wordWidths = line.words.map((w) => c2d.measureText(w.text).width);
      const totalLineWidth =
        wordWidths.reduce((a, b) => a + b, 0) + gapWidth * Math.max(0, line.words.length - 1);
      return { line, wordWidths, totalLineWidth, gapWidth };
    });

    const getLineStartX = (lineW: number): number => {
      const rawX =
        align === 'left'
          ? anchorX - maxLineWidth / 2
          : align === 'right'
          ? anchorX + maxLineWidth / 2 - lineW
          : anchorX - lineW / 2;
      const margin = outWidth * 0.04;
      return Math.max(margin, Math.min(outWidth - margin - lineW, rawX));
    };

    if (captionStyle.preset === 'frosted-glass' && lineMetrics.length > 0) {
      const padX = 28 * scale;
      const padY = 18 * scale;
      const maxBlockW = Math.max(...lineMetrics.map((m) => m.totalLineWidth));
      const rawBlockX = getLineStartX(maxBlockW) - padX;
      const clampedW = Math.min(outWidth * 0.94, maxBlockW + padX * 2);
      const blockX = Math.max(outWidth * 0.03, Math.min(outWidth * 0.97 - clampedW, rawBlockX));
      const blockY = anchorY - totalHeight / 2 - padY / 2;
      c2d.save();
      if (captionStyle.shadowEnabled) {
        c2d.shadowColor = 'rgba(0, 0, 0, 0.28)';
        c2d.shadowBlur = 24 * scale;
        c2d.shadowOffsetY = 8 * scale;
      }
      c2d.fillStyle = hexToRgba(
        captionStyle.backgroundColor,
        captionStyle.backgroundOpacity ?? 0.85
      );
      c2d.beginPath();
      c2d.roundRect(blockX, blockY, clampedW, totalHeight + padY, radius);
      c2d.fill();
      c2d.restore();
    }

    let currentY = anchorY - totalHeight / 2 + lineHeight / 2;

    for (const { line, wordWidths, totalLineWidth, gapWidth } of lineMetrics) {
      const lineStartX = getLineStartX(totalLineWidth);
      let cursorX = line.isRtl ? lineStartX + totalLineWidth : lineStartX;

      if (captionStyle.preset === 'classic-subtitle') {
        const padX = 24 * scale;
        const padY = 12 * scale;
        c2d.fillStyle = hexToRgba(
          captionStyle.backgroundColor,
          captionStyle.backgroundOpacity ?? 0.85
        );
        c2d.beginPath();
        c2d.roundRect(
          lineStartX - padX,
          currentY - fontSize / 2 - padY / 2,
          totalLineWidth + padX * 2,
          fontSize + padY,
          radius
        );
        c2d.fill();
      }

      if ('direction' in c2d) {
        c2d.direction = line.isRtl ? 'rtl' : 'ltr';
      }
      c2d.textAlign = line.isRtl ? 'right' : 'left';

      for (let i = 0; i < line.words.length; i++) {
        const word = line.words[i];
        const wordW = wordWidths[i];
        const drawX = line.isRtl ? cursorX - wordW : cursorX;

        if (captionStyle.preset === 'pill-box' && word.isActive) {
          const padX = 14 * scale;
          const padY = 8 * scale;
          c2d.fillStyle = captionStyle.highlightColor;
          c2d.beginPath();
          c2d.roundRect(
            drawX - padX,
            currentY - fontSize / 2 - padY / 2,
            wordW + padX * 2,
            fontSize + padY,
            radius
          );
          c2d.fill();
        }

        c2d.save();
        if (captionStyle.preset === 'pop-highlight' && word.isActive) {
          const pop = captionStyle.popScale ?? 1.1;
          const cx = drawX + wordW / 2;
          c2d.translate(cx, currentY);
          c2d.scale(pop, pop);
          c2d.translate(-cx, -currentY);
        }

        c2d.lineJoin = 'round';
        c2d.strokeStyle = captionStyle.outlineColor || '#000000';
        c2d.lineWidth = outlinePx;

        if (captionStyle.shadowEnabled && captionStyle.preset !== 'frosted-glass') {
          c2d.shadowColor =
            captionStyle.preset === 'karaoke-glow' && word.isActive
              ? captionStyle.highlightColor
              : 'rgba(0, 0, 0, 0.58)';
          c2d.shadowBlur = (captionStyle.preset === 'karaoke-glow' && word.isActive ? 22 : 12) * scale;
          c2d.shadowOffsetY = captionStyle.preset === 'karaoke-glow' && word.isActive ? 0 : 4 * scale;
        } else {
          c2d.shadowColor = 'transparent';
        }

        const textAnchorX = line.isRtl ? cursorX : drawX;

        if (
          outlinePx > 0 &&
          captionStyle.preset !== 'frosted-glass' &&
          (captionStyle.preset !== 'pill-box' || !word.isActive)
        ) {
          c2d.strokeText(word.text, textAnchorX, currentY);
        } else if (captionStyle.preset === 'pill-box' && word.isActive) {
          c2d.shadowColor = 'transparent';
        }

        if (captionStyle.preset === 'pill-box') {
          c2d.fillStyle = word.isActive ? '#ffffff' : captionStyle.primaryColor;
        } else if (captionStyle.preset === 'karaoke-glow') {
          c2d.fillStyle = word.isSpoken ? captionStyle.highlightColor : captionStyle.primaryColor;
        } else {
          c2d.fillStyle = word.isActive ? captionStyle.highlightColor : captionStyle.primaryColor;
        }

        c2d.fillText(word.text, textAnchorX, currentY);
        c2d.restore();

        if (line.isRtl) {
          cursorX -= wordW + gapWidth;
        } else {
          cursorX += wordW + gapWidth;
        }
      }

      if ('direction' in c2d) {
        c2d.direction = 'ltr';
      }
      c2d.textAlign = 'left';

      currentY += lineHeight;
    }

    c2d.restore();
  }

  ctx.restore();
}
