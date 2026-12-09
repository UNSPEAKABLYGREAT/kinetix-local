import { useState } from 'react';
import {
  Check,
  Copy,
  Crop,
  RotateCcw,
  Scissors,
  Share2,
  Sparkles,
} from 'lucide-react';
import type {
  AspectRatioPreset,
  CropConfig,
  SilenceDetectionConfig,
  VideoSummary,
  ViralClipSuggestion,
} from '../types/studio';
import { shareTextSmart } from '../utils/androidBridge';
import { DEFAULT_CROP, DEFAULT_SILENCE_CONFIG } from '../data/presets';
import { SliderField } from './SliderField';

interface SummaryInspectorProps {
  hasCaptions: boolean;
  summary: VideoSummary | null;
  summaryError: string;
  viralClips: ViralClipSuggestion[];
  aiBusy: boolean;
  onSummarize: () => void;
  onFindViralClips: () => void;
  onApplyViralClip: (clip: ViralClipSuggestion) => void;
  onSeek: (timeSec: number) => void;
}

function parseClockToSec(clock: string): number {
  const parts = clock.split(':').map(Number);
  if (parts.length === 2 && Number.isFinite(parts[0]) && Number.isFinite(parts[1])) {
    return parts[0] * 60 + parts[1];
  }
  return 0;
}

