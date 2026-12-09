import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  Download,
  Film,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  type AdvertAudioMixMode,
  renderAdvertMasterAudio,
} from '../utils/advertAudio';
import { exportAdvertVideo } from '../utils/advertExporter';
import {
  ADVERT_DURATION_SEC,
  ADVERT_SCENES,
  type AdvertAspect,
  getAdvertDimensions,
  renderAdvertFrame,
} from '../utils/advertRenderer';
import { downloadBlobSmart } from '../utils/androidBridge';

interface AdvertStudioProps {
  onBackHome: () => void;
}

const SCENE_SCRIPTS = [
  'Stop uploading your raw video to the cloud.',
  'Meet Kinetix Local, pure privacy.',
  'Sync ninety-nine languages offline.',
  'Trim dead silence, and style every word.',
  'Instant summaries and crisp MP4s.',
  'Your next clip is one drop away.',
];

export function AdvertStudio({ onBackHome }: AdvertStudioProps) {
  const [aspect, setAspect] = useState<AdvertAspect>('9:16');
  const [quality, setQuality] = useState<'fast-720p' | 'ultra-1080p'>('fast-720p');
  const [audioMode, setAudioMode] = useState<AdvertAudioMixMode | 'silent'>('full');
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [audioReady, setAudioReady] = useState<boolean>(false);

  const [currentTime, setCurrentTime] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [rendering, setRendering] = useState<boolean>(false);
  const [progress, setProgress] = useState<number>(0);
  const [statusMsg, setStatusMsg] = useState<string>('');
  const [renderedUrl, setRenderedUrl] = useState<string | null>(null);
  const [renderedBlob, setRenderedBlob] = useState<Blob | null>(null);
  const [renderedExt, setRenderedExt] = useState<'mp4' | 'webm'>('mp4');

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  const liveAudioCtxRef = useRef<AudioContext | null>(null);
  const masterBufferRef = useRef<AudioBuffer | null>(null);
  const activeSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const playTimeRef = useRef<number>(0);

  const dims = getAdvertDimensions(aspect, quality);
  const previewW = aspect === '9:16' ? 540 : 960;
  const previewH = aspect === '9:16' ? 960 : 540;

  const stopLiveAudio = useCallback(() => {
    if (activeSourceRef.current) {
      try {
        activeSourceRef.current.stop();
        activeSourceRef.current.disconnect();
      } catch {
        // ignore stop error
      }
      activeSourceRef.current = null;
    }
  }, []);

  const startLiveAudioFrom = useCallback(
    async (offsetSec: number) => {
      stopLiveAudio();
      if (isMuted || audioMode === 'silent' || !masterBufferRef.current) return;

      if (!liveAudioCtxRef.current || liveAudioCtxRef.current.state === 'closed') {
        liveAudioCtxRef.current = new AudioContext();
      }
      const ctx = liveAudioCtxRef.current;
      if (ctx.state === 'suspended') {
        try {
          await ctx.resume();
        } catch {
          return;
        }
      }

      const safeOffset = Math.max(0, Math.min(ADVERT_DURATION_SEC - 0.05, offsetSec));
      const src = ctx.createBufferSource();
      src.buffer = masterBufferRef.current;
      src.loop = true;
      src.connect(ctx.destination);
      src.start(0, safeOffset);
      activeSourceRef.current = src;
    },
    [audioMode, isMuted, stopLiveAudio]
  );

  // Build stereo master mix (narrator + synth + SFX) whenever audioMode changes
  useEffect(() => {
    let cancelled = false;
    setAudioReady(false);
    stopLiveAudio();

    if (audioMode === 'silent') {
      masterBufferRef.current = null;
      setAudioReady(true);
      return;
    }

    void renderAdvertMasterAudio(audioMode).then((buf) => {
      if (cancelled) return;
      masterBufferRef.current = buf;
      setAudioReady(true);
      if (isPlaying && !isMuted) {
        void startLiveAudioFrom(playTimeRef.current);
      }
    });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [audioMode]);

  // Keep live audio synchronized with play/pause/mute state
  useEffect(() => {
    if (isPlaying && !isMuted && audioReady && audioMode !== 'silent') {
      void startLiveAudioFrom(playTimeRef.current);
    } else {
      stopLiveAudio();
    }
    return () => stopLiveAudio();
  }, [isPlaying, isMuted, audioReady, audioMode, startLiveAudioFrom, stopLiveAudio]);

  // Dispose audio context on unmount
  useEffect(() => {
    return () => {
      stopLiveAudio();
      if (liveAudioCtxRef.current && liveAudioCtxRef.current.state !== 'closed') {
        void liveAudioCtxRef.current.close().catch(() => undefined);
      }
      if (renderedUrl) URL.revokeObjectURL(renderedUrl);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 60fps visual canvas playback loop
  useEffect(() => {
    let rafId = 0;
    let lastPerf = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastPerf) / 1000);
      lastPerf = now;

      setCurrentTime((prev) => {
        const next = isPlaying ? (prev + dt) % ADVERT_DURATION_SEC : prev;
        playTimeRef.current = next;
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext('2d');
        if (ctx) {
          renderAdvertFrame(ctx, previewW, previewH, next);
        }
        return next;
      });

      if (isPlaying) {
        rafId = requestAnimationFrame(tick);
      }
    };

    if (isPlaying) {
      rafId = requestAnimationFrame(tick);
    } else {
      playTimeRef.current = currentTime;
      const ctx = canvasRef.current?.getContext('2d');
      if (ctx) renderAdvertFrame(ctx, previewW, previewH, currentTime);
    }

    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, previewW, previewH, currentTime]);

  const jumpToTime = (sec: number, autoPlay = false) => {
    playTimeRef.current = sec;
    setCurrentTime(sec);
    setIsPlaying(autoPlay);
    if (autoPlay && !isMuted && audioMode !== 'silent') {
      void startLiveAudioFrom(sec);
    } else {
      stopLiveAudio();
    }
  };

  const handleTogglePlay = () => {
    const next = !isPlaying;
    setIsPlaying(next);
    if (next && !isMuted && audioMode !== 'silent') {
      void startLiveAudioFrom(playTimeRef.current);
    } else {
      stopLiveAudio();
    }
  };

  const handleRenderMp4 = async (targetAspect: AdvertAspect) => {
    setAspect(targetAspect);
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;

    setIsPlaying(false);
    stopLiveAudio();
    setRendering(true);
    setProgress(0.02);
    setStatusMsg('Mixing narrator & soundtrack...');
    if (renderedUrl) {
      URL.revokeObjectURL(renderedUrl);
      setRenderedUrl(null);
    }

    try {
      const res = await exportAdvertVideo({
        aspect: targetAspect,
        quality,
        audioMode,
        onProgress: (p, msg) => {
          setProgress(p);
          setStatusMsg(msg);
        },
        signal: ctrl.signal,
      });
      const url = URL.createObjectURL(res.blob);
      setRenderedBlob(res.blob);
      setRenderedExt(res.extension);
      setRenderedUrl(url);
      setRendering(false);
      await downloadBlobSmart(
        res.blob,
        `KinetixLocal-Advert-${targetAspect.replace(':', 'x')}.${res.extension}`,
        res.mimeType
      );
    } catch (err) {
      setRendering(false);
      if ((err as Error).name !== 'AbortError') {
        setStatusMsg(err instanceof Error ? err.message : 'Export failed');
      }
    }
  };

  const activeSceneIdx = Math.max(
    0,
    ADVERT_SCENES.findIndex((s) => currentTime >= s.start && currentTime < s.end)
  );
  const activeScene = ADVERT_SCENES[activeSceneIdx] ?? ADVERT_SCENES[0];

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-[#070708] text-zinc-100">
      {/* Top Bar */}
      <header className="flex h-12 sm:h-14 shrink-0 items-center justify-between gap-2 border-b border-white/[0.08] bg-[#070708]/95 px-3 sm:px-6">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => {
              stopLiveAudio();
              onBackHome();
            }}
            className="flex h-8 shrink-0 items-center gap-1 rounded-lg border border-white/[0.1] bg-[#121216] px-2.5 text-xs font-medium text-zinc-300 hover:border-white/25 hover:text-white"
          >
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Studio Home</span>
            <span className="sm:hidden">Back</span>
          </button>
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="flex h-6 w-6 sm:h-7 sm:w-7 shrink-0 items-center justify-center rounded-lg border border-amber-500/40 bg-amber-500/15 text-amber-400">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <span className="truncate text-xs sm:text-sm font-bold tracking-tight">
              Launch <span className="text-amber-400">Advert</span>
            </span>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <div className="inline-flex rounded-lg border border-white/[0.1] bg-[#121216] p-0.5">
            {(['9:16', '16:9'] as const).map((ratio) => (
              <button
                key={ratio}
                type="button"
                onClick={() => setAspect(ratio)}
                className={`font-mono-tech rounded-md px-2 py-1 text-[11px] font-semibold transition ${
                  aspect === ratio
                    ? 'bg-amber-500 text-zinc-950'
                    : 'text-zinc-400 hover:text-zinc-100'
                }`}
              >
                {ratio}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={rendering}
            onClick={() => void handleRenderMp4(aspect)}
            className="flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-amber-500 px-2.5 sm:px-3.5 text-xs font-bold text-zinc-950 shadow-[0_0_24px_rgba(245,158,11,0.3)] hover:bg-amber-400 disabled:opacity-45"
          >
            <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Render Narrated MP4</span>
            <span className="sm:hidden">Render</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex flex-1 min-h-0 flex-col lg:flex-row overflow-hidden">
        {/* Live 60fps Preview Canvas */}
        <section className="flex flex-1 min-w-0 min-h-0 flex-col justify-between gap-3 p-3 sm:p-4 overflow-hidden">
          <div className="relative flex flex-1 min-h-0 min-w-0 items-center justify-center overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0B0B0E] p-3">
            <div
              style={{ containerType: 'size' }}
              className="flex h-full w-full items-center justify-center"
            >
              <canvas
                ref={canvasRef}
                width={previewW}
                height={previewH}
                onClick={handleTogglePlay}
                style={
                  aspect === '9:16'
                    ? {
                        width: 'min(100cqw, calc(100cqh * 9 / 16))',
                        height: 'min(100cqh, calc(100cqw * 16 / 9))',
                      }
                    : {
                        width: 'min(100cqw, calc(100cqh * 16 / 9))',
                        height: 'min(100cqh, calc(100cqw * 9 / 16))',
                      }
                }
                className="cursor-pointer rounded-xl border border-white/[0.1] shadow-[0_24px_80px_rgba(0,0,0,0.8)]"
              />
            </div>
          </div>

          {/* Transport Bar */}
          <div className="flex flex-wrap items-center gap-2.5 rounded-xl border border-white/[0.08] bg-[#101014] px-3 sm:px-4 py-2.5">
            <button
              type="button"
              onClick={handleTogglePlay}
              aria-label={isPlaying ? 'Pause advert' : 'Play advert'}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-500 text-zinc-950 hover:bg-amber-400"
            >
              {isPlaying ? (
                <Pause className="h-3.5 w-3.5 fill-current" />
              ) : (
                <Play className="h-3.5 w-3.5 fill-current" />
              )}
            </button>

            <button
              type="button"
              onClick={() => jumpToTime(0, true)}
              aria-label="Restart advert"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/[0.1] bg-[#16161B] text-zinc-300 hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={() => setIsMuted((m) => !m)}
              aria-label={isMuted ? 'Unmute advert audio' : 'Mute advert audio'}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/[0.1] bg-[#16161B] text-zinc-300 hover:text-white"
            >
              {isMuted || audioMode === 'silent' ? (
                <VolumeX className="h-3.5 w-3.5 text-zinc-400" />
              ) : (
                <Volume2 className="h-3.5 w-3.5 text-emerald-400" />
              )}
            </button>

            <input
              type="range"
              aria-label="Advert playhead"
              min={0}
              max={ADVERT_DURATION_SEC}
              step={0.05}
              value={currentTime}
              onChange={(e) => jumpToTime(Number(e.target.value), false)}
              className="kinetix-slider flex-1 min-w-[100px]"
            />

            <span className="font-mono-tech text-xs text-zinc-300">
              {currentTime.toFixed(1)}s / {ADVERT_DURATION_SEC.toFixed(1)}s
            </span>
          </div>
        </section>

        {/* Right Controls & Export Panel */}
        <aside className="kinetix-scroller w-full lg:w-[360px] shrink-0 max-h-[42dvh] lg:max-h-none border-t lg:border-t-0 lg:border-l border-white/[0.08] bg-[#0C0C0F] p-4 overflow-y-auto space-y-4">
          <div className="rounded-xl border border-white/[0.08] bg-[#121216] p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="font-mono-tech text-[10px] uppercase tracking-[0.14em] text-emerald-400">
                NARRATOR &amp; SOUND MIX
              </p>
              <select
                aria-label="Export quality"
                value={quality}
                onChange={(e) => setQuality(e.target.value as 'fast-720p' | 'ultra-1080p')}
                className="font-mono-tech rounded border border-white/[0.1] bg-[#070708] px-2 py-0.5 text-[10px] text-zinc-200"
              >
                <option value="fast-720p">720p 24fps (Fast)</option>
                <option value="ultra-1080p">1080p 60fps (Ultra)</option>
              </select>
            </div>

            <div className="space-y-1">
              <label htmlFor="advert-audio-mix" className="text-[11px] font-medium text-zinc-300">
                Audio Track Mix
              </label>
              <select
                id="advert-audio-mix"
                value={audioMode}
                onChange={(e) => setAudioMode(e.target.value as AdvertAudioMixMode | 'silent')}
                className="h-8 w-full rounded-lg border border-white/[0.1] bg-[#070708] px-2.5 text-xs text-zinc-100"
              >
                <option value="full">Narrator + Synth Pulse + SFX (Full Mix)</option>
                <option value="voice-only">Narrator Voiceover Only</option>
                <option value="music-only">Synth Soundtrack + SFX Only</option>
                <option value="silent">Silent (Video Only)</option>
              </select>
            </div>

            <div className="rounded-lg border border-white/[0.06] bg-[#070708] p-2.5 space-y-1">
              <span className="font-mono-tech text-[10px] text-amber-400">
                SPOKEN LINE // {activeScene.title}
              </span>
              <p className="text-xs italic text-zinc-300">
                &ldquo;{SCENE_SCRIPTS[activeSceneIdx]}&rdquo;
              </p>
            </div>

            <p className="font-mono-tech text-[10px] text-zinc-500">
              {dims.width}×{dims.height} • {dims.fps}fps • 18.0s AAC + H.264
            </p>
          </div>

          {/* Scene Jump Chapters */}
          <div className="space-y-2">
            <span className="font-mono-tech text-[10px] uppercase tracking-[0.14em] text-zinc-400">
              Advert Beats (Click to Inspect)
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              {ADVERT_SCENES.map((scene) => {
                const isAct = activeScene.id === scene.id;
                return (
                  <button
                    key={scene.id}
                    type="button"
                    onClick={() => jumpToTime(scene.start + 0.55, false)}
                    className={`rounded-lg border px-2.5 py-2 text-left transition ${
                      isAct
                        ? 'border-amber-500/60 bg-amber-500/15 text-amber-200'
                        : 'border-white/[0.08] bg-[#121216] text-zinc-300 hover:border-white/20'
                    }`}
                  >
                    <p className="font-mono-tech text-[10px] text-amber-400">
                      {scene.start.toFixed(1)}s
                    </p>
                    <p className="text-xs font-semibold">{scene.title}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* One-Click Aspect Renders */}
          <div className="rounded-xl border border-white/[0.08] bg-[#121216] p-3.5 space-y-2.5">
            <span className="font-mono-tech text-[10px] uppercase tracking-[0.14em] text-zinc-400">
              Export Narrated Master File
            </span>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={rendering}
                onClick={() => void handleRenderMp4('9:16')}
                className="flex h-9 items-center justify-center gap-1.5 rounded-lg bg-amber-500 text-xs font-bold text-zinc-950 hover:bg-amber-400 disabled:opacity-45"
              >
                <Film className="h-3.5 w-3.5" />
                <span>9:16 Reel MP4</span>
              </button>
              <button
                type="button"
                disabled={rendering}
                onClick={() => void handleRenderMp4('16:9')}
                className="flex h-9 items-center justify-center gap-1.5 rounded-lg border border-white/[0.12] bg-[#070708] text-xs font-semibold text-zinc-200 hover:border-amber-500/50 hover:text-amber-300 disabled:opacity-45"
              >
                <Film className="h-3.5 w-3.5" />
                <span>16:9 Wide MP4</span>
              </button>
            </div>

            {statusMsg && (
              <div className="space-y-1.5 pt-1">
                <p className="font-mono-tech text-[11px] text-zinc-300">{statusMsg}</p>
                {rendering && (
                  <progress className="h-1.5 w-full accent-amber-500" value={progress} max={1} />
                )}
              </div>
            )}

            {renderedUrl && renderedBlob && !rendering && (
              <div className="space-y-2 pt-2 border-t border-white/[0.07]">
                <video
                  src={renderedUrl}
                  controls
                  loop
                  playsInline
                  className="max-h-52 w-full rounded-lg border border-white/[0.1] bg-[#070708] object-contain"
                />
                <button
                  type="button"
                  onClick={() =>
                    void downloadBlobSmart(
                      renderedBlob,
                      `KinetixLocal-Advert-${aspect.replace(':', 'x')}.${renderedExt}`,
                      renderedBlob.type
                    )
                  }
                  className="h-8 w-full rounded-lg border border-emerald-500/40 bg-emerald-500/15 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25"
                >
                  Download Again ({aspect})
                </button>
              </div>
            )}
          </div>
        </aside>
      </main>
    </div>
  );
}
