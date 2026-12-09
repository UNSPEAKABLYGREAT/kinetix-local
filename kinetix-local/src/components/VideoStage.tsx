import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Film,
  Move,
  Pause,
  Play,
  RotateCcw,
  Scissors,
  Type,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  AspectRatioPreset,
  CaptionSegment,
  CaptionStyle,
  CropConfig,
  KeepSegment,
} from '../types/studio';
import { getEditedDuration } from '../utils/audioAnalysis';
import { getOutputDimensions, renderStudioFrame } from '../utils/captionRenderer';
import type { ScriptMode } from './TranscriptPane';

interface VideoStageProps {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  videoUrl: string | null;
  fileName: string;
  duration: number;
  currentTime: number;
  isPlaying: boolean;
  isMuted: boolean;
  skipSilences: boolean;
  keepSegments: KeepSegment[];
  peaks: number[];
  crop: CropConfig;
  captions: CaptionSegment[];
  captionStyle: CaptionStyle;
  scriptMode: ScriptMode;
  isMobileLayout?: boolean;
  onTogglePlay: () => void;
  onToggleMute: () => void;
  onToggleSkipSilences: () => void;
  onSeek: (timeSec: number) => void;
  onToggleSegment: (segmentId: string) => void;
  onEnableAllSegments: () => void;
  onCropChange: (next: CropConfig) => void;
  onCaptionStyleChange: (next: CaptionStyle) => void;
  onResetPlacement: () => void;
  onAttachReplacementFile: (file: File) => void;
}

const ASPECT_RATIOS: AspectRatioPreset[] = ['9:16', '1:1', '4:5', '16:9'];

function formatTimecode(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '00:00.0';
  const m = Math.floor(sec / 60);
  const whole = Math.floor(sec % 60);
  const tenths = Math.floor((sec % 1) * 10);
  return `${String(m).padStart(2, '0')}:${String(whole).padStart(2, '0')}.${tenths}`;
}

