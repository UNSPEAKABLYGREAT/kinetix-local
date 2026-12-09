import { ChevronLeft } from 'lucide-react';
import AiStudioDownloadApp from './DownloadStoreApp';

interface DownloadStorePageProps {
  onBackStudio: () => void;
}

export function DownloadStorePage({ onBackStudio }: DownloadStorePageProps) {
  return (
    <div className="kinetix-scroller relative h-dvh overflow-y-auto bg-[#070708]">
      <div className="sticky top-0 z-20 flex h-11 items-center justify-between gap-2 border-b border-white/[0.08] bg-[#070708]/95 px-3 sm:px-4 text-xs backdrop-blur-xl">
        <button
          type="button"
          onClick={onBackStudio}
          className="flex h-7 shrink-0 items-center gap-1 rounded-md border border-white/10 bg-[#121216] px-2.5 font-medium text-zinc-300 hover:border-white/25 hover:text-white"
        >
          <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">Back to Web Studio</span>
          <span className="sm:hidden">Back</span>
        </button>
        <span className="font-mono-tech truncate text-[10px] sm:text-[11px] text-amber-400">
          AI STUDIO STOREFRONT (?download=1)
        </span>
      </div>
      <AiStudioDownloadApp />
    </div>
  );
}
