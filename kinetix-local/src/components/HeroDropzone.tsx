import { useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  ChevronDown,
  Clock,
  Cpu,
  Film,
  FolderOpen,
  Languages,
  Play,
  Scissors,
  Settings,
  ShieldCheck,
  Sparkles,
  Trash2,
  Type,
  UploadCloud,
} from 'lucide-react';
import { KINETIX_FAQ } from '../data/presets';
import type { SavedProjectSnapshot } from '../types/studio';

interface HeroDropzoneProps {
  savedProjects: SavedProjectSnapshot[];
  onSelectFile: (file: File) => void;
  onLoadRealSample: () => void;
  onLoadQuickDemo: () => void;
  onOpenSavedProject: (project: SavedProjectSnapshot) => void;
  onDeleteSavedProject: (id: string) => void;
  onOpenSettings: () => void;
  onOpenAdvert: () => void;
  onOpenDownload: () => void;
}

function formatDurationBadge(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

function formatSavedDate(ts: number): string {
  try {
    return new Date(ts).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return 'Recent';
  }
}

export function HeroDropzone({
  savedProjects,
  onSelectFile,
  onLoadRealSample,
  onLoadQuickDemo,
  onOpenSavedProject,
  onDeleteSavedProject,
  onOpenSettings,
  onOpenAdvert,
  onOpenDownload,
}: HeroDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  return (
    <div className="kinetix-scroller relative flex-1 overflow-y-auto bg-[#070708]">
      {/* Architectural Nexdra hairline grid */}
      <div className="nexdra-grid-bg pointer-events-none fixed inset-0 opacity-70" aria-hidden="true" />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_50%_18%,rgba(245,158,11,0.09),transparent_52%),radial-gradient(ellipse_at_80%_72%,rgba(16,185,129,0.04),transparent_44%)]"
      />

      <input
        ref={inputRef}
        type="file"
        accept="video/*,audio/*"
        className="sr-only"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onSelectFile(f);
          e.target.value = '';
        }}
      />

      <div className="relative mx-auto max-w-6xl border-x border-white/[0.07]">
        {/* Architectural Home Sub-Bar (Desktop & Mobile Quick Nav) */}
        <nav
          aria-label="Home navigation"
          className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.07] bg-[#070708]/90 px-4 py-3 sm:px-8"
        >
          <div className="flex items-center gap-2.5">
            <span className="flex h-7 w-7 items-center justify-center rounded-md border border-amber-500/40 bg-amber-500/15 text-amber-400">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <span className="text-sm font-bold tracking-tight text-zinc-100">
              KINETIX <span className="text-amber-400">LOCAL</span>
            </span>
          </div>

          <div className="hidden md:flex items-center gap-6 font-mono-tech text-[11px] uppercase tracking-widest text-zinc-500">
            <a href="#pipeline-hero" className="transition hover:text-zinc-200">
              Pipeline
            </a>
            <a href="#saved-videos" className="transition hover:text-zinc-200">
              Saved ({savedProjects.length})
            </a>
            <a href="#capabilities" className="transition hover:text-zinc-200">
              Capabilities
            </a>
            <a href="#faq" className="transition hover:text-zinc-200">
              FAQ
            </a>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenDownload}
              className="flex h-8 items-center gap-1.5 rounded-md border border-emerald-500/35 bg-emerald-500/10 px-2.5 text-[11px] font-semibold text-emerald-300 transition hover:bg-emerald-500/20"
            >
              <span>Get App ($5)</span>
            </button>
            <button
              type="button"
              onClick={onOpenAdvert}
              className="flex h-8 items-center gap-1.5 rounded-md border border-amber-500/30 bg-amber-500/10 px-2.5 text-[11px] font-semibold text-amber-300 transition hover:bg-amber-500/20"
            >
              <Play className="h-3 w-3" aria-hidden="true" />
              <span className="hidden sm:inline">Launch Promo</span>
            </button>
            <button
              type="button"
              onClick={onOpenSettings}
              className="flex h-8 items-center gap-1.5 rounded-md border border-white/[0.1] bg-[#121216] px-2.5 text-[11px] font-medium text-zinc-300 transition hover:border-white/25 hover:text-white"
            >
              <Settings className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
              <span className="hidden sm:inline">AI Settings</span>
            </button>
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="flex h-8 items-center gap-1.5 rounded-md bg-zinc-100 px-3 text-[11px] font-bold uppercase tracking-wider text-zinc-950 transition hover:bg-amber-400"
            >
              <span>Open Video</span>
            </button>
          </div>
        </nav>

        {/* SECTION 01: NEXDRA HERO + PIPELINE NODE CANVAS */}
        <section
          id="pipeline-hero"
          className="relative grid gap-8 border-b border-white/[0.07] px-4 py-8 sm:px-8 sm:py-12 lg:grid-cols-12 lg:items-center"
        >
          <div className="lg:col-span-6 space-y-5">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-medium text-emerald-400">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Zero-Upload Guarantee • 100% On-Device Studio</span>
            </div>

            <div className="space-y-3">
              <p className="font-mono-tech text-[11px] uppercase tracking-[0.18em] text-amber-400/90">
                01 // OFFLINE KINETIC VIDEO STUDIO
              </p>
              <h1 className="text-3xl sm:text-5xl font-bold uppercase tracking-[-0.04em] leading-[1.02] text-zinc-50">
                Studio Captions That Never Leave <span className="text-amber-400">Your Device</span>
              </h1>
              <p className="max-w-xl text-sm leading-relaxed text-zinc-400">
                Drop any video to auto-transcribe in 99 languages (Tamil, Hindi, English &amp; more),
                trim dead silences, animate kinetic captions, generate summaries, and render crisp
                MP4 clips offline.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="flex min-h-10 items-center justify-center gap-2 rounded-lg bg-zinc-100 px-4 py-2 text-xs font-bold uppercase tracking-wide text-zinc-950 transition hover:bg-amber-400 active:scale-[0.98]"
              >
                <Film className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Open Local Video</span>
              </button>

              <button
                type="button"
                onClick={onLoadRealSample}
                className="flex min-h-10 items-center justify-center gap-2 rounded-lg border border-amber-500/40 bg-amber-500/12 px-4 py-2 text-xs font-semibold text-amber-300 transition hover:bg-amber-500/20 active:scale-[0.98]"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>82s Real Speech Sample</span>
              </button>

              <button
                type="button"
                onClick={onLoadQuickDemo}
                className="flex min-h-10 items-center justify-center gap-2 rounded-lg border border-white/[0.1] bg-[#121216] px-3.5 py-2 text-xs font-medium text-zinc-300 transition hover:border-white/25 hover:text-white active:scale-[0.98]"
              >
                <Play className="h-3.5 w-3.5 text-zinc-400" aria-hidden="true" />
                <span>5s Hinglish Demo Clip</span>
              </button>
            </div>
          </div>

          {/* Right Column: Nexdra Workflow Node Diagram + Magnetic Dropzone */}
          <div className="lg:col-span-6 space-y-4">
            {/* Architectural 3-Node Pipeline Visualization */}
            <div className="grid grid-cols-3 gap-2 rounded-xl border border-white/[0.08] bg-[#0B0B0E]/90 p-3">
              <div className="rounded-lg border border-white/[0.07] bg-[#121216] p-2.5">
                <p className="font-mono-tech text-[9px] uppercase text-zinc-500">01 // INPUT</p>
                <p className="mt-1 text-xs font-semibold text-zinc-100">MP4 / MOV</p>
                <p className="text-[10px] text-zinc-500">Local file decode</p>
              </div>
              <div className="relative rounded-lg border border-amber-500/45 bg-amber-500/[0.08] p-2.5 shadow-[0_0_24px_rgba(245,158,11,0.14)]">
                <span className="font-mono-tech text-[9px] uppercase text-amber-400">
                  02 // WHISPER
                </span>
                <p className="mt-1 text-xs font-semibold text-amber-100">99 Languages</p>
                <p className="text-[10px] text-amber-200/70">Offline Neural Sync</p>
              </div>
              <div className="rounded-lg border border-white/[0.07] bg-[#121216] p-2.5">
                <p className="font-mono-tech text-[9px] uppercase text-emerald-400">03 // RENDER</p>
                <p className="mt-1 text-xs font-semibold text-zinc-100">60fps MP4</p>
                <p className="text-[10px] text-zinc-500">Zero watermark</p>
              </div>
            </div>

            {/* Radial Particle Ring Dropzone */}
            <motion.div
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                const f = e.dataTransfer.files?.[0];
                if (f) onSelectFile(f);
              }}
              onClick={() => inputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  inputRef.current?.click();
                }
              }}
              className={`group relative cursor-pointer overflow-hidden rounded-2xl border p-6 sm:p-8 text-center transition-all ${
                dragging
                  ? 'scale-[1.01] border-amber-400 bg-[#16130D] shadow-[0_0_48px_rgba(245,158,11,0.25)]'
                  : 'border-white/[0.09] bg-[#0D0D10] hover:border-amber-500/40'
              }`}
              aria-label="Drop video file here or click to browse"
            >
              <div
                aria-hidden="true"
                className="nexdra-dot-ring pointer-events-none absolute inset-0 opacity-75 transition-opacity group-hover:opacity-100"
              />
              <div className="relative z-10 flex flex-col items-center">
                <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl border border-amber-500/35 bg-[#121216]/95 text-amber-400 shadow-[0_0_26px_rgba(245,158,11,0.22)]">
                  <UploadCloud className="h-5 w-5" aria-hidden="true" />
                </div>
                <h2 className="text-base sm:text-lg font-bold uppercase tracking-tight text-zinc-100">
                  Your Next Clip Is One Drop Away
                </h2>
                <p className="mt-1 text-xs text-zinc-400">
                  Drag &amp; drop MP4, MOV, WebM, or M4A anywhere here — instant offline load
                </p>
                <span className="font-mono-tech mt-3 inline-flex items-center gap-1.5 rounded-full border border-white/[0.1] bg-[#121216]/90 px-3 py-1 text-[10px] text-zinc-300">
                  BROWSE DEVICE FILES <ArrowRight className="h-3 w-3 text-amber-400" />
                </span>
              </div>
            </motion.div>
          </div>
        </section>

        {/* SECTION 02: SAVED VIDEOS / RECENT LOCAL PROJECTS */}
        <section id="saved-videos" className="border-b border-white/[0.07] px-4 py-8 sm:px-8">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="font-mono-tech text-[11px] uppercase tracking-[0.18em] text-amber-400/90">
                02 // SAVED VIDEOS &amp; RECENT EDITS
              </p>
              <h2 className="mt-1 text-xl sm:text-2xl font-bold uppercase tracking-tight text-zinc-100">
                Pick Up Where You Left Off
              </h2>
            </div>
            <p className="text-xs text-zinc-500">
              Stored privately in your local IndexedDB — survives page reloads offline.
            </p>
          </div>

          {savedProjects.length === 0 ? (
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 rounded-xl border border-dashed border-white/[0.1] bg-[#0B0B0E] p-5">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/[0.08] bg-[#121216] text-zinc-400">
                  <FolderOpen className="h-4 w-4" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-zinc-200">No saved videos yet</p>
                  <p className="text-xs text-zinc-500">
                    Load any video or sample clip above — your video, captions, summary, and styles
                    auto-save here.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onLoadRealSample}
                className="shrink-0 rounded-lg border border-white/[0.1] bg-[#121216] px-3.5 py-2 text-xs font-semibold text-zinc-200 transition hover:border-amber-500/40 hover:text-amber-300"
              >
                Try 82s Sample &amp; Save
              </button>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {savedProjects.map((project) => (
                <article
                  key={project.id}
                  className="group flex flex-col justify-between rounded-xl border border-white/[0.08] bg-[#101014] p-4 transition hover:border-amber-500/35"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="truncate text-sm font-semibold text-zinc-100">
                          {project.fileName}
                        </h3>
                        <p className="font-mono-tech mt-0.5 text-[11px] text-zinc-500">
                          {formatDurationBadge(project.duration)} •{' '}
                          {project.captions.length} captions • {formatSavedDate(project.updatedAt)}
                        </p>
                      </div>
                      <span
                        className={`font-mono-tech shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                          project.videoBlob || project.hasEmbeddedVideo
                            ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400'
                            : 'border-zinc-700 bg-zinc-800/70 text-zinc-400'
                        }`}
                      >
                        {project.videoBlob || project.hasEmbeddedVideo ? 'Video Ready' : 'Edits Only'}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 font-mono-tech text-[10px] text-zinc-400">
                      <span className="rounded border border-white/[0.07] bg-[#070708] px-1.5 py-0.5">
                        {project.crop.aspectRatio}
                      </span>
                      <span className="rounded border border-white/[0.07] bg-[#070708] px-1.5 py-0.5 uppercase">
                        {project.language || 'en'}
                      </span>
                      {project.summary && (
                        <span className="rounded border border-amber-500/25 bg-amber-500/10 px-1.5 py-0.5 text-amber-300">
                          Summary Ready
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 flex items-center gap-2 pt-3 border-t border-white/[0.06]">
                    <button
                      type="button"
                      onClick={() => onOpenSavedProject(project)}
                      className="flex flex-1 h-8 items-center justify-center gap-1.5 rounded-lg bg-amber-500/15 border border-amber-500/35 text-xs font-semibold text-amber-300 transition hover:bg-amber-500 hover:text-zinc-950"
                    >
                      <Play className="h-3 w-3" aria-hidden="true" />
                      <span>Open Project</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteSavedProject(project.id)}
                      aria-label={`Delete saved video ${project.fileName}`}
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.08] bg-[#070708] text-zinc-500 transition hover:border-rose-500/40 hover:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* SECTION 03: BENTO STUDIO CAPABILITIES */}
        <section id="capabilities" className="border-b border-white/[0.07] px-4 py-8 sm:px-8">
          <div className="mb-5">
            <p className="font-mono-tech text-[11px] uppercase tracking-[0.18em] text-amber-400/90">
              03 // PLATFORM CAPABILITIES
            </p>
            <h2 className="mt-1 text-xl sm:text-2xl font-bold uppercase tracking-tight text-zinc-100">
              Built For Creators &amp; Editors
            </h2>
          </div>

          <div className="grid gap-3 md:grid-cols-3">
            <div className="rounded-xl border border-white/[0.08] bg-[#101014] p-5">
              <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-lg border border-amber-500/30 bg-amber-500/10 text-amber-400">
                <Languages className="h-4 w-4" aria-hidden="true" />
              </div>
              <h3 className="text-sm font-bold uppercase tracking-tight text-zinc-100">
                99-Language Offline Speech
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
                Bundled multilingual Whisper Base transcribes Tamil, Hindi, English, Arabic, Spanish,
                Japanese &amp; more offline, plus Hinglish Devanagari switching and SRT/VTT import &amp; export.
              </p>
            </div>

            <div className="rounded-xl border border-white/[0.08] bg-[#101014] p-5">
              <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-lg border border-amber-500/30 bg-amber-500/10 text-amber-400">
                <Type className="h-4 w-4" aria-hidden="true" />
              </div>
              <h3 className="text-sm font-bold uppercase tracking-tight text-zinc-100">
                Precision Style &amp; Placement
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
                One-click Hormozi Pop, Editorial, Apple Minimal &amp; Neon presets, custom .ttf brand
                font uploads, 9-point placement snap, X/Y fine drag, tilt, outline &amp; 9:16/1:1/4:5/16:9 reframe.
              </p>
            </div>

            <div className="rounded-xl border border-white/[0.08] bg-[#101014] p-5">
              <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
                <Scissors className="h-4 w-4" aria-hidden="true" />
              </div>
              <h3 className="text-sm font-bold uppercase tracking-tight text-zinc-100">
                Silence Cut, Summary &amp; MP4
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
                Auto-remove awkward pauses on the waveform timeline, summarize key moments with clickable
                timestamps, and encode crisp 1080p MP4 clips locally at zero cost.
              </p>
            </div>
          </div>
        </section>

        {/* SECTION 04: FAQ & LOCAL SYSTEM FOOTER */}
        <section id="faq" className="grid gap-8 px-4 py-8 sm:px-8 lg:grid-cols-12">
          <div className="lg:col-span-4 space-y-3">
            <p className="font-mono-tech text-[11px] uppercase tracking-[0.18em] text-amber-400/90">
              04 // QUESTIONS
            </p>
            <h2 className="text-xl sm:text-2xl font-bold uppercase tracking-tight text-zinc-100">
              Ready In Seconds
            </h2>
            <p className="text-xs leading-relaxed text-zinc-400">
              Every feature is unlocked out of the box with zero subscriptions, zero sign-ups, and
              offline APK support for Android.
            </p>
            <div className="inline-flex items-center gap-2 rounded-lg border border-white/[0.08] bg-[#101014] px-3 py-2 text-[11px] text-zinc-300">
              <Cpu className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
              <span>WebGPU + WebCodecs + IndexedDB Ready</span>
            </div>
          </div>

          <div className="lg:col-span-8 space-y-2.5">
            {KINETIX_FAQ.map((item) => (
              <details
                key={item.q}
                className="nexdra-faq group rounded-xl border border-white/[0.08] bg-[#101014] transition open:border-amber-500/35"
              >
                <summary className="flex items-center justify-between gap-4 px-4 py-3.5 text-sm font-semibold text-zinc-100">
                  <span>{item.q}</span>
                  <ChevronDown
                    className="h-4 w-4 shrink-0 text-zinc-400 transition-transform duration-200 group-open:rotate-180 group-open:text-amber-400"
                    aria-hidden="true"
                  />
                </summary>
                <p className="border-t border-white/[0.06] px-4 py-3 text-xs leading-relaxed text-zinc-400">
                  {item.a}
                </p>
              </details>
            ))}
          </div>
        </section>

        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.07] px-4 py-5 sm:px-8 font-mono-tech text-[11px] text-zinc-500">
          <span className="flex items-center gap-2">
            <Clock className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
            <span>KINETIX LOCAL STUDIO • ZERO CLOUD UPLOADS</span>
          </span>
          <span>100% UNLOCKED LAUNCH EDITION</span>
        </footer>
      </div>
    </div>
  );
}
