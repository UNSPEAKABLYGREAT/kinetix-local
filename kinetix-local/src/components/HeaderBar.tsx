import {
  ChevronLeft,
  Download,
  FolderOpen,
  Settings,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { LOCAL_MODEL_OPTIONS } from '../data/presets';
import type { AspectRatioPreset, ByokSettings } from '../types/studio';

interface HeaderBarProps {
  hasVideo: boolean;
  savedCount: number;
  settings: ByokSettings;
  aspectRatio: AspectRatioPreset;
  onModelChange: (modelId: ByokSettings['localModelId']) => void;
  onCycleAspect: () => void;
  onOpenSettings: () => void;
  onExport: () => void;
  onOpenHome: () => void;
}

export function HeaderBar({
  hasVideo,
  savedCount,
  settings,
  aspectRatio,
  onModelChange,
  onCycleAspect,
  onOpenSettings,
  onExport,
  onOpenHome,
}: HeaderBarProps) {
  const isCloudMode =
    (settings.preferredEngine === 'byok-gemini' && Boolean(settings.geminiApiKey)) ||
    (settings.preferredEngine === 'byok-groq' && Boolean(settings.groqApiKey)) ||
    (settings.preferredEngine === 'byok-openai' && Boolean(settings.openaiApiKey));

  return (
    <>
      {/* Desktop Top Minimalist Header (56px, >= 1024px) */}
      <header className="hidden lg:flex h-14 shrink-0 items-center justify-between border-b border-white/[0.08] bg-[#070708]/95 px-5 backdrop-blur-xl">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onOpenHome}
            className="group flex items-center gap-2.5 rounded-lg text-left focus-visible:outline-amber-500"
            title="Return to Home & Saved Videos"
          >
            {hasVideo && (
              <span className="flex h-7 w-7 items-center justify-center rounded-md border border-white/[0.08] bg-[#121216] text-zinc-400 transition group-hover:border-white/20 group-hover:text-zinc-100">
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
            )}
            <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-amber-500/40 bg-amber-500/15 text-amber-400 shadow-[0_0_20px_rgba(245,158,11,0.2)] transition group-hover:scale-105">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <span className="text-[13px] font-semibold tracking-[-0.02em] text-zinc-100">
              Kinetix <span className="text-amber-400">Local</span>
            </span>
          </button>

          {hasVideo && (
            <button
              type="button"
              onClick={onOpenHome}
              className="flex h-7 items-center gap-1.5 rounded-md border border-white/[0.08] bg-[#121216] px-2.5 text-[11px] font-medium text-zinc-300 transition hover:border-white/20 hover:text-zinc-100"
            >
              <FolderOpen className="h-3 w-3 text-amber-400" aria-hidden="true" />
              <span>Saved ({savedCount})</span>
            </button>
          )}
        </div>

        {/* Center: Air-Gapped Badge + Model Selector */}
        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-medium text-emerald-400">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#10B981]" />
            <span>
              {isCloudMode ? 'Custom AI Key Ready • Video Stays Local' : 'Air-Gapped • Local Engine Ready'}
            </span>
          </div>

          <label className="sr-only" htmlFor="desktop-model-select">
            Local speech model
          </label>
          <select
            id="desktop-model-select"
            value={settings.localModelId}
            onChange={(e) => onModelChange(e.target.value as ByokSettings['localModelId'])}
            className="font-mono-tech h-8 rounded-lg border border-white/[0.09] bg-[#121216] px-2.5 text-[11px] font-medium text-zinc-200 transition hover:border-white/20 focus:border-amber-500 focus:outline-none"
          >
            {LOCAL_MODEL_OPTIONS.map((m) => (
              <option key={m.id} value={m.id} className="bg-[#121216] text-zinc-100">
                {m.label}
              </option>
            ))}
          </select>
        </div>

        {/* Right: Settings + Primary Export CTA */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenSettings}
            className="flex h-8 items-center gap-1.5 rounded-lg border border-white/[0.09] bg-[#121216] px-3 text-xs font-medium text-zinc-200 transition hover:border-white/20 hover:bg-white/[0.05]"
          >
            <Settings className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
            <span>Settings</span>
          </button>

          <button
            type="button"
            disabled={!hasVideo}
            onClick={onExport}
            title="Export MP4 (Ctrl/Cmd + E)"
            className="flex h-8 items-center gap-1.5 rounded-lg bg-amber-500 px-3.5 text-xs font-bold text-zinc-950 shadow-[0_0_24px_rgba(245,158,11,0.3)] transition hover:bg-amber-400 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Export MP4</span>
          </button>
        </div>
      </header>

      {/* Mobile Compact Bar (48px, < 1024px) */}
      <header className="flex lg:hidden h-12 shrink-0 items-center justify-between border-b border-white/[0.08] bg-[#070708]/95 px-2.5 backdrop-blur-xl">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenHome}
            aria-label="Back to Home and Saved Videos"
            className="flex h-8 items-center gap-1.5 rounded-lg px-1.5 text-left"
          >
            {hasVideo && <ChevronLeft className="h-3.5 w-3.5 text-zinc-400" aria-hidden="true" />}
            <span className="flex h-6 w-6 items-center justify-center rounded-md border border-amber-500/40 bg-amber-500/15 text-amber-400">
              <Sparkles className="h-3 w-3" aria-hidden="true" />
            </span>
            <span className="text-xs font-semibold tracking-[-0.02em] text-zinc-100">Kinetix</span>
          </button>

          <span
            className="inline-flex h-6 items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 text-[10px] font-medium text-emerald-400"
            title="100% Offline • On-device"
          >
            <ShieldCheck className="h-3 w-3" aria-hidden="true" />
            <span>Local</span>
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {hasVideo && (
            <button
              type="button"
              onClick={onCycleAspect}
              className="font-mono-tech flex h-7 items-center rounded-md border border-white/[0.1] bg-[#121216] px-2 text-[11px] font-semibold text-zinc-200 active:scale-95"
              title="Switch video frame ratio"
            >
              {aspectRatio}
            </button>
          )}

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Open AI and Engine Settings"
            className="flex h-7 w-7 items-center justify-center rounded-md border border-white/[0.1] bg-[#121216] text-zinc-300"
          >
            <Settings className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
          </button>

          <button
            type="button"
            disabled={!hasVideo}
            onClick={onExport}
            className="flex h-7 items-center gap-1 rounded-md bg-amber-500 px-2.5 text-[11px] font-bold text-zinc-950 shadow-[0_0_16px_rgba(245,158,11,0.28)] active:scale-95 disabled:opacity-40"
          >
            <Download className="h-3 w-3" aria-hidden="true" />
            <span>Export</span>
          </button>
        </div>
      </header>
    </>
  );
}
