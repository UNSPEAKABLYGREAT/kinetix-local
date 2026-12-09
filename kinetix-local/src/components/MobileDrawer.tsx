import { motion } from 'framer-motion';
import { Captions, Crop, Palette, Sparkles } from 'lucide-react';
import type {
  ByokSettings,
  CaptionSegment,
  CaptionStyle,
  CropConfig,
  MobileDrawerTab,
  SilenceDetectionConfig,
  VideoSummary,
  ViralClipSuggestion,
  WhisperProgress,
} from '../types/studio';
import { StyleAndPlaceInspector } from './StyleAndPlaceInspector';
import { CropAndTrimInspector, SummaryInspector } from './SummaryAndTrimInspector';
import { TranscriptPane, type ScriptMode } from './TranscriptPane';

interface MobileDrawerProps {
  activeTab: MobileDrawerTab;
  onTabChange: (tab: MobileDrawerTab) => void;
  hasVideo: boolean;
  captions: CaptionSegment[];
  currentTime: number;
  byok: ByokSettings;
  whisperProgress: WhisperProgress;
  scriptMode: ScriptMode;
  hasDevanagariDemo: boolean;
  silencesCount: number;
  skipSilences: boolean;
  silencesSavedSec: number;
  aiBusy: boolean;
  captionStyle: CaptionStyle;
  customFontName: string | null;
  crop: CropConfig;
  silenceConfig: SilenceDetectionConfig;
  summary: VideoSummary | null;
  summaryError: string;
  viralClips: ViralClipSuggestion[];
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
  onCaptionStyleChange: (next: CaptionStyle) => void;
  onUploadCustomFont: (file: File) => void;
  onCropChange: (next: CropConfig) => void;
  onSilenceConfigChange: (next: SilenceDetectionConfig) => void;
  onRunSilenceDetection: () => void;
  onSummarize: () => void;
  onFindViralClips: () => void;
  onApplyViralClip: (clip: ViralClipSuggestion) => void;
}

const MOBILE_TABS: Array<{ id: MobileDrawerTab; label: string; icon: typeof Captions }> = [
  { id: 'captions', label: 'Captions', icon: Captions },
  { id: 'style', label: 'Style', icon: Palette },
  { id: 'summary', label: 'Summary', icon: Sparkles },
  { id: 'crop', label: 'Crop', icon: Crop },
];

export function MobileDrawer(props: MobileDrawerProps) {
  return (
    <motion.section
      initial={{ y: 24, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 320, damping: 32 }}
      aria-label="Mobile studio tools drawer"
      className="flex h-full min-h-0 flex-col rounded-t-2xl border-t border-white/[0.1] bg-[#0C0C0F] shadow-[0_-18px_50px_rgba(0,0,0,0.6)]"
    >
      {/* Drag Handle Pill */}
      <div className="flex shrink-0 justify-center pt-1.5 pb-1">
        <span className="h-1 w-9 rounded-full bg-zinc-700" aria-hidden="true" />
      </div>

      {/* Content Area */}
      <div className="flex-1 min-h-0 overflow-hidden">
        {props.activeTab === 'captions' && (
          <TranscriptPane
            hasVideo={props.hasVideo}
            captions={props.captions}
            currentTime={props.currentTime}
            byok={props.byok}
            whisperProgress={props.whisperProgress}
            scriptMode={props.scriptMode}
            hasDevanagariDemo={props.hasDevanagariDemo}
            silencesCount={props.silencesCount}
            skipSilences={props.skipSilences}
            aiBusy={props.aiBusy}
            onToggleScriptMode={props.onToggleScriptMode}
            onLanguageChange={props.onLanguageChange}
            onToggleAutoCaption={props.onToggleAutoCaption}
            onTranscribe={props.onTranscribe}
            onPolishCaptions={props.onPolishCaptions}
            onAutoCutSilences={props.onAutoCutSilences}
            onSeek={props.onSeek}
            onUpdateSegmentText={props.onUpdateSegmentText}
            onDeleteSegment={props.onDeleteSegment}
            onImportSubtitles={props.onImportSubtitles}
            onDownloadSrt={props.onDownloadSrt}
            onDownloadVtt={props.onDownloadVtt}
          />
        )}

        {props.activeTab === 'style' && (
          <div className="kinetix-scroller h-full overflow-y-auto p-3">
            <StyleAndPlaceInspector
              captionStyle={props.captionStyle}
              customFontName={props.customFontName}
              onChange={props.onCaptionStyleChange}
              onUploadCustomFont={props.onUploadCustomFont}
            />
          </div>
        )}

        {props.activeTab === 'summary' && (
          <div className="kinetix-scroller h-full overflow-y-auto p-3">
            <SummaryInspector
              hasCaptions={props.captions.length > 0}
              summary={props.summary}
              summaryError={props.summaryError}
              viralClips={props.viralClips}
              aiBusy={props.aiBusy}
              onSummarize={props.onSummarize}
              onFindViralClips={props.onFindViralClips}
              onApplyViralClip={props.onApplyViralClip}
              onSeek={props.onSeek}
            />
          </div>
        )}

        {props.activeTab === 'crop' && (
          <div className="kinetix-scroller h-full overflow-y-auto p-3">
            <CropAndTrimInspector
              crop={props.crop}
              silenceConfig={props.silenceConfig}
              silencesSavedSec={props.silencesSavedSec}
              onCropChange={props.onCropChange}
              onSilenceConfigChange={props.onSilenceConfigChange}
              onRunSilenceDetection={props.onRunSilenceDetection}
            />
          </div>
        )}
      </div>

      {/* Thumb-Reachable Bottom Tab Navigation */}
      <nav
        role="tablist"
        aria-label="Mobile studio tools"
        className="grid shrink-0 grid-cols-4 border-t border-white/[0.08] bg-[#070708]/95 pb-[env(safe-area-inset-bottom)]"
      >
        {MOBILE_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = props.activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => props.onTabChange(tab.id)}
              className={`relative flex flex-col items-center justify-center gap-0.5 py-2 text-[10px] font-semibold transition ${
                active ? 'text-amber-400' : 'text-zinc-500 hover:text-zinc-300'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="mobile-tab-indicator"
                  className="pointer-events-none absolute top-0 inset-x-4 h-[2px] rounded-full bg-amber-400"
                />
              )}
              <Icon className="h-4 w-4" aria-hidden="true" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>
    </motion.section>
  );
}
