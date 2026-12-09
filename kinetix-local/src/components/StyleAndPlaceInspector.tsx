import { useRef } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ChevronDown,
  RotateCcw,
  Upload,
} from 'lucide-react';
import { DEFAULT_CAPTION_STYLE, SWATCH_COLORS } from '../data/presets';
import type { CaptionStyle } from '../types/studio';
import {
  CAPTION_ANCHOR_POSITIONS,
  CAPTION_FONT_OPTIONS,
  CAPTION_THEME_PRESETS,
} from '../utils/captionRenderer';
import { SliderField } from './SliderField';

interface StyleAndPlaceInspectorProps {
  captionStyle: CaptionStyle;
  customFontName: string | null;
  onChange: (next: CaptionStyle) => void;
  onUploadCustomFont: (file: File) => void;
}

export function StyleAndPlaceInspector({
  captionStyle,
  customFontName,
  onChange,
  onUploadCustomFont,
}: StyleAndPlaceInspectorProps) {
  const fontInputRef = useRef<HTMLInputElement>(null);

  const patch = (next: Partial<CaptionStyle>) => {
    onChange({ ...captionStyle, ...next });
  };

  return (
    <div className="space-y-4">
      <input
        ref={fontInputRef}
        type="file"
        accept=".ttf,.otf,.woff,.woff2"
        className="sr-only"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onUploadCustomFont(f);
          e.target.value = '';
        }}
      />

      {/* Preset Grid */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="font-mono-tech text-[10px] uppercase tracking-[0.14em] text-zinc-400">
            Kinetic Presets
          </span>
          <button
            type="button"
            onClick={() => onChange({ ...DEFAULT_CAPTION_STYLE })}
            className="flex items-center gap-1 text-[10px] text-zinc-400 hover:text-amber-300"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            <span>Reset</span>
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {CAPTION_THEME_PRESETS.map((preset) => {
            const active =
              captionStyle.preset === preset.patch.preset &&
              captionStyle.highlightColor.toLowerCase() ===
                (preset.patch.highlightColor ?? '').toLowerCase();
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => patch(preset.patch as Partial<CaptionStyle>)}
                className={`rounded-xl border p-2.5 text-left transition ${
                  active
                    ? 'border-amber-500/60 bg-amber-500/[0.1] shadow-[0_0_20px_rgba(245,158,11,0.12)]'
                    : 'border-white/[0.08] bg-[#121216] hover:border-white/[0.18]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-zinc-100">{preset.label}</p>
                  <span
                    className="h-2.5 w-2.5 rounded-full border border-white/20"
                    style={{ backgroundColor: preset.patch.highlightColor || '#F59E0B' }}
                  />
                </div>
                <p className="font-mono-tech mt-1 text-[10px] text-zinc-400">
                  {preset.patch.preset || 'style'}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* 9-Point Placement Snap & Alignment */}
      <div className="rounded-xl border border-white/[0.08] bg-[#121216] p-3 space-y-3">
        <div className="flex items-center justify-between">
          <span className="font-mono-tech text-[10px] uppercase tracking-[0.14em] text-zinc-400">
            Screen Placement
          </span>
          <div className="inline-flex rounded-md border border-white/[0.08] bg-[#070708] p-0.5">
            {(['left', 'center', 'right'] as const).map((align) => {
              const Icon = align === 'left' ? AlignLeft : align === 'center' ? AlignCenter : AlignRight;
              return (
                <button
                  key={align}
                  type="button"
                  onClick={() => patch({ textAlign: align })}
                  aria-label={`Align captions ${align}`}
                  className={`flex h-6 w-7 items-center justify-center rounded ${
                    captionStyle.textAlign === align
                      ? 'bg-amber-500 text-zinc-950'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-1.5">
          {CAPTION_ANCHOR_POSITIONS.map((anchor) => {
            const near =
              Math.abs(captionStyle.positionXPercent - anchor.x) <= 6 &&
              Math.abs(captionStyle.positionYPercent - anchor.y) <= 6;
            return (
              <button
                key={anchor.id}
                type="button"
                onClick={() =>
                  patch({
                    positionXPercent: anchor.x,
                    positionYPercent: anchor.y,
                    textAlign: anchor.align,
                  })
                }
                className={`h-7 rounded-md border text-[10px] font-medium transition ${
                  near
                    ? 'border-amber-500/60 bg-amber-500/15 text-amber-300'
                    : 'border-white/[0.07] bg-[#070708] text-zinc-400 hover:border-white/20 hover:text-zinc-200'
                }`}
              >
                {anchor.label}
              </button>
            );
          })}
        </div>

        <SliderField
          label="Sideways Position (X)"
          min={15}
          max={85}
          value={captionStyle.positionXPercent}
          unit="%"
          onChange={(v) => patch({ positionXPercent: v })}
        />
        <SliderField
          label="Vertical Safe-Zone (Y)"
          min={12}
          max={88}
          value={captionStyle.positionYPercent}
          unit="%"
          onChange={(v) => patch({ positionYPercent: v })}
        />
      </div>

      {/* Typography & Custom TTF */}
      <div className="rounded-xl border border-white/[0.08] bg-[#121216] p-3 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono-tech text-[10px] uppercase tracking-[0.14em] text-zinc-400">
            Typography
          </span>
          <button
            type="button"
            onClick={() => fontInputRef.current?.click()}
            className="flex h-7 items-center gap-1 rounded-md border border-amber-500/35 bg-amber-500/10 px-2 text-[10px] font-semibold text-amber-300 hover:bg-amber-500/20"
          >
            <Upload className="h-3 w-3" aria-hidden="true" />
            <span>{customFontName ? customFontName : 'Upload .TTF Font'}</span>
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <label className="sr-only" htmlFor="style-font-family">
            Caption font family
          </label>
          <select
            id="style-font-family"
            value={captionStyle.fontFamily}
            onChange={(e) => patch({ fontFamily: e.target.value })}
            className="h-8 rounded-lg border border-white/[0.09] bg-[#070708] px-2 text-[11px] text-zinc-100 focus:border-amber-500 focus:outline-none"
          >
            <option value='"Geist Variable", "Inter", system-ui, sans-serif'>
              Geist Sans (Studio)
            </option>
            {customFontName && <option value={captionStyle.fontFamily}>{customFontName}</option>}
            {CAPTION_FONT_OPTIONS.map((f) => (
              <option key={f.label} value={f.value}>
                {f.label}
              </option>
            ))}
          </select>

          <label className="sr-only" htmlFor="style-font-weight">
            Caption font weight
          </label>
          <select
            id="style-font-weight"
            value={captionStyle.fontWeight}
            onChange={(e) => patch({ fontWeight: e.target.value as CaptionStyle['fontWeight'] })}
            className="h-8 rounded-lg border border-white/[0.09] bg-[#070708] px-2 text-[11px] text-zinc-100 focus:border-amber-500 focus:outline-none"
          >
            <option value="500">Medium (500)</option>
            <option value="700">Bold (700)</option>
            <option value="800">ExtraBold (800)</option>
            <option value="900">Black (900)</option>
          </select>
        </div>

        <SliderField
          label="Text Size"
          min={28}
          max={96}
          value={captionStyle.fontSizePx}
          unit="px"
          onChange={(v) => patch({ fontSizePx: v })}
        />

        <div className="flex flex-wrap gap-3 text-xs text-zinc-300">
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={captionStyle.uppercase}
              onChange={(e) => patch({ uppercase: e.target.checked })}
              className="h-3.5 w-3.5 accent-amber-500"
            />
            <span>ALL CAPS</span>
          </label>

          <label className="flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={captionStyle.shadowEnabled}
              onChange={(e) => patch({ shadowEnabled: e.target.checked })}
              className="h-3.5 w-3.5 accent-amber-500"
            />
            <span>Drop Shadow</span>
          </label>
        </div>
      </div>

      {/* Brand Kit Colors */}
      <div className="rounded-xl border border-white/[0.08] bg-[#121216] p-3 space-y-3">
        <span className="font-mono-tech block text-[10px] uppercase tracking-[0.14em] text-zinc-400">
          Brand Colors &amp; Pill Backdrop
        </span>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px] text-zinc-400">
            <span>Highlight Active Word</span>
            <input
              type="color"
              aria-label="Highlight color picker"
              value={captionStyle.highlightColor}
              onChange={(e) => patch({ highlightColor: e.target.value })}
              className="h-5 w-7 cursor-pointer rounded border border-white/15 bg-transparent"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {SWATCH_COLORS.map((hex) => (
              <button
                key={`hi-${hex}`}
                type="button"
                aria-label={`Set highlight color ${hex}`}
                onClick={() => patch({ highlightColor: hex })}
                style={{ backgroundColor: hex }}
                className={`h-6 w-6 rounded-full border transition ${
                  captionStyle.highlightColor.toLowerCase() === hex.toLowerCase()
                    ? 'scale-110 border-white ring-2 ring-amber-400/70'
                    : 'border-white/20 opacity-80 hover:opacity-100'
                }`}
              />
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 text-[11px] text-zinc-400">
          <span>Base Text Color</span>
          <input
            type="color"
            aria-label="Base text color picker"
            value={captionStyle.primaryColor}
            onChange={(e) => patch({ primaryColor: e.target.value })}
            className="h-6 w-8 cursor-pointer rounded border border-white/15 bg-transparent"
          />
        </div>

        <SliderField
          label="Backdrop Pill Opacity"
          min={0}
          max={1}
          step={0.05}
          value={captionStyle.backgroundOpacity}
          formatValue={(v) => `${Math.round(v * 100)}%`}
          onChange={(v) => patch({ backgroundOpacity: v })}
        />
      </div>

      {/* Collapsible Advanced Controls ("easier to understand", still zero missing controls!) */}
      <details className="nexdra-faq rounded-xl border border-white/[0.08] bg-[#121216] p-3">
        <summary className="flex items-center justify-between text-xs font-semibold text-zinc-300">
          <span>Fine Spacing, Tilt &amp; Outline</span>
          <ChevronDown className="h-3.5 w-3.5 text-zinc-400" aria-hidden="true" />
        </summary>
        <div className="mt-3 space-y-2.5 border-t border-white/[0.06] pt-3">
          <SliderField
            label="Words Per Line"
            min={1}
            max={8}
            value={captionStyle.maxWordsPerLine}
            onChange={(v) => patch({ maxWordsPerLine: v })}
          />
          <SliderField
            label="Box Width"
            min={50}
            max={94}
            unit="%"
            value={captionStyle.maxWidthPercent}
            onChange={(v) => patch({ maxWidthPercent: v })}
          />
          <SliderField
            label="Outline Thickness"
            min={0}
            max={14}
            unit="px"
            value={captionStyle.outlineWidthPx}
            onChange={(v) => patch({ outlineWidthPx: v })}
          />
          <SliderField
            label="Active Word Pop"
            min={1}
            max={1.35}
            step={0.02}
            value={captionStyle.popScale}
            formatValue={(v) => `${v.toFixed(2)}x`}
            onChange={(v) => patch({ popScale: v })}
          />
          <SliderField
            label="Tilt Angle"
            min={-12}
            max={12}
            unit="°"
            value={captionStyle.rotationDeg}
            onChange={(v) => patch({ rotationDeg: v })}
          />
          <SliderField
            label="Line Spacing"
            min={1}
            max={1.7}
            step={0.05}
            value={captionStyle.lineHeightMultiplier}
            formatValue={(v) => `${v.toFixed(2)}`}
            onChange={(v) => patch({ lineHeightMultiplier: v })}
          />
          <SliderField
            label="Letter Spacing"
            min={-2}
            max={10}
            unit="px"
            value={captionStyle.letterSpacingPx}
            onChange={(v) => patch({ letterSpacingPx: v })}
          />
          <SliderField
            label="Pill Roundness"
            min={0}
            max={32}
            unit="px"
            value={captionStyle.borderRadiusPx}
            onChange={(v) => patch({ borderRadiusPx: v })}
          />
        </div>
      </details>
    </div>
  );
}