export function SummaryInspector({
  hasCaptions,
  summary,
  summaryError,
  viralClips,
  aiBusy,
  onSummarize,
  onFindViralClips,
  onApplyViralClip,
  onSeek,
}: SummaryInspectorProps) {
  const [copied, setCopied] = useState(false);

  const summaryPlainText = summary
    ? `${summary.headline}\n\n${summary.tldr}\n\nKey Moments:\n${summary.keyPoints
        .map((p) => `- [${p.time}] ${p.point}`)
        .join('\n')}\n\nNext Steps:\n${summary.actionItems
        .map((a) => `* ${a}`)
        .join('\n')}\n\n${summary.socialCaption}`
    : '';

  const handleCopy = async () => {
    if (!summaryPlainText) return;
    await navigator.clipboard?.writeText(summaryPlainText).catch(() => undefined);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="space-y-4">
      {/* AI / Offline Summary Card */}
      <div className="rounded-xl border border-white/[0.08] bg-[#121216] p-3.5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <span className="font-mono-tech text-[10px] uppercase tracking-[0.14em] text-amber-400">
              Video Summary
            </span>
            <p className="text-[11px] text-zinc-400">Works 100% offline or with Gemini</p>
          </div>

          <button
            type="button"
            disabled={!hasCaptions || aiBusy}
            onClick={onSummarize}
            className="flex h-8 items-center gap-1.5 rounded-lg bg-amber-500 px-3 text-xs font-bold text-zinc-950 transition hover:bg-amber-400 disabled:opacity-40"
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{aiBusy ? 'Working...' : summary ? 'Refresh' : 'Summarize'}</span>
          </button>
        </div>

        {summaryError && (
          <p className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-2 text-xs text-rose-300">
            {summaryError}
          </p>
        )}

        {!summary ? (
          <p className="text-xs leading-relaxed text-zinc-400">
            {hasCaptions
              ? 'Tap Summarize to turn your captions into a headline, TL;DR, clickable timestamp moments, and social hashtags.'
              : 'Generate or import captions first so Kinetix Local can summarize your video.'}
          </p>
        ) : (
          <div className="space-y-3 border-t border-white/[0.07] pt-3">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono-tech rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] text-emerald-300">
                {summary.source === 'gemini-3.8-flash' ? 'Gemini AI' : 'Offline Instant Summary'}
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="flex h-7 items-center gap-1 rounded-md border border-white/[0.08] bg-[#070708] px-2 text-[10px] font-medium text-zinc-300 hover:text-white"
                >
                  {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                  <span>{copied ? 'Copied' : 'Copy'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => shareTextSmart(summary.headline, summaryPlainText)}
                  aria-label="Share summary"
                  className="flex h-7 w-7 items-center justify-center rounded-md border border-white/[0.08] bg-[#070708] text-zinc-300 hover:text-white"
                >
                  <Share2 className="h-3 w-3" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div>
              <h3 className="text-sm font-bold text-zinc-100">{summary.headline}</h3>
              <p className="mt-1 text-xs leading-relaxed text-zinc-300">{summary.tldr}</p>
            </div>

            {summary.keyPoints.length > 0 && (
              <div className="space-y-1.5">
                <span className="font-mono-tech text-[10px] uppercase text-zinc-400">
                  Key Moments (Click to Jump)
                </span>
                <div className="space-y-1">
                  {summary.keyPoints.map((kp, i) => (
                    <button
                      key={`${kp.time}-${i}`}
                      type="button"
                      onClick={() => onSeek(parseClockToSec(kp.time))}
                      className="flex w-full items-start gap-2 rounded-lg border border-white/[0.06] bg-[#070708] p-2 text-left text-xs hover:border-amber-500/40"
                    >
                      <span className="font-mono-tech shrink-0 rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] text-amber-400">
                        {kp.time}
                      </span>
                      <span className="text-zinc-200">{kp.point}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {summary.actionItems.length > 0 && (
              <div className="space-y-1">
                <span className="font-mono-tech text-[10px] uppercase text-zinc-400">
                  Next Steps
                </span>
                <ul className="space-y-1 text-xs text-zinc-300 list-disc pl-4">
                  {summary.actionItems.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </div>
            )}

            {summary.socialCaption && (
              <p className="rounded-lg border border-white/[0.06] bg-[#070708] p-2 text-[11px] text-zinc-400">
                {summary.socialCaption}
              </p>
            )}
          </div>
        )}
      </div>

      {/* Best Viral Hooks / Clip Suggestions */}
      <div className="rounded-xl border border-white/[0.08] bg-[#121216] p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <span className="font-mono-tech text-[10px] uppercase tracking-[0.14em] text-zinc-400">
              Best Moments Finder
            </span>
            <p className="text-[11px] text-zinc-500">Find strong Reel / Short hooks</p>
          </div>
          <button
            type="button"
            disabled={!hasCaptions || aiBusy}
            onClick={onFindViralClips}
            className="h-7 rounded-lg border border-white/[0.1] bg-[#070708] px-2.5 text-[11px] font-semibold text-zinc-200 hover:border-amber-500/40 hover:text-amber-300 disabled:opacity-40"
          >
            Find Clips
          </button>
        </div>

        {viralClips.length > 0 && (
          <div className="space-y-2 pt-1">
            {viralClips.map((clip) => (
              <div
                key={clip.id}
                className="rounded-lg border border-white/[0.07] bg-[#070708] p-2.5 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <strong className="text-xs text-zinc-100">{clip.title}</strong>
                  <span className="font-mono-tech rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] text-emerald-400">
                    {clip.score}/100
                  </span>
                </div>
                <p className="text-[11px] text-zinc-400">{clip.hook}</p>
                <button
                  type="button"
                  onClick={() => onApplyViralClip(clip)}
                  className="text-[11px] font-semibold text-amber-400 hover:underline"
                >
                  Jump to {clip.start.toFixed(1)}s – {clip.end.toFixed(1)}s
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

interface CropAndTrimInspectorProps {
  crop: CropConfig;
  silenceConfig: SilenceDetectionConfig;
  silencesSavedSec: number;
  onCropChange: (next: CropConfig) => void;
  onSilenceConfigChange: (next: SilenceDetectionConfig) => void;
  onRunSilenceDetection: () => void;
}

const ASPECTS: Array<{ id: AspectRatioPreset; label: string }> = [
  { id: '9:16', label: '9:16 Reel' },
  { id: '1:1', label: '1:1 Square' },
  { id: '4:5', label: '4:5 Feed' },
  { id: '16:9', label: '16:9 Wide' },
];

export function CropAndTrimInspector({
  crop,
  silenceConfig,
  silencesSavedSec,
  onCropChange,
  onSilenceConfigChange,
  onRunSilenceDetection,
}: CropAndTrimInspectorProps) {
  return (
    <div className="space-y-4">
      {/* Frame & Reframe Crop */}
      <div className="rounded-xl border border-white/[0.08] bg-[#121216] p-3.5 space-y-3">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 font-mono-tech text-[10px] uppercase tracking-[0.14em] text-amber-400">
            <Crop className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Frame &amp; Reframe</span>
          </span>
          <button
            type="button"
            onClick={() => onCropChange({ ...DEFAULT_CROP, aspectRatio: crop.aspectRatio })}
            className="flex items-center gap-1 text-[10px] text-zinc-400 hover:text-amber-300"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            <span>Reset Crop</span>
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          {ASPECTS.map((ratio) => (
            <button
              key={ratio.id}
              type="button"
              onClick={() => onCropChange({ ...crop, aspectRatio: ratio.id })}
              className={`h-8 rounded-lg border text-xs font-semibold transition ${
                crop.aspectRatio === ratio.id
                  ? 'border-amber-500/60 bg-amber-500/15 text-amber-300'
                  : 'border-white/[0.07] bg-[#070708] text-zinc-400 hover:border-white/20 hover:text-zinc-200'
              }`}
            >
              {ratio.label}
            </button>
          ))}
        </div>

        <SliderField
          label="Video Zoom"
          min={1}
          max={2.5}
          step={0.05}
          value={crop.zoom}
          formatValue={(v) => `${v.toFixed(2)}x`}
          onChange={(v) => onCropChange({ ...crop, zoom: v })}
        />
        <SliderField
          label="Pan Left / Right"
          min={-1}
          max={1}
          step={0.05}
          value={crop.panX}
          formatValue={(v) => `${Math.round(v * 100)}%`}
          onChange={(v) => onCropChange({ ...crop, panX: v })}
        />
        <SliderField
          label="Pan Up / Down"
          min={-1}
          max={1}
          step={0.05}
          value={crop.panY}
          formatValue={(v) => `${Math.round(v * 100)}%`}
          onChange={(v) => onCropChange({ ...crop, panY: v })}
        />
      </div>

      {/* Automatic Pause / Silence Removal */}
      <div className="rounded-xl border border-white/[0.08] bg-[#121216] p-3.5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <span className="flex items-center gap-1.5 font-mono-tech text-[10px] uppercase tracking-[0.14em] text-emerald-400">
              <Scissors className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Pause Removal</span>
            </span>
            <p className="text-[11px] text-zinc-500">
              {silencesSavedSec > 0
                ? `${silencesSavedSec.toFixed(1)}s dead air trimmed`
                : 'Tighten pacing automatically'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onSilenceConfigChange({ ...DEFAULT_SILENCE_CONFIG })}
            className="text-[10px] text-zinc-400 hover:text-white"
          >
            Default
          </button>
        </div>

        <SliderField
          label="Quiet Threshold"
          min={-48}
          max={-20}
          step={1}
          unit=" dB"
          value={silenceConfig.thresholdDb}
          onChange={(v) => onSilenceConfigChange({ ...silenceConfig, thresholdDb: v })}
        />
        <SliderField
          label="Minimum Pause Length"
          min={200}
          max={1500}
          step={50}
          unit=" ms"
          value={silenceConfig.minSilenceMs}
          onChange={(v) => onSilenceConfigChange({ ...silenceConfig, minSilenceMs: v })}
        />
        <SliderField
          label="Keep Breath Margin"
          min={0}
          max={350}
          step={20}
          unit=" ms"
          value={silenceConfig.paddingMs}
          onChange={(v) => onSilenceConfigChange({ ...silenceConfig, paddingMs: v })}
        />

        <button
          type="button"
          onClick={onRunSilenceDetection}
          className="h-8 w-full rounded-lg border border-emerald-500/35 bg-emerald-500/12 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/20"
        >
          Re-Scan &amp; Apply Pause Cuts
        </button>
      </div>
    </div>
  );
}
