import { useEffect, useRef } from 'react';
import { CheckCircle2, Download, Film, X } from 'lucide-react';
import type { ExportProgress } from '../types/studio';
import { downloadBlobSmart, isAndroidBridgeAvailable } from '../utils/androidBridge';

interface ExportModalProps {
  open: boolean;
  progress: ExportProgress;
  exportBlob: Blob | null;
  downloadUrl: string | null;
  downloadFilename: string;
  onCancel: () => void;
  onClose: () => void;
}

export function ExportModal({
  open,
  progress,
  exportBlob,
  downloadUrl,
  downloadFilename,
  onCancel,
  onClose,
}: ExportModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const handleClose = () => {
    if (dialogRef.current) dialogRef.current.returnValue = '';
    onClose();
  };

  const isWorking =
    progress.phase === 'preparing' ||
    progress.phase === 'encoding-audio' ||
    progress.phase === 'encoding-video' ||
    progress.phase === 'muxing';

  const handleSave = () => {
    if (!exportBlob) return;
    void downloadBlobSmart(exportBlob, downloadFilename, exportBlob.type || 'video/mp4');
  };

  const sizeMb = exportBlob ? (exportBlob.size / (1024 * 1024)).toFixed(1) : null;

  return (
    <dialog
      ref={dialogRef}
      className="kinetix-dialog"
      aria-labelledby="export-dialog-title"
      onClose={handleClose}
      onCancel={(e) => {
        if (isWorking) {
          e.preventDefault();
          onCancel();
        }
      }}
    >
      <div className="p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-3 border-b border-white/[0.08] pb-3.5">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-amber-500/35 bg-amber-500/15 text-amber-400">
              <Film className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <p className="font-mono-tech text-[10px] uppercase tracking-[0.14em] text-amber-400">
                LOCAL HARDWARE RENDERER
              </p>
              <h2 id="export-dialog-title" className="text-base font-bold text-zinc-100">
                Export Clean Video
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={() => (isWorking ? onCancel() : dialogRef.current?.close())}
            aria-label="Close export modal"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.08] bg-[#121216] text-zinc-400 hover:border-white/25 hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Status & Real Encoding Progress */}
        <div className="rounded-xl border border-white/[0.08] bg-[#0A0A0C] p-3.5 space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs">
            <strong role="status" aria-live="polite" className="font-semibold text-zinc-100">
              {progress.message}
            </strong>
            <span className="font-mono-tech text-amber-400">
              {Math.round(progress.progress * 100)}%
            </span>
          </div>
          <progress
            aria-label="Video export progress"
            className="h-2 w-full overflow-hidden rounded-full accent-amber-500"
            value={progress.progress > 0.01 ? progress.progress : undefined}
            max={1}
          />
          <p className="text-[11px] text-zinc-500">
            Encoded privately on your device — zero watermarks, zero upload limits.
          </p>
        </div>

        {/* Rendered Preview & Save Button */}
        {progress.phase === 'done' && downloadUrl && (
          <div className="space-y-3">
            <div className="overflow-hidden rounded-xl border border-white/[0.1] bg-[#070708]">
              <video
                src={downloadUrl}
                controls
                playsInline
                className="mx-auto max-h-[42dvh] w-full object-contain"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/[0.07] px-3.5 py-2.5">
              <div className="flex items-center gap-2 text-xs text-emerald-300">
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  Ready: <strong className="font-mono-tech">{downloadFilename}</strong>
                  {sizeMb ? ` (${sizeMb} MB)` : ''}
                </span>
              </div>

              <button
                type="button"
                onClick={handleSave}
                className="flex h-9 items-center gap-1.5 rounded-lg bg-amber-500 px-4 text-xs font-bold text-zinc-950 shadow-[0_0_20px_rgba(245,158,11,0.3)] hover:bg-amber-400"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isAndroidBridgeAvailable() ? 'Save to Downloads' : 'Download MP4'}</span>
              </button>
            </div>
          </div>
        )}

        {isWorking && (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={onCancel}
              className="h-9 rounded-lg border border-rose-500/35 bg-rose-500/10 px-4 text-xs font-semibold text-rose-300 hover:bg-rose-500/20"
            >
              Cancel Export
            </button>
          </div>
        )}

        {progress.phase === 'error' && (
          <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-3 text-xs text-rose-300">
            {progress.message}
          </div>
        )}
      </div>
    </dialog>
  );
}
