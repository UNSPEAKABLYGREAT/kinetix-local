import { useRef } from 'react';
import { motion } from 'framer-motion';
import { Crop, Palette, Sparkles } from 'lucide-react';
import type {
  CaptionStyle,
  CropConfig,
  DesktopInspectorTab,
  SilenceDetectionConfig,
  VideoSummary,
  ViralClipSuggestion,
} from '../types/studio';
import { StyleAndPlaceInspector } from './StyleAndPlaceInspector';
import { CropAndTrimInspector, SummaryInspector } from './SummaryAndTrimInspector';

interface InspectorPaneProps {
  activeTab: DesktopInspectorTab;
  onTabChange: (tab: DesktopInspectorTab) => void;
  hasCaptions: boolean;
  captionStyle: CaptionStyle;
  customFontName: string | null;
  crop: CropConfig;
  silenceConfig: SilenceDetectionConfig;
  silencesSavedSec: number;
  summary: VideoSummary | null;
  summaryError: string;
  viralClips: ViralClipSuggestion[];
  aiBusy: boolean;
  onCaptionStyleChange: (next: CaptionStyle) => void;
  onUploadCustomFont: (file: File) => void;
  onCropChange: (next: CropConfig) => void;
  onSilenceConfigChange: (next: SilenceDetectionConfig) => void;
  onRunSilenceDetection: () => void;
  onSummarize: () => void;
  onFindViralClips: () => void;
  onApplyViralClip: (clip: ViralClipSuggestion) => void;
  onSeek: (timeSec: number) => void;
}

const TABS: Array<{ id: DesktopInspectorTab; label: string; icon: typeof Palette }> = [
  { id: 'style', label: 'Style & Place', icon: Palette },
  { id: 'summary', label: 'Summary', icon: Sparkles },
  { id: 'crop', label: 'Crop & Trim', icon: Crop },
];

export function InspectorPane(props: InspectorPaneProps) {
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const handleTabKeyDown = (e: React.KeyboardEvent, idx: number) => {
    let nextIdx = idx;
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % TABS.length;
    else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + TABS.length) % TABS.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = TABS.length - 1;
    else return;
    e.preventDefault();
    props.onTabChange(TABS[nextIdx].id);
    tabRefs.current[nextIdx]?.focus();
  };

  return (
    <aside
      aria-label="Style, Summary and Crop Inspector"
      className="flex h-full min-h-0 flex-col border-l border-white/[0.08] bg-[#0C0C0F]"
    >
      {/* Accessible Desktop Inspector Tabs */}
      <div
        role="tablist"
        aria-label="Inspector sections"
        className="grid shrink-0 grid-cols-3 border-b border-white/[0.08] bg-[#070708]/90 px-1.5 pt-1.5"
      >
        {TABS.map((tab, idx) => {
          const Icon = tab.icon;
          const selected = props.activeTab === tab.id;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[idx] = el;
              }}
              type="button"
              role="tab"
              aria-selected={selected}
              tabIndex={selected ? 0 : -1}
              onClick={() => props.onTabChange(tab.id)}
              onKeyDown={(e) => handleTabKeyDown(e, idx)}
              className={`kinetix-tab relative flex items-center justify-center gap-1.5 pb-2.5 pt-1.5 text-[11px] font-semibold transition ${
                selected ? 'text-amber-300' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{tab.label}</span>
              {selected && (
                <motion.span
                  layoutId="desktop-inspector-pill"
                  className="pointer-events-none absolute inset-x-3 bottom-0 h-[2px] rounded-full bg-amber-400"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Tab Body */}
      <div className="kinetix-scroller flex-1 overflow-y-auto p-3">
        {props.activeTab === 'style' && (
          <StyleAndPlaceInspector
            captionStyle={props.captionStyle}
            customFontName={props.customFontName}
            onChange={props.onCaptionStyleChange}
            onUploadCustomFont={props.onUploadCustomFont}
          />
        )}

        {props.activeTab === 'summary' && (
          <SummaryInspector
            hasCaptions={props.hasCaptions}
            summary={props.summary}
            summaryError={props.summaryError}
            viralClips={props.viralClips}
            aiBusy={props.aiBusy}
            onSummarize={props.onSummarize}
            onFindViralClips={props.onFindViralClips}
            onApplyViralClip={props.onApplyViralClip}
            onSeek={props.onSeek}
          />
        )}

        {props.activeTab === 'crop' && (
          <CropAndTrimInspector
            crop={props.crop}
            silenceConfig={props.silenceConfig}
            silencesSavedSec={props.silencesSavedSec}
            onCropChange={props.onCropChange}
            onSilenceConfigChange={props.onSilenceConfigChange}
            onRunSilenceDetection={props.onRunSilenceDetection}
          />
        )}
      </div>
    </aside>
  );
}
