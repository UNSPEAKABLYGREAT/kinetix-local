import { useEffect, useRef, useState } from 'react';
import { KeyRound, ShieldCheck, Sparkles, X } from 'lucide-react';
import type { ByokSettings, WhisperEngine } from '../types/studio';
import { SUPPORTED_LANGUAGES } from '../utils/languages';
import { LOCAL_MODEL_OPTIONS } from '../data/presets';

interface EngineSettingsDialogProps {
  open: boolean;
  settings: ByokSettings;
  onSave: (next: ByokSettings) => void;
  onClose: () => void;
}

export function EngineSettingsDialog({
  open,
  settings,
  onSave,
  onClose,
}: EngineSettingsDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState<ByokSettings>(settings);

  useEffect(() => {
    setDraft(settings);
  }, [settings, open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Light-dismiss fallback for WebViews without <dialog closedby="any">
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return;

    const outside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };

    let pressedOutside = false;
    const onDown = (e: PointerEvent) => {
      pressedOutside = outside(e);
    };
    const onUp = (e: PointerEvent) => {
      if (pressedOutside && outside(e)) dialog.close();
    };

    dialog.addEventListener('pointerdown', onDown);
    dialog.addEventListener('pointerup', onUp);
    return () => {
      dialog.removeEventListener('pointerdown', onDown);
      dialog.removeEventListener('pointerup', onUp);
    };
  }, []);

  const handleClose = () => {
    const dialog = dialogRef.current;
    if (dialog) dialog.returnValue = '';
    onClose();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(draft);
    dialogRef.current?.close('save');
  };

  return (
    <dialog
      ref={dialogRef}
      className="kinetix-dialog"
      aria-labelledby="engine-dialog-title"
      onClose={handleClose}
      {...({ closedby: 'any' } as Record<string, string>)}
    >
      <form className="flex max-h-[85dvh] flex-col overflow-hidden" onSubmit={handleSubmit}>
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-white/[0.08] px-5 py-4">
          <div>
            <p className="font-mono-tech text-[10px] uppercase tracking-[0.16em] text-amber-400">
              AI &amp; SPEECH ENGINE
            </p>
            <h2 id="engine-dialog-title" className="text-base font-bold text-zinc-100">
              Offline &amp; Custom AI Settings
            </h2>
          </div>
          <button
            type="button"
            onClick={() => dialogRef.current?.close('cancel')}
            aria-label="Close AI and engine settings"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.08] bg-[#121216] text-zinc-400 hover:border-white/25 hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="kinetix-scroller flex-1 overflow-y-auto px-5 py-4 space-y-4">

        <p className="rounded-xl border border-emerald-500/25 bg-emerald-500/[0.07] px-3 py-2 text-xs text-emerald-300">
          Your video stays private on this device. Optional API keys are saved only inside local
          browser storage and called directly if you choose a cloud AI mode.
        </p>

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-zinc-300" htmlFor="engine-select">
            Caption &amp; AI Mode
          </label>
          <select
            id="engine-select"
            value={draft.preferredEngine}
            onChange={(e) =>
              setDraft((d) => ({ ...d, preferredEngine: e.target.value as WhisperEngine }))
            }
            className="h-9 w-full rounded-lg border border-white/[0.1] bg-[#0A0A0C] px-3 text-xs text-zinc-100 focus:border-amber-500 focus:outline-none"
          >
            <option value="local-webgpu">Built-in Offline Mode (Recommended)</option>
            <option value="local-wasm">Offline Compatibility Mode (CPU WASM)</option>
            <option value="byok-gemini">Google AI Studio (API Key)</option>
            <option value="byok-groq">Groq Fast Cloud (API Key)</option>
            <option value="byok-openai">OpenAI Cloud (API Key)</option>
          </select>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label className="flex items-center gap-1.5 text-xs font-medium text-zinc-300" htmlFor="local-model-select">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
              <span>Offline Speech Model</span>
            </label>
            <select
              id="local-model-select"
              value={draft.localModelId}
              onChange={(e) =>
                setDraft((d) => ({
                  ...d,
                  localModelId: e.target.value as ByokSettings['localModelId'],
                }))
              }
              className="h-9 w-full rounded-lg border border-white/[0.1] bg-[#0A0A0C] px-3 text-xs text-zinc-100 focus:border-amber-500 focus:outline-none"
            >
              {LOCAL_MODEL_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-zinc-300" htmlFor="language-select">
              Default Video Language
            </label>
            <select
              id="language-select"
              value={draft.language}
              onChange={(e) => setDraft((d) => ({ ...d, language: e.target.value }))}
              className="h-9 w-full rounded-lg border border-white/[0.1] bg-[#0A0A0C] px-3 text-xs text-zinc-100 focus:border-amber-500 focus:outline-none"
            >
              {SUPPORTED_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <label className="flex items-center gap-2.5 rounded-xl border border-white/[0.08] bg-[#0A0A0C] px-3 py-2.5 text-xs text-zinc-200 cursor-pointer">
          <input
            type="checkbox"
            checked={draft.autoCaptionOnLoad}
            onChange={(e) => setDraft((d) => ({ ...d, autoCaptionOnLoad: e.target.checked }))}
            className="h-4 w-4 accent-amber-500"
          />
          <span>Automatically transcribe videos right when loaded</span>
        </label>

        <div className="space-y-3 border-t border-white/[0.08] pt-3">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <label className="flex items-center gap-1.5 font-medium text-zinc-300" htmlFor="gemini-key">
                <Sparkles className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                <span>Google AI Studio Key (Optional)</span>
              </label>
              <a
                href="https://aistudio.google.com/apikey"
                target="_blank"
                rel="noreferrer"
                className="text-[11px] text-amber-400 hover:underline"
              >
                Get free key
              </a>
            </div>
            <input
              id="gemini-key"
              type="password"
              autoComplete="off"
              placeholder="AIza..."
              value={draft.geminiApiKey}
              onChange={(e) => setDraft((d) => ({ ...d, geminiApiKey: e.target.value }))}
              className="font-mono-tech h-9 w-full rounded-lg border border-white/[0.1] bg-[#0A0A0C] px-3 text-xs text-zinc-100 focus:border-amber-500 focus:outline-none"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="flex items-center gap-1.5 text-xs font-medium text-zinc-300" htmlFor="groq-key">
                <KeyRound className="h-3 w-3 text-zinc-400" aria-hidden="true" />
                <span>Groq Key (Optional)</span>
              </label>
              <input
                id="groq-key"
                type="password"
                autoComplete="off"
                placeholder="gsk_..."
                value={draft.groqApiKey}
                onChange={(e) => setDraft((d) => ({ ...d, groqApiKey: e.target.value }))}
                className="font-mono-tech h-9 w-full rounded-lg border border-white/[0.1] bg-[#0A0A0C] px-3 text-xs text-zinc-100 focus:border-amber-500 focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="flex items-center gap-1.5 text-xs font-medium text-zinc-300" htmlFor="openai-key">
                <KeyRound className="h-3 w-3 text-zinc-400" aria-hidden="true" />
                <span>OpenAI Key (Optional)</span>
              </label>
              <input
                id="openai-key"
                type="password"
                autoComplete="off"
                placeholder="sk-..."
                value={draft.openaiApiKey}
                onChange={(e) => setDraft((d) => ({ ...d, openaiApiKey: e.target.value }))}
                className="font-mono-tech h-9 w-full rounded-lg border border-white/[0.1] bg-[#0A0A0C] px-3 text-xs text-zinc-100 focus:border-amber-500 focus:outline-none"
              />
            </div>
          </div>
        </div>

        </div>

        <div className="flex shrink-0 justify-end gap-2 border-t border-white/[0.08] bg-[#121216]/95 px-5 py-3.5">
          <button
            type="button"
            onClick={() => dialogRef.current?.close('cancel')}
            className="h-9 rounded-lg border border-white/[0.1] bg-[#0A0A0C] px-4 text-xs font-semibold text-zinc-300 hover:bg-white/[0.06]"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="h-9 rounded-lg bg-amber-500 px-4 text-xs font-bold text-zinc-950 hover:bg-amber-400"
          >
            Save Settings
          </button>
        </div>
      </form>
    </dialog>
  );
}
