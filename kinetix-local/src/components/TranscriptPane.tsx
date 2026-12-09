import { useId, useRef, useState } from 'react';
import {
  Check,
  Download,
  Languages,
  Pencil,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import type {
  ByokSettings,
  CaptionSegment,
  WhisperProgress,
} from '../types/studio';
import { SUPPORTED_LANGUAGES } from '../utils/languages';

export type ScriptMode = 'roman' | 'devanagari';

interface TranscriptPaneProps {
  hasVideo: boolean;
  captions: CaptionSegment[];
  currentTime: number;
  byok: ByokSettings;
  whisperProgress: WhisperProgress;
  scriptMode: ScriptMode;
  hasDevanagariDemo: boolean;
  silencesCount: number;
  skipSilences: boolean;
  aiBusy: boolean;
  onToggleScriptMode: (mode: ScriptMode) => void;
  onLanguageChange: (language: string) => void;
  onToggleAutoCaption: (enabled: boolean) => void;
  onTranscribe: () => void;
  onPolishCaptions: () => void;
  onAutoCutSilences: () => void;
  onSeek: (timeSec: number) => void;
  onUpdateSegmentText: (segmentId: string, nextText: string) => void;
  onDeleteSegment: (segmentId: string) => void;
  onImportSubtitles: (file: File) => void;
  onDownloadSrt: () => void;
  onDownloadVtt: () => void;
}

function formatClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function TranscriptPane({
  hasVideo,
  captions,
  currentTime,
  byok,
  whisperProgress,
  scriptMode,
  hasDevanagariDemo,
  silencesCount,
  skipSilences,
  aiBusy,
  onToggleScriptMode,
  onLanguageChange,
  onToggleAutoCaption,
  onTranscribe,
  onPolishCaptions,
  onAutoCutSilences,
  onSeek,
  onUpdateSegmentText,
  onDeleteSegment,
  onImportSubtitles,
  onDownloadSrt,
  onDownloadVtt,
}: TranscriptPaneProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftText, setDraftText] = useState('');
  const subFileRef = useRef<HTMLInputElement>(null);
  const langSelectId = useId();

  const isTranscribing =
    whisperProgress.status === 'downloading' || whisperProgress.status === 'transcribing';

  const commitEdit = () => {
    if (editingId) {
      const cleaned = draftText.trim();
      if (cleaned) {
        onUpdateSegmentText(editingId, cleaned);
      }
      setEditingId(null);
      setDraftText('');
    }
  };

  return (
    <div className="flex h-full min-h-0 flex-col bg-[#0C0C0F]">
      <input
        ref={subFileRef}
        type="file"
        accept=".srt,.vtt,text/vtt,application/x-subrip"
        className="sr-only"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onImportSubtitles(f);
          e.target.value = '';
        }}
      />

      {/* Top Action Header */}
      <div className="shrink-0 space-y-2.5 border-b border-white/[0.08] p-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="font-mono-tech text-[10px] uppercase tracking-[0.14em] text-zinc-400">
              Captions ({captions.length})
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={!hasVideo || isTranscribing}
              onClick={onTranscribe}
              className="flex h-7 items-center gap-1 rounded-md bg-amber-500 px-2.5 text-[11px] font-bold text-zinc-950 transition hover:bg-amber-400 disabled:opacity-45"
            >
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              <span>{captions.length > 0 ? 'Re-Transcribe' : 'Auto Caption'}</span>
            </button>

            <button
              type="button"
              onClick={onAutoCutSilences}
              title={
                skipSilences
                  ? 'Show silent gaps back in timeline'
                  : `Auto-cut ${silencesCount} detected pause(s)`
              }
              className={`flex h-7 items-center gap-1 rounded-md border px-2 text-[11px] font-medium transition ${
                skipSilences
                  ? 'border-amber-500/50 bg-amber-500/15 text-amber-300'
                  : 'border-white/[0.09] bg-[#141418] text-zinc-300 hover:border-white/25'
              }`}
            >
              <Wand2 className="h-3 w-3 text-amber-400" aria-hidden="true" />
              <span>{skipSilences ? 'Cuts On' : 'Cut Pauses'}</span>
            </button>
          </div>
        </div>

        {/* Live Transcription Progress */}
        {whisperProgress.status !== 'idle' && (
          <div className="rounded-lg border border-white/[0.08] bg-[#121216] p-2 space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span
                role="status"
                aria-live="polite"
                className={
                  whisperProgress.status === 'error' ? 'text-rose-400' : 'text-zinc-200'
                }
              >
                {whisperProgress.message}
              </span>
              {isTranscribing && (
                <span className="font-mono-tech text-amber-400">
                  {Math.round(whisperProgress.progress * 100)}%
                </span>
              )}
            </div>
            {isTranscribing && (
              <progress
                aria-label="Whisper transcription progress"
                className="h-1.5 w-full overflow-hidden rounded-full accent-amber-500"
                value={whisperProgress.progress > 0.01 ? whisperProgress.progress : undefined}
                max={1}
              />
            )}
          </div>
        )}

        {/* Language & Optional Script Toggle Row */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-1 min-w-[140px] items-center gap-1.5 rounded-lg border border-white/[0.09] bg-[#121216] px-2 h-8">
            <Languages className="h-3.5 w-3.5 shrink-0 text-amber-400" aria-hidden="true" />
            <label htmlFor={langSelectId} className="sr-only">
              Video spoken language
            </label>
            <select
              id={langSelectId}
              value={byok.language}
              onChange={(e) => onLanguageChange(e.target.value)}
              className="w-full bg-transparent text-[11px] font-medium text-zinc-200 focus:outline-none"
            >
              {SUPPORTED_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code} className="bg-[#121216] text-zinc-100">
                  {lang.label}
                </option>
              ))}
            </select>
          </div>

          {hasDevanagariDemo && (
            <div
              className="inline-flex rounded-lg border border-white/[0.09] bg-[#121216] p-0.5"
              role="group"
              aria-label="Hinglish or Devanagari script toggle"
            >
              <button
                type="button"
                onClick={() => onToggleScriptMode('roman')}
                className={`rounded-md px-2 py-1 text-[10px] font-semibold transition ${
                  scriptMode === 'roman'
                    ? 'bg-amber-500 text-zinc-950'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Hinglish
              </button>
              <button
                type="button"
                onClick={() => onToggleScriptMode('devanagari')}
                className={`rounded-md px-2 py-1 text-[10px] font-semibold transition ${
                  scriptMode === 'devanagari'
                    ? 'bg-amber-500 text-zinc-950'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                देवनागरी
              </button>
            </div>
          )}
        </div>

        {/* Subtitle Import / Export & Polish Row */}
        <div className="flex flex-wrap items-center justify-between gap-1.5 pt-0.5">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => subFileRef.current?.click()}
              className="flex h-7 items-center gap-1 rounded-md border border-white/[0.08] bg-[#121216] px-2 text-[10px] font-medium text-zinc-300 hover:border-white/25 hover:text-white"
            >
              <Upload className="h-3 w-3" aria-hidden="true" />
              <span>Import SRT/VTT</span>
            </button>
            <button
              type="button"
              disabled={captions.length === 0}
              onClick={onDownloadSrt}
              className="flex h-7 items-center gap-1 rounded-md border border-white/[0.08] bg-[#121216] px-2 text-[10px] font-medium text-zinc-300 hover:border-white/25 hover:text-white disabled:opacity-40"
            >
              <Download className="h-3 w-3" aria-hidden="true" />
              <span>.SRT</span>
            </button>
            <button
              type="button"
              disabled={captions.length === 0}
              onClick={onDownloadVtt}
              className="flex h-7 items-center gap-1 rounded-md border border-white/[0.08] bg-[#121216] px-2 text-[10px] font-medium text-zinc-300 hover:border-white/25 hover:text-white disabled:opacity-40"
            >
              <Download className="h-3 w-3" aria-hidden="true" />
              <span>.VTT</span>
            </button>
          </div>

          <button
            type="button"
            disabled={captions.length === 0 || aiBusy}
            onClick={onPolishCaptions}
            title="Clean punctuation and phrasing"
            className="flex h-7 items-center gap-1 rounded-md border border-white/[0.08] bg-[#121216] px-2 text-[10px] font-medium text-amber-300 hover:border-amber-500/40 disabled:opacity-40"
          >
            <Sparkles className="h-3 w-3" aria-hidden="true" />
            <span>Polish Text</span>
          </button>
        </div>

        <label className="flex items-center gap-2 text-[11px] text-zinc-400 cursor-pointer">
          <input
            type="checkbox"
            checked={byok.autoCaptionOnLoad}
            onChange={(e) => onToggleAutoCaption(e.target.checked)}
            className="h-3.5 w-3.5 accent-amber-500"
          />
          <span>Auto-caption new videos when opened</span>
        </label>
      </div>

      {/* Caption Segment List */}
      <div className="kinetix-scroller flex-1 overflow-y-auto p-3 space-y-2.5">
        {captions.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/[0.1] bg-[#121216]/70 p-4 text-center space-y-2">
            <p className="text-xs font-medium text-zinc-300">No captions yet</p>
            <p className="text-[11px] text-zinc-500">
              Pick the video language above and click Auto Caption, or import an existing .SRT or
              .VTT subtitle file.
            </p>
          </div>
        ) : (
          captions.map((seg) => {
            const isSegActive = currentTime >= seg.start && currentTime <= seg.end;
            const isEditing = editingId === seg.id;

            return (
              <div
                key={seg.id}
                className={`rounded-xl border p-2.5 transition ${
                  isSegActive
                    ? 'border-amber-500/45 bg-amber-500/[0.07]'
                    : 'border-white/[0.07] bg-[#121216] hover:border-white/[0.14]'
                }`}
              >
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onSeek(seg.start)}
                    className="font-mono-tech rounded bg-[#070708] px-1.5 py-0.5 text-[10px] text-amber-400 hover:bg-amber-500/15"
                    title="Jump playhead to segment"
                  >
                    {formatClock(seg.start)} → {formatClock(seg.end)}
                  </button>

                  <div className="flex items-center gap-1">
                    {!isEditing && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(seg.id);
                          setDraftText(seg.text);
                        }}
                        aria-label="Edit caption sentence"
                        className="flex h-6 w-6 items-center justify-center rounded text-zinc-400 hover:bg-white/[0.06] hover:text-zinc-100"
                      >
                        <Pencil className="h-3 w-3" aria-hidden="true" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onDeleteSegment(seg.id)}
                      aria-label="Delete caption segment"
                      className="flex h-6 w-6 items-center justify-center rounded text-zinc-500 hover:bg-rose-500/10 hover:text-rose-400"
                    >
                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {isEditing ? (
                  <div className="space-y-1.5">
                    <textarea
                      rows={2}
                      value={draftText}
                      onChange={(e) => setDraftText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault();
                          commitEdit();
                        } else if (e.key === 'Escape') {
                          setEditingId(null);
                        }
                      }}
                      autoFocus
                      className="w-full rounded-lg border border-amber-500/50 bg-[#070708] p-2 text-xs text-zinc-100 focus:outline-none"
                    />
                    <div className="flex justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="flex h-6 items-center gap-1 rounded border border-white/[0.1] px-2 text-[10px] text-zinc-400 hover:text-white"
                      >
                        <X className="h-3 w-3" /> Cancel
                      </button>
                      <button
                        type="button"
                        onClick={commitEdit}
                        className="flex h-6 items-center gap-1 rounded bg-amber-500 px-2 text-[10px] font-bold text-zinc-950"
                      >
                        <Check className="h-3 w-3" /> Save
                      </button>
                    </div>
                  </div>
                ) : (
                  <div
                    className="flex flex-wrap gap-1"
                    onDoubleClick={() => {
                      setEditingId(seg.id);
                      setDraftText(seg.text);
                    }}
                    title="Click any word to jump, or double-click to edit"
                  >
                    {seg.words.map((word) => {
                      const isWordActive = currentTime >= word.start && currentTime <= word.end;
                      const label =
                        scriptMode === 'devanagari' && word.devanagariText
                          ? word.devanagariText
                          : word.text;
                      return (
                        <button
                          key={word.id}
                          type="button"
                          onClick={() => onSeek(word.start)}
                          className={`rounded px-1.5 py-0.5 text-xs leading-snug transition ${
                            isWordActive
                              ? 'bg-amber-500 font-semibold text-zinc-950 shadow-[0_0_12px_rgba(245,158,11,0.35)]'
                              : 'text-zinc-200 hover:bg-white/[0.08]'
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