export function VideoStage({
  videoRef,
  videoUrl,
  fileName,
  duration,
  currentTime,
  isPlaying,
  isMuted,
  skipSilences,
  keepSegments,
  peaks,
  crop,
  captions,
  captionStyle,
  scriptMode,
  isMobileLayout = false,
  onTogglePlay,
  onToggleMute,
  onToggleSkipSilences,
  onSeek,
  onToggleSegment,
  onEnableAllSegments,
  onCropChange,
  onCaptionStyleChange,
  onResetPlacement,
  onAttachReplacementFile,
}: VideoStageProps) {
  const [dragMode, setDragMode] = useState<'captions' | 'crop'>('captions');
  const [isDragging, setIsDragging] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reattachInputRef = useRef<HTMLInputElement>(null);
  const dragRef = useRef<{
    startX: number;
    startY: number;
    moved: boolean;
    panX: number;
    panY: number;
    capX: number;
    capY: number;
  } | null>(null);

  const renderedCaptions = useMemo(() => {
    if (scriptMode !== 'devanagari') return captions;
    return captions.map((seg) => ({
      ...seg,
      words: seg.words.map((w) => ({
        ...w,
        text: w.devanagariText || w.text,
      })),
    }));
  }, [captions, scriptMode]);

  const fullOut = getOutputDimensions(crop.aspectRatio);
  const previewScale = isMobileLayout ? 0.52 : 0.62;
  const previewW = Math.round(fullOut.width * previewScale);
  const previewH = Math.round(fullOut.height * previewScale);

  useEffect(() => {
    let rafId = 0;

    const paintFrame = () => {
      const canvas = canvasRef.current;
      const video = videoRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      if (video && videoUrl && video.readyState >= 2) {
        renderStudioFrame(
          ctx,
          video,
          video.videoWidth,
          video.videoHeight,
          previewW,
          previewH,
          crop,
          renderedCaptions,
          captionStyle,
          video.currentTime
        );
      } else {
        ctx.fillStyle = '#0B0B0E';
        ctx.fillRect(0, 0, previewW, previewH);
        ctx.strokeStyle = 'rgba(255,255,255,0.06)';
        ctx.lineWidth = 1;
        ctx.strokeRect(12, 12, previewW - 24, previewH - 24);
      }
    };

    const renderLoop = () => {
      paintFrame();
      if (isPlaying) {
        rafId = requestAnimationFrame(renderLoop);
      }
    };

    renderLoop();

    const videoEl = videoRef.current;
    videoEl?.addEventListener('seeked', paintFrame);
    videoEl?.addEventListener('loadeddata', paintFrame);
    return () => {
      cancelAnimationFrame(rafId);
      videoEl?.removeEventListener('seeked', paintFrame);
      videoEl?.removeEventListener('loadeddata', paintFrame);
    };
  }, [
    videoRef,
    videoUrl,
    previewW,
    previewH,
    crop,
    renderedCaptions,
    captionStyle,
    currentTime,
    isPlaying,
    keepSegments,
  ]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!videoUrl) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      moved: false,
      panX: crop.panX,
      panY: crop.panY,
      capX: captionStyle.positionXPercent,
      capY: captionStyle.positionYPercent,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const d = dragRef.current;
    if (!d) return;
    const dist = Math.hypot(e.clientX - d.startX, e.clientY - d.startY);
    if (dist > 4) d.moved = true;

    const canvas = canvasRef.current;
    const rect = canvas?.getBoundingClientRect();

    if (dragMode === 'captions' && rect && rect.width > 0 && rect.height > 0) {
      const dxPct = ((e.clientX - d.startX) / rect.width) * 100;
      const dyPct = ((e.clientY - d.startY) / rect.height) * 100;
      onCaptionStyleChange({
        ...captionStyle,
        positionXPercent: Math.max(15, Math.min(85, Math.round(d.capX + dxPct))),
        positionYPercent: Math.max(12, Math.min(88, Math.round(d.capY + dyPct))),
      });
      return;
    }

    const dx = (e.clientX - d.startX) / 140;
    const dy = (e.clientY - d.startY) / 140;
    onCropChange({
      ...crop,
      panX: Math.max(-1, Math.min(1, Number((d.panX - dx).toFixed(2)))),
      panY: Math.max(-1, Math.min(1, Number((d.panY - dy).toFixed(2)))),
    });
  };

  const handlePointerUp = () => {
    const wasTap = dragRef.current && !dragRef.current.moved;
    dragRef.current = null;
    setIsDragging(false);
    if (wasTap && videoUrl) {
      onTogglePlay();
    }
  };

  const editedDuration = skipSilences ? getEditedDuration(keepSegments, duration) : duration;
  const savedSec = Math.max(0, duration - editedDuration);
  const progressPct = duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;

  const displayBars = useMemo(() => {
    const count = isMobileLayout ? 48 : 72;
    if (peaks.length === 0) {
      return Array.from({ length: count }, () => 0.14);
    }
    return Array.from({ length: count }, (_, idx) => {
      const pIdx = Math.min(peaks.length - 1, Math.floor((idx / count) * peaks.length));
      return Math.max(0.08, peaks[pIdx] ?? 0.14);
    });
  }, [peaks, isMobileLayout]);

  const handleWaveformClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (duration <= 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    onSeek(ratio * duration);
  };

  const aspectBoxClass =
    crop.aspectRatio === '9:16'
      ? 'aspect-[9/16] h-full max-h-full'
      : crop.aspectRatio === '4:5'
      ? 'aspect-[4/5] h-full max-h-full'
      : crop.aspectRatio === '1:1'
      ? 'aspect-square h-full max-h-full'
      : 'aspect-video w-full max-w-[660px]';

  return (
    <div className="flex h-full min-h-0 flex-col justify-between gap-2.5">
      <input
        ref={reattachInputRef}
        type="file"
        accept="video/*,audio/*"
        className="sr-only"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onAttachReplacementFile(f);
          e.target.value = '';
        }}
      />

      {/* Desktop Top Controls Bar */}
      {!isMobileLayout && (
        <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div
            className="inline-flex rounded-lg border border-white/[0.08] bg-[#121216] p-0.5"
            role="group"
            aria-label="Output frame ratio"
          >
            {ASPECT_RATIOS.map((ratio) => (
              <button
                key={ratio}
                type="button"
                onClick={() => onCropChange({ ...crop, aspectRatio: ratio })}
                className={`font-mono-tech rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                  crop.aspectRatio === ratio
                    ? 'bg-amber-500 text-zinc-950'
                    : 'text-zinc-400 hover:text-zinc-100'
                }`}
              >
                {ratio}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <div
              className="inline-flex rounded-lg border border-white/[0.08] bg-[#121216] p-0.5"
              role="group"
              aria-label="Canvas drag mode"
            >
              <button
                type="button"
                onClick={() => setDragMode('captions')}
                className={`flex h-7 items-center gap-1 rounded-md px-2 text-[11px] font-medium transition ${
                  dragMode === 'captions'
                    ? 'bg-amber-500/20 text-amber-300'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <Type className="h-3 w-3" aria-hidden="true" />
                <span>Move Captions</span>
              </button>
              <button
                type="button"
                onClick={() => setDragMode('crop')}
                className={`flex h-7 items-center gap-1 rounded-md px-2 text-[11px] font-medium transition ${
                  dragMode === 'crop'
                    ? 'bg-amber-500/20 text-amber-300'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <Move className="h-3 w-3" aria-hidden="true" />
                <span>Reframe Video</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onResetPlacement}
              title="Reset caption placement and video pan"
              className="flex h-8 items-center gap-1 rounded-lg border border-white/[0.08] bg-[#121216] px-2.5 text-[11px] text-zinc-400 hover:border-white/20 hover:text-zinc-100"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              <span>Center</span>
            </button>
          </div>
        </div>
      )}

      {/* Center Video Preview Canvas */}
      <div className="relative flex flex-1 min-h-0 items-center justify-center overflow-hidden rounded-2xl border border-white/[0.07] bg-[#070708]/80 p-2 sm:p-3">
        <div
          className={`relative flex items-center justify-center overflow-hidden rounded-xl border border-white/[0.1] bg-[#0B0B0E] shadow-[0_24px_70px_rgba(0,0,0,0.75)] ${aspectBoxClass}`}
        >
          <canvas
            ref={canvasRef}
            width={previewW}
            height={previewH}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={() => {
              dragRef.current = null;
              setIsDragging(false);
            }}
            className="h-full w-full touch-none object-contain cursor-grab active:cursor-grabbing"
          />

          {/* Safe-zone guide overlay shown while actively dragging captions */}
          {isDragging && dragMode === 'captions' && (
            <div className="pointer-events-none absolute inset-4 rounded-lg border border-dashed border-amber-400/55">
              <div className="absolute inset-x-0 top-1/2 border-t border-dashed border-amber-400/30" />
              <div className="font-mono-tech absolute top-1.5 right-2 rounded bg-[#070708]/90 px-1.5 py-0.5 text-[10px] text-amber-300">
                X {captionStyle.positionXPercent}% • Y {captionStyle.positionYPercent}%
              </div>
            </div>
          )}

          {/* Missing source video reattach prompt (only when saved snapshot lacked Blob) */}
          {!videoUrl && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#070708]/90 p-5 text-center space-y-3">
              <Film className="h-8 w-8 text-amber-400" aria-hidden="true" />
              <div>
                <p className="text-sm font-semibold text-zinc-100">{fileName}</p>
                <p className="mt-1 text-xs text-zinc-400">
                  Your saved captions, style, and summary are loaded. Re-attach this video file to
                  preview and export.
                </p>
              </div>
              <button
                type="button"
                onClick={() => reattachInputRef.current?.click()}
                className="rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-bold text-zinc-950 hover:bg-amber-400"
              >
                Attach Original Video
              </button>
            </div>
          )}

          {/* Mobile quick drag-mode chip on top-left of preview */}
          {isMobileLayout && videoUrl && (
            <button
              type="button"
              onClick={() => setDragMode((m) => (m === 'captions' ? 'crop' : 'captions'))}
              className="font-mono-tech absolute top-2 left-2 rounded-full border border-white/[0.15] bg-[#070708]/80 px-2.5 py-1 text-[10px] font-medium text-zinc-200 backdrop-blur-md"
            >
              Drag: {dragMode === 'captions' ? 'Captions' : 'Video'}
            </button>
          )}
        </div>
      </div>

      {/* Transport + Magnetic Audio Waveform Scrubber */}
      <div className="shrink-0 rounded-xl border border-white/[0.08] bg-[#101014] px-3 py-2.5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={!videoUrl}
              onClick={onTogglePlay}
              aria-label={isPlaying ? 'Pause video' : 'Play video'}
              title="Play / Pause (Space)"
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500 text-zinc-950 transition hover:bg-amber-400 active:scale-95 disabled:opacity-40"
            >
              {isPlaying ? (
                <Pause className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
              ) : (
                <Play className="h-3.5 w-3.5 fill-current translate-x-[0.5px]" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={onToggleMute}
              aria-label={isMuted ? 'Unmute audio' : 'Mute audio'}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.08] bg-[#16161B] text-zinc-300 hover:border-white/25 hover:text-white"
            >
              {isMuted ? (
                <VolumeX className="h-3.5 w-3.5 text-zinc-400" aria-hidden="true" />
              ) : (
                <Volume2 className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
              )}
            </button>

            <span className="font-mono-tech text-[11px] font-medium text-zinc-200">
              {formatTimecode(currentTime)}{' '}
              <span className="text-zinc-500">/ {formatTimecode(duration)}</span>
            </span>
          </div>

          <button
            type="button"
            onClick={onToggleSkipSilences}
            className={`flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-[11px] font-medium transition ${
              skipSilences
                ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                : 'border-white/[0.09] bg-[#16161B] text-zinc-300 hover:border-white/20'
            }`}
          >
            <Scissors className="h-3 w-3" aria-hidden="true" />
            <span>
              {skipSilences
                ? savedSec > 0.2
                  ? `Cuts On (-${savedSec.toFixed(1)}s)`
                  : 'Skip Pauses On'
                : 'Skip Pauses Off'}
            </span>
          </button>
        </div>

        {/* Waveform Timeline Scrubber */}
        <div
          role="slider"
          tabIndex={0}
          aria-label="Timeline scrubber"
          aria-valuemin={0}
          aria-valuemax={Number(duration.toFixed(2))}
          aria-valuenow={Number(currentTime.toFixed(2))}
          onClick={handleWaveformClick}
          onKeyDown={(e) => {
            if (e.key === 'ArrowRight') onSeek(Math.min(duration, currentTime + 1));
            if (e.key === 'ArrowLeft') onSeek(Math.max(0, currentTime - 1));
          }}
          className="relative flex h-9 sm:h-10 cursor-pointer items-center gap-[2px] overflow-hidden rounded-lg border border-white/[0.06] bg-[#070708] px-2"
        >
          {displayBars.map((amp, i) => {
            const barTime = (i / displayBars.length) * duration;
            const barPct = (i / displayBars.length) * 100;
            const passed = barPct <= progressPct;
            const kept = keepSegments.some((s) => s.enabled && barTime >= s.start && barTime <= s.end);
            return (
              <span
                key={i}
                style={{ height: `${Math.round(Math.max(14, amp * 88))}%` }}
                className={`flex-1 rounded-full transition-colors ${
                  skipSilences && !kept
                    ? 'bg-zinc-800/70'
                    : passed
                    ? 'bg-amber-400'
                    : 'bg-zinc-600/80'
                }`}
              />
            );
          })}

          <span
            aria-hidden="true"
            style={{ left: `${progressPct}%` }}
            className="pointer-events-none absolute inset-y-0 w-[2px] bg-amber-300 shadow-[0_0_8px_#F59E0B]"
          />
        </div>

        {/* Desktop Speech Part Chips (Toggle any speech segment cleanly!) */}
        {!isMobileLayout && keepSegments.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-0.5">
            {keepSegments.some((s) => !s.enabled) && (
              <button
                type="button"
                onClick={onEnableAllSegments}
                className="font-mono-tech shrink-0 rounded border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 text-[10px] text-emerald-300"
              >
                Keep All
              </button>
            )}
            {keepSegments.map((seg, i) => (
              <button
                key={seg.id}
                type="button"
                onClick={() => onToggleSegment(seg.id)}
                title={`Click to ${seg.enabled ? 'exclude' : 'restore'} segment`}
                className={`font-mono-tech shrink-0 rounded border px-2 py-0.5 text-[10px] transition ${
                  seg.enabled
                    ? 'border-white/[0.09] bg-[#16161B] text-zinc-300 hover:border-amber-500/40'
                    : 'border-white/[0.04] bg-[#070708] text-zinc-600 line-through'
                }`}
              >
                P{i + 1} {seg.start.toFixed(1)}-{seg.end.toFixed(1)}s
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
