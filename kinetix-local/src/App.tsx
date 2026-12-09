import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import { AdvertStudio } from './components/AdvertStudio';
import { DownloadStorePage } from './components/DownloadStorePage';
import { EngineSettingsDialog } from './components/EngineSettingsDialog';
import { ExportModal } from './components/ExportModal';
import { HeaderBar } from './components/HeaderBar';
import { HeroDropzone } from './components/HeroDropzone';
import { InspectorPane } from './components/InspectorPane';
import { MobileDrawer } from './components/MobileDrawer';
import { ProcessingScan } from './components/ProcessingScan';
import { TranscriptPane, type ScriptMode } from './components/TranscriptPane';
import { VideoStage } from './components/VideoStage';
import {
  DEFAULT_CAPTION_STYLE,
  DEFAULT_CROP,
  DEFAULT_SILENCE_CONFIG,
  HINGLISH_DEMO_SEGMENTS,
} from './data/presets';
import type {
  AspectRatioPreset,
  ByokSettings,
  CaptionSegment,
  CaptionStyle,
  CropConfig,
  DesktopInspectorTab,
  ExportProgress,
  KeepSegment,
  MobileDrawerTab,
  SavedProjectSnapshot,
  SilenceDetectionConfig,
  VideoSummary,
  ViralClipSuggestion,
  WhisperProgress,
} from './types/studio';
import { downloadBlobSmart } from './utils/androidBridge';
import {
  computeWaveformPeaks,
  detectSpeechSegments,
  extractAudioFromMedia,
  getEditedDuration,
} from './utils/audioAnalysis';
import { transcribeWithByokApi } from './utils/byokWhisper';
import { groupWordsIntoSegments, splitTextToWords, toSRT, toVTT, parseSubtitles } from './utils/captions';
import {
  findViralClipsWithGemini,
  polishCaptionsWithGemini,
  transcribeWithGoogleAiStudio,
} from './utils/geminiStudio';
import { generateDemoVideo } from './utils/sampleVideo';
import {
  deleteProjectSnapshot,
  listProjectSnapshots,
  loadByokSettings,
  saveByokSettings,
  saveProjectSnapshot,
} from './utils/storage';
import { summarizeVideoTranscript } from './utils/summarizer';
import { resolveTranscriptionEngine } from './utils/transcriptionRouter';
import { exportEditedVideo } from './utils/videoExporter';

type AppStage = 'drop' | 'scanning' | 'studio' | 'advert' | 'download';

const ASPECT_CYCLE: AspectRatioPreset[] = ['9:16', '1:1', '4:5', '16:9'];

const INITIAL_EXPORT_PROGRESS: ExportProgress = {
  phase: 'preparing',
  progress: 0,
  message: 'Preparing local encoder...',
};

export function App() {
  const [stage, setStage] = useState<AppStage>(() => {
    if (typeof window === 'undefined') return 'drop';
    if (window.location.search.includes('advert=1')) return 'advert';
    if (window.location.search.includes('download=1')) return 'download';
    return 'drop';
  });
  const [scanStageLabel, setScanStageLabel] = useState<string>('');
  const [byok, setByok] = useState<ByokSettings>(() => loadByokSettings());
  const [savedProjects, setSavedProjects] = useState<SavedProjectSnapshot[]>([]);

  // Active loaded clip state
  const [projectId, setProjectId] = useState<string>('');
  const [fileName, setFileName] = useState<string>('clip.mp4');
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [duration, setDuration] = useState<number>(0);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isMuted, setIsMuted] = useState<boolean>(false);

  // Audio, timeline, caption & style state
  const [peaks, setPeaks] = useState<number[]>([]);
  const [keepSegments, setKeepSegments] = useState<KeepSegment[]>([]);
  const [silenceConfig, setSilenceConfig] = useState<SilenceDetectionConfig>(DEFAULT_SILENCE_CONFIG);
  const [skipSilences, setSkipSilences] = useState<boolean>(true);
  const [crop, setCrop] = useState<CropConfig>(DEFAULT_CROP);
  const [captions, setCaptions] = useState<CaptionSegment[]>([]);
  const [captionStyle, setCaptionStyle] = useState<CaptionStyle>(DEFAULT_CAPTION_STYLE);
  const [customFontName, setCustomFontName] = useState<string | null>(null);
  const [scriptMode, setScriptMode] = useState<ScriptMode>('roman');

  // AI & transcription status
  const [whisperProgress, setWhisperProgress] = useState<WhisperProgress>({
    status: 'idle',
    progress: 0,
    message: '',
  });
  const [summary, setSummary] = useState<VideoSummary | null>(null);
  const [summaryError, setSummaryError] = useState<string>('');
  const [viralClips, setViralClips] = useState<ViralClipSuggestion[]>([]);
  const [aiBusy, setAiBusy] = useState<boolean>(false);

  // Panels & modals
  const [desktopTab, setDesktopTab] = useState<DesktopInspectorTab>('style');
  const [mobileTab, setMobileTab] = useState<MobileDrawerTab>('captions');
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [exportOpen, setExportOpen] = useState<boolean>(false);
  const [exportProgress, setExportProgress] = useState<ExportProgress>(INITIAL_EXPORT_PROGRESS);
  const [exportBlob, setExportBlob] = useState<Blob | null>(null);
  const [exportUrl, setExportUrl] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const videoFileRef = useRef<File | null>(null);
  const audioBufferRef = useRef<AudioBuffer | null>(null);
  const samples16kRef = useRef<Float32Array | null>(null);
  const workerRef = useRef<Worker | null>(null);
  const exportAbortRef = useRef<AbortController | null>(null);

  // Load Saved Videos list on mount
  const refreshSavedProjects = useCallback(async () => {
    const items = await listProjectSnapshots();
    setSavedProjects(items);
  }, []);

  useEffect(() => {
    void refreshSavedProjects();
  }, [refreshSavedProjects]);

  // Clean up object URLs & worker on unmount
  useEffect(() => {
    return () => {
      if (videoUrl) URL.revokeObjectURL(videoUrl);
      if (exportUrl) URL.revokeObjectURL(exportUrl);
      workerRef.current?.terminate();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const replaceVideoUrl = useCallback((blob: Blob | null) => {
    setVideoUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return blob ? URL.createObjectURL(blob) : null;
    });
  }, []);

  // Sync saved project snapshot into IndexedDB cleanly while editing in Studio
  useEffect(() => {
    if (stage !== 'studio' || !projectId || duration <= 0) return;

    const timer = window.setTimeout(() => {
      const snapshot: SavedProjectSnapshot = {
        id: projectId,
        fileName,
        duration,
        updatedAt: Date.now(),
        captions,
        keepSegments,
        silenceConfig,
        crop,
        captionStyle,
        skipSilences,
        language: byok.language,
        summary,
        videoBlob: videoFileRef.current ?? undefined,
        videoMimeType: videoFileRef.current?.type,
        videoSizeBytes: videoFileRef.current?.size,
      };
      void saveProjectSnapshot(snapshot).then(() => refreshSavedProjects());
    }, 550);

    return () => window.clearTimeout(timer);
  }, [
    stage,
    projectId,
    fileName,
    duration,
    captions,
    keepSegments,
    silenceConfig,
    crop,
    captionStyle,
    skipSilences,
    byok.language,
    summary,
    refreshSavedProjects,
  ]);

  const runWhisperWorker = useCallback(
    (
      samples16k: Float32Array,
      clipDuration: number,
      settingsSnapshot: ByokSettings
    ): Promise<CaptionSegment[]> => {
      return new Promise((resolve, reject) => {
        if (!workerRef.current) {
          workerRef.current = new Worker(
            new URL('./workers/whisper.worker.ts', import.meta.url),
            { type: 'module' }
          );
        }
        const worker = workerRef.current;

        const cleanup = () => {
          worker.removeEventListener('message', handleMessage);
          worker.removeEventListener('error', handleError);
          worker.removeEventListener('messageerror', handleMsgError);
        };

        const handleError = (err: ErrorEvent) => {
          cleanup();
          const msg = err.message || 'Offline speech worker failed to initialize.';
          setWhisperProgress({ status: 'error', progress: 0, message: msg });
          reject(new Error(msg));
        };

        const handleMsgError = () => {
          cleanup();
          const msg = 'Speech worker returned an unreadable message.';
          setWhisperProgress({ status: 'error', progress: 0, message: msg });
          reject(new Error(msg));
        };

        const handleMessage = (event: MessageEvent) => {
          const msg = event.data as {
            type: string;
            status?: WhisperProgress['status'];
            progress?: number;
            message?: string;
            text?: string;
            chunks?: Array<{ text: string; timestamp: [number, number | null] }>;
          };

          if (msg.type === 'progress') {
            setWhisperProgress({
              status: msg.status ?? 'transcribing',
              progress: msg.progress ?? 0.35,
              message: msg.message ?? 'Processing offline speech...',
            });
          } else if (msg.type === 'result') {
            cleanup();
            const chunks = (msg.chunks ?? []).filter((c) => c.text && c.text.trim().length > 0);
            const safeMaxDur = clipDuration > 0 ? clipDuration : 3600;
            let segments: CaptionSegment[] = [];

            if (chunks.length > 0) {
              const hasMultiWordChunks = chunks.some(
                (c) => splitTextToWords(c.text, 0, 1).length > 1
              );
              if (hasMultiWordChunks) {
                const allWords = chunks.flatMap((c, idx) => {
                  const start = Math.max(0, Math.min(safeMaxDur - 0.05, c.timestamp?.[0] ?? 0));
                  const fallbackNext = chunks[idx + 1]?.timestamp?.[0] ?? safeMaxDur;
                  const rawEnd = c.timestamp?.[1] ?? fallbackNext;
                  const end = Math.min(safeMaxDur, Math.max(start + 0.15, rawEnd));
                  return splitTextToWords(c.text, start, end, `w-${idx}`);
                });
                segments = groupWordsIntoSegments(allWords);
              } else {
                const words = chunks.map((c) => {
                  const start = Math.max(0, Math.min(safeMaxDur - 0.05, c.timestamp?.[0] ?? 0));
                  const rawEnd = c.timestamp?.[1] ?? start + 0.35;
                  const end = Math.min(safeMaxDur, Math.max(start + 0.15, rawEnd));
                  return { text: c.text, start, end };
                });
                segments = groupWordsIntoSegments(words);
              }
            } else if (msg.text) {
              segments = groupWordsIntoSegments(
                splitTextToWords(msg.text, 0, Math.max(0.4, safeMaxDur))
              );
            }

            setWhisperProgress({
              status: 'ready',
              progress: 1,
              message: `Synced ${segments.length} caption segments`,
            });
            resolve(segments);
          } else if (msg.type === 'error') {
            cleanup();
            const errMsg = msg.message || 'Offline speech recognition failed.';
            setWhisperProgress({ status: 'error', progress: 0, message: errMsg });
            reject(new Error(errMsg));
          }
        };

        worker.addEventListener('message', handleMessage);
        worker.addEventListener('error', handleError);
        worker.addEventListener('messageerror', handleMsgError);
        worker.postMessage({
          type: 'transcribe',
          audio: samples16k,
          modelId: settingsSnapshot.localModelId,
          useWebGpu: settingsSnapshot.preferredEngine === 'local-webgpu',
          language: settingsSnapshot.language,
        });
      });
    },
    []
  );

  const runTranscription = useCallback(
    async (
      samplesOverride?: Float32Array,
      settingsOverride?: ByokSettings,
      isAuto = false,
      durationOverride?: number
    ) => {
      const samples = samplesOverride ?? samples16kRef.current;
      const activeSettings = settingsOverride ?? byok;
      const clipDuration = durationOverride ?? duration;
      if (!samples) return;

      const resolved = resolveTranscriptionEngine(activeSettings, isAuto);
      try {
        setWhisperProgress({
          status: 'transcribing',
          progress: 0.12,
          message: resolved.reason || 'Transcribing speech privately...',
        });

        let nextCaptions: CaptionSegment[] = [];
        if (resolved.engine === 'byok-gemini') {
          nextCaptions = await transcribeWithGoogleAiStudio({
            apiKey: activeSettings.geminiApiKey,
            samples16k: samples,
            language: activeSettings.language,
          });
        } else if (resolved.engine === 'byok-groq' || resolved.engine === 'byok-openai') {
          nextCaptions = await transcribeWithByokApi({
            provider: resolved.engine === 'byok-groq' ? 'groq' : 'openai',
            apiKey:
              resolved.engine === 'byok-groq'
                ? activeSettings.groqApiKey
                : activeSettings.openaiApiKey,
            samples16k: samples,
            language: activeSettings.language,
          });
        } else {
          nextCaptions = await runWhisperWorker(samples, clipDuration, activeSettings);
        }

        setCaptions(nextCaptions);
        setWhisperProgress({
          status: 'ready',
          progress: 1,
          message: `Synced ${nextCaptions.length} caption segments`,
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Transcription failed';
        setWhisperProgress({ status: 'error', progress: 0, message: msg });
      }
    },
    [byok, duration, runWhisperWorker]
  );

  const ingestVideoFile = useCallback(
    async (
      file: File,
      options?: {
        initialCaptions?: CaptionSegment[];
        skipAutoTranscribe?: boolean;
        existingProject?: SavedProjectSnapshot;
      }
    ) => {
      setStage('scanning');
      setScanStageLabel('Decoding local audio & video buffers...');
      setFileName(file.name);
      setSummaryError('');
      setViralClips([]);
      setIsPlaying(false);
      setCurrentTime(0);
      videoFileRef.current = file;
      replaceVideoUrl(file);

      const newId =
        options?.existingProject?.id ||
        `proj-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setProjectId(newId);

      try {
        const decoded = await extractAudioFromMedia(file);
        audioBufferRef.current = decoded.audioBuffer;
        samples16kRef.current = decoded.samples16k;
        setDuration(decoded.duration);
        setScanStageLabel('Mapping audio peaks & detecting silent pauses...');
        setPeaks(await computeWaveformPeaks(decoded.samples16k, 160));

        if (options?.existingProject) {
          setKeepSegments(options.existingProject.keepSegments);
          setSilenceConfig(options.existingProject.silenceConfig);
          setCrop(options.existingProject.crop);
          setCaptionStyle(options.existingProject.captionStyle);
          setSkipSilences(options.existingProject.skipSilences);
          setCaptions(options.existingProject.captions);
          setSummary(options.existingProject.summary ?? null);
          setWhisperProgress({ status: 'idle', progress: 0, message: '' });
          setStage('studio');
          return;
        }

        const segs = await detectSpeechSegments(decoded.samples16k, decoded.sampleRate, silenceConfig);
        setKeepSegments(segs);
        setSummary(null);
        setScriptMode('roman');

        const presetCaptions = options?.initialCaptions ?? [];
        setCaptions(presetCaptions);
        setStage('studio');

        if (!options?.skipAutoTranscribe && presetCaptions.length === 0 && byok.autoCaptionOnLoad) {
          void runTranscription(decoded.samples16k, byok, true, decoded.duration);
        } else if (presetCaptions.length > 0) {
          setWhisperProgress({
            status: 'ready',
            progress: 1,
            message: `Synced ${presetCaptions.length} caption segments`,
          });
        } else {
          setWhisperProgress({ status: 'idle', progress: 0, message: '' });
        }
      } catch (err) {
        // Fallback gently to clean studio if browser cannot decode audio track on rare container
        setDuration(options?.existingProject?.duration ?? 5);
        setPeaks([]);
        setKeepSegments(options?.existingProject?.keepSegments ?? []);
        setCaptions(options?.initialCaptions ?? options?.existingProject?.captions ?? []);
        setWhisperProgress({
          status: 'error',
          progress: 0,
          message:
            err instanceof Error
              ? err.message
              : 'Could not decode audio track; import .SRT/.VTT or try MP4/WebM.',
        });
        setStage('studio');
      }
    },
    [byok, replaceVideoUrl, runTranscription, silenceConfig]
  );

  const handleLoadRealSample = useCallback(async () => {
    setStage('scanning');
    setFileName('sample-speech.mp4');
    setScanStageLabel('Loading bundled 82s real speech sample offline...');
    try {
      const res = await fetch('/samples/sample-speech.mp4');
      if (!res.ok) throw new Error('Sample video unavailable.');
      const blob = await res.blob();
      const file = new File([blob], 'sample-speech.mp4', { type: blob.type || 'video/mp4' });
      await ingestVideoFile(file);
    } catch (err) {
      setStage('drop');
      setWhisperProgress({
        status: 'error',
        progress: 0,
        message: err instanceof Error ? err.message : 'Failed to load sample video',
      });
    }
  }, [ingestVideoFile]);

  const handleLoadQuickDemo = useCallback(async () => {
    setStage('scanning');
    setFileName('demo-creator-clip.webm');
    setScanStageLabel('Synthesizing local 5s Hinglish creator demo...');
    try {
      const { file } = await generateDemoVideo();
      await ingestVideoFile(file, {
        initialCaptions: HINGLISH_DEMO_SEGMENTS,
        skipAutoTranscribe: true,
      });
    } catch {
      setStage('drop');
    }
  }, [ingestVideoFile]);

  const handleOpenSavedProject = useCallback(
    async (project: SavedProjectSnapshot) => {
      if (project.language && project.language !== byok.language) {
        const nextSettings = { ...byok, language: project.language };
        setByok(nextSettings);
        saveByokSettings(nextSettings);
      }

      if (project.videoBlob) {
        const file = new File([project.videoBlob], project.fileName, {
          type: project.videoMimeType || project.videoBlob.type || 'video/mp4',
        });
        await ingestVideoFile(file, { existingProject: project, skipAutoTranscribe: true });
        return;
      }

      // Restore metadata + captions + style + summary cleanly and prompt to attach video
      videoFileRef.current = null;
      replaceVideoUrl(null);
      setProjectId(project.id);
      setFileName(project.fileName);
      setDuration(project.duration);
      setCurrentTime(0);
      setKeepSegments(project.keepSegments);
      setSilenceConfig(project.silenceConfig);
      setCrop(project.crop);
      setCaptionStyle(project.captionStyle);
      setSkipSilences(project.skipSilences);
      setCaptions(project.captions);
      setSummary(project.summary ?? null);
      setPeaks([]);
      setStage('studio');
    },
    [byok, ingestVideoFile, replaceVideoUrl]
  );

  const handleDeleteSavedProject = useCallback(
    async (id: string) => {
      await deleteProjectSnapshot(id);
      await refreshSavedProjects();
    },
    [refreshSavedProjects]
  );

  const handleAttachReplacementFile = useCallback(
    async (file: File) => {
      const currentSnapshot: SavedProjectSnapshot = {
        id: projectId || `proj-${Date.now()}`,
        fileName: file.name,
        duration,
        updatedAt: Date.now(),
        captions,
        keepSegments,
        silenceConfig,
        crop,
        captionStyle,
        skipSilences,
        language: byok.language,
        summary,
      };
      await ingestVideoFile(file, { existingProject: currentSnapshot, skipAutoTranscribe: true });
    },
    [
      byok.language,
      captionStyle,
      captions,
      crop,
      duration,
      ingestVideoFile,
      keepSegments,
      projectId,
      silenceConfig,
      skipSilences,
      summary,
    ]
  );

  // Video playback handlers & silence skipping
  const handleTogglePlay = useCallback(() => {
    const v = videoRef.current;
    if (!v || !videoUrl) return;
    if (v.paused) {
      void v.play().then(() => setIsPlaying(true)).catch(() => setIsPlaying(false));
    } else {
      v.pause();
      setIsPlaying(false);
    }
  }, [videoUrl]);

  const handleSeek = useCallback((timeSec: number) => {
    const clamped = Math.max(0, Math.min(duration || timeSec, timeSec));
    setCurrentTime(clamped);
    if (videoRef.current) {
      videoRef.current.currentTime = clamped;
    }
  }, [duration]);

  const handleTimeUpdate = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    const t = v.currentTime;
    if (skipSilences && keepSegments.length > 0 && !v.paused) {
      const enabled = keepSegments.filter((s) => s.enabled);
      const inside = enabled.some((s) => t >= s.start - 0.03 && t <= s.end + 0.03);
      if (!inside && enabled.length > 0) {
        const nextSeg = enabled.find((s) => s.start > t);
        if (nextSeg) {
          v.currentTime = nextSeg.start;
          setCurrentTime(nextSeg.start);
          return;
        }
        v.pause();
        setIsPlaying(false);
      }
    }
    setCurrentTime(t);
  }, [keepSegments, skipSilences]);

  const handleRunSilenceDetection = useCallback(async () => {
    const samples = samples16kRef.current;
    if (!samples) {
      setSkipSilences((s) => !s);
      return;
    }
    const nextSegs = await detectSpeechSegments(samples, 16000, silenceConfig);
    setKeepSegments(nextSegs);
    setSkipSilences(true);
  }, [silenceConfig]);

  const handleUpdateSegmentText = useCallback((segmentId: string, nextText: string) => {
    setCaptions((prev) =>
      prev.map((seg) =>
        seg.id === segmentId
          ? {
              ...seg,
              text: nextText,
              words: splitTextToWords(nextText, seg.start, seg.end, seg.id),
            }
          : seg
      )
    );
  }, []);

  const handleDeleteSegment = useCallback((segmentId: string) => {
    setCaptions((prev) => prev.filter((s) => s.id !== segmentId));
  }, []);

  const handleImportSubtitles = useCallback(async (file: File) => {
    const txt = await file.text();
    const parsed = parseSubtitles(txt);
    if (parsed.length > 0) {
      setCaptions(parsed);
      setWhisperProgress({
        status: 'ready',
        progress: 1,
        message: `Imported ${parsed.length} caption segments from ${file.name}`,
      });
    }
  }, []);

  const handleDownloadSrt = useCallback(() => {
    const effective =
      scriptMode === 'devanagari'
        ? captions.map((s) => ({
            ...s,
            text: s.words.map((w) => w.devanagariText || w.text).join(' '),
            words: s.words.map((w) => ({ ...w, text: w.devanagariText || w.text })),
          }))
        : captions;
    const blob = new Blob([toSRT(effective)], { type: 'text/plain;charset=utf-8' });
    const base = fileName.replace(/\.[^.]+$/, '') || 'kinetix-captions';
    void downloadBlobSmart(blob, `${base}.srt`, 'text/plain;charset=utf-8');
  }, [captions, fileName, scriptMode]);

  const handleDownloadVtt = useCallback(() => {
    const effective =
      scriptMode === 'devanagari'
        ? captions.map((s) => ({
            ...s,
            text: s.words.map((w) => w.devanagariText || w.text).join(' '),
            words: s.words.map((w) => ({ ...w, text: w.devanagariText || w.text })),
          }))
        : captions;
    const blob = new Blob([toVTT(effective)], { type: 'text/vtt;charset=utf-8' });
    const base = fileName.replace(/\.[^.]+$/, '') || 'kinetix-captions';
    void downloadBlobSmart(blob, `${base}.vtt`, 'text/vtt;charset=utf-8');
  }, [captions, fileName, scriptMode]);

  const handleUploadCustomFont = useCallback(async (file: File) => {
    const family = `CustomFont-${Date.now()}`;
    const url = URL.createObjectURL(file);
    try {
      const face = new FontFace(family, `url(${url})`);
      await face.load();
      document.fonts.add(face);
      setCustomFontName(file.name.replace(/\.[^.]+$/, ''));
      setCaptionStyle((prev) => ({
        ...prev,
        fontFamily: `"${family}", sans-serif`,
      }));
    } catch {
      URL.revokeObjectURL(url);
    }
  }, []);

  const handlePolishCaptions = useCallback(async () => {
    if (captions.length === 0) return;
    setAiBusy(true);
    try {
      if (byok.geminiApiKey.trim()) {
        const polished = await polishCaptionsWithGemini({
          apiKey: byok.geminiApiKey,
          captions,
        });
        setCaptions(polished);
      } else {
        // Offline punctuation & capitalization cleanup
        setCaptions((prev) =>
          prev.map((seg) => {
            const clean = seg.text.replace(/\s+/g, ' ').trim();
            if (!clean) return seg;
            const capitalized = clean.charAt(0).toUpperCase() + clean.slice(1);
            const punctuated = /[.!?।]$/.test(capitalized) ? capitalized : `${capitalized}.`;
            return {
              ...seg,
              text: punctuated,
              words: splitTextToWords(punctuated, seg.start, seg.end, seg.id),
            };
          })
        );
      }
    } catch (err) {
      setSummaryError(err instanceof Error ? err.message : 'Failed to polish captions');
    } finally {
      setAiBusy(false);
    }
  }, [byok.geminiApiKey, captions]);

  const handleSummarize = useCallback(async () => {
    if (captions.length === 0) return;
    setAiBusy(true);
    setSummaryError('');
    try {
      const next = await summarizeVideoTranscript({
        apiKey: byok.geminiApiKey,
        captions,
        duration,
        samples16k: samples16kRef.current,
      });
      setSummary(next);
    } catch (err) {
      setSummaryError(err instanceof Error ? err.message : 'Failed to summarize captions');
    } finally {
      setAiBusy(false);
    }
  }, [byok.geminiApiKey, captions, duration, fileName]);

  const handleFindViralClips = useCallback(async () => {
    if (captions.length === 0) return;
    setAiBusy(true);
    try {
      if (byok.geminiApiKey.trim()) {
        const clips = await findViralClipsWithGemini({
          apiKey: byok.geminiApiKey,
          captions,
          duration,
        });
        setViralClips(clips);
      } else {
        // Offline heuristic punchy moment extractor from caption segments
        const ranked = captions
          .map((seg, i) => {
            const len = Math.max(0.5, seg.end - seg.start);
            const wps = seg.words.length / len;
            const score = Math.min(98, Math.max(68, Math.round(70 + wps * 7)));
            return {
              id: `local-clip-${i}`,
              title: `Highlight #${i + 1}`,
              hook: seg.text,
              start: seg.start,
              end: Math.min(duration, seg.end + 1.5),
              score,
              reason: `${seg.words.length} words • ${wps.toFixed(1)} words/sec energy`,
            };
          })
          .sort((a, b) => b.score - a.score)
          .slice(0, 3);
        setViralClips(ranked);
      }
    } catch (err) {
      setSummaryError(err instanceof Error ? err.message : 'Could not analyze clips');
    } finally {
      setAiBusy(false);
    }
  }, [byok.geminiApiKey, captions, duration]);

  const handleExport = useCallback(async () => {
    const file = videoFileRef.current;
    if (!file || !videoUrl) return;

    exportAbortRef.current?.abort();
    const controller = new AbortController();
    exportAbortRef.current = controller;

    if (exportUrl) {
      URL.revokeObjectURL(exportUrl);
      setExportUrl(null);
    }
    setExportBlob(null);
    setExportProgress(INITIAL_EXPORT_PROGRESS);
    setExportOpen(true);

    // Pause playback while encoding to preserve GPU/CPU resources
    if (videoRef.current && !videoRef.current.paused) {
      videoRef.current.pause();
      setIsPlaying(false);
    }

    const effectiveCaptions =
      scriptMode === 'devanagari'
        ? captions.map((seg) => ({
            ...seg,
            words: seg.words.map((w) => ({ ...w, text: w.devanagariText || w.text })),
          }))
        : captions;

    try {
      const result = await exportEditedVideo({
        videoUrl,
        audioBuffer: audioBufferRef.current,
        duration: duration || 5,
        captions: effectiveCaptions,
        keepSegments,
        skipSilences,
        crop,
        captionStyle,
        onProgress: setExportProgress,
        signal: controller.signal,
      });
      const url = URL.createObjectURL(result.blob);
      setExportBlob(result.blob);
      setExportUrl(url);
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        setExportProgress({
          phase: 'error',
          progress: 0,
          message: err instanceof Error ? err.message : 'Export failed on this browser.',
        });
      }
    }
  }, [captionStyle, captions, crop, duration, exportUrl, keepSegments, scriptMode, skipSilences, videoUrl]);

  // Global keyboard shortcuts (Space to play/pause, Ctrl/Cmd + E to export)
  useEffect(() => {
    if (stage !== 'studio') return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.code === 'Space') {
        e.preventDefault();
        handleTogglePlay();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'e') {
        e.preventDefault();
        void handleExport();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleExport, handleTogglePlay, stage]);

  const hasDevanagariDemo = useMemo(
    () => captions.some((s) => s.words.some((w) => Boolean(w.devanagariText))),
    [captions]
  );

  const silencesSavedSec = useMemo(() => {
    if (duration <= 0) return 0;
    return Math.max(0, duration - getEditedDuration(keepSegments, duration));
  }, [duration, keepSegments]);

  const exportExt = exportBlob?.type.includes('webm') ? 'webm' : 'mp4';
  const exportFilename = `${fileName.replace(/\.[^.]+$/, '') || 'kinetix-clip'}-captioned.${exportExt}`;

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-[#070708] text-zinc-100">
      {/* Hidden synchronized video element powering Studio Canvas rendering */}
      {videoUrl && (
        <video
          ref={videoRef}
          src={videoUrl}
          playsInline
          preload="auto"
          muted={isMuted}
          onTimeUpdate={handleTimeUpdate}
          onLoadedMetadata={() => {
            if (videoRef.current && videoRef.current.duration > 0) {
              setDuration(videoRef.current.duration);
            }
          }}
          onEnded={() => setIsPlaying(false)}
          className="sr-only"
          aria-hidden="true"
        />
      )}

      {stage !== 'drop' && stage !== 'advert' && stage !== 'download' && (
        <HeaderBar
          hasVideo={Boolean(videoUrl)}
          savedCount={savedProjects.length}
          settings={byok}
          aspectRatio={crop.aspectRatio}
          onModelChange={(localModelId) => {
            const next = { ...byok, localModelId };
            setByok(next);
            saveByokSettings(next);
          }}
          onCycleAspect={() => {
            const idx = ASPECT_CYCLE.indexOf(crop.aspectRatio);
            const nextRatio = ASPECT_CYCLE[(idx + 1) % ASPECT_CYCLE.length];
            setCrop({ ...crop, aspectRatio: nextRatio });
          }}
          onOpenSettings={() => setSettingsOpen(true)}
          onExport={() => void handleExport()}
          onOpenHome={() => {
            if (videoRef.current && !videoRef.current.paused) {
              videoRef.current.pause();
            }
            setIsPlaying(false);
            setStage('drop');
          }}
        />
      )}

      <AnimatePresence mode="wait">
        {stage === 'drop' && (
          <HeroDropzone
            key="drop"
            savedProjects={savedProjects}
            onSelectFile={(f) => void ingestVideoFile(f)}
            onLoadRealSample={() => void handleLoadRealSample()}
            onLoadQuickDemo={() => void handleLoadQuickDemo()}
            onOpenSavedProject={(proj) => void handleOpenSavedProject(proj)}
            onDeleteSavedProject={(id) => void handleDeleteSavedProject(id)}
            onOpenSettings={() => setSettingsOpen(true)}
            onOpenAdvert={() => setStage('advert')}
            onOpenDownload={() => setStage('download')}
          />
        )}

        {stage === 'download' && (
          <DownloadStorePage
            key="download"
            onBackStudio={() => {
              if (window.location.search.includes('download=')) {
                window.history.replaceState({}, '', window.location.pathname);
              }
              setStage('drop');
            }}
          />
        )}

        {stage === 'advert' && (
          <AdvertStudio
            key="advert"
            onBackHome={() => {
              if (window.location.search.includes('advert=')) {
                window.history.replaceState({}, '', window.location.pathname);
              }
              setStage('drop');
            }}
          />
        )}

        {stage === 'scanning' && (
          <ProcessingScan key="scanning" fileName={fileName} stageLabel={scanStageLabel} />
        )}
      </AnimatePresence>

      {stage === 'studio' && (
        <>
          {/* DESKTOP 3-PANE STUDIO (>= 1024px) */}
          <main className="hidden lg:grid flex-1 min-h-0 grid-cols-[340px_1fr_320px] overflow-hidden">
            <section
              aria-label="Transcript and Timing Editor"
              className="min-h-0 border-r border-white/[0.08] overflow-hidden"
            >
              <TranscriptPane
                hasVideo={Boolean(videoUrl)}
                captions={captions}
                currentTime={currentTime}
                byok={byok}
                whisperProgress={whisperProgress}
                scriptMode={scriptMode}
                hasDevanagariDemo={hasDevanagariDemo}
                silencesCount={Math.max(0, keepSegments.length - 1)}
                skipSilences={skipSilences}
                aiBusy={aiBusy}
                onToggleScriptMode={setScriptMode}
                onLanguageChange={(language) => {
                  const next = { ...byok, language };
                  setByok(next);
                  saveByokSettings(next);
                }}
                onToggleAutoCaption={(autoCaptionOnLoad) => {
                  const next = { ...byok, autoCaptionOnLoad };
                  setByok(next);
                  saveByokSettings(next);
                }}
                onTranscribe={() => void runTranscription()}
                onPolishCaptions={() => void handlePolishCaptions()}
                onAutoCutSilences={() => setSkipSilences((s) => !s)}
                onSeek={handleSeek}
                onUpdateSegmentText={handleUpdateSegmentText}
                onDeleteSegment={handleDeleteSegment}
                onImportSubtitles={(f) => void handleImportSubtitles(f)}
                onDownloadSrt={handleDownloadSrt}
                onDownloadVtt={handleDownloadVtt}
              />
            </section>

            <section
              aria-label="Video Preview Stage"
              className="min-h-0 overflow-hidden bg-[#070708] p-3"
            >
              <VideoStage
                videoRef={videoRef}
                videoUrl={videoUrl}
                fileName={fileName}
                duration={duration}
                currentTime={currentTime}
                isPlaying={isPlaying}
                isMuted={isMuted}
                skipSilences={skipSilences}
                keepSegments={keepSegments}
                peaks={peaks}
                crop={crop}
                captions={captions}
                captionStyle={captionStyle}
                scriptMode={scriptMode}
                onTogglePlay={handleTogglePlay}
                onToggleMute={() => setIsMuted((m) => !m)}
                onToggleSkipSilences={() => setSkipSilences((s) => !s)}
                onSeek={handleSeek}
                onToggleSegment={(segId) =>
                  setKeepSegments((prev) =>
                    prev.map((s) => (s.id === segId ? { ...s, enabled: !s.enabled } : s))
                  )
                }
                onEnableAllSegments={() =>
                  setKeepSegments((prev) => prev.map((s) => ({ ...s, enabled: true })))
                }
                onCropChange={setCrop}
                onCaptionStyleChange={setCaptionStyle}
                onResetPlacement={() => {
                  setCrop((c) => ({ ...c, panX: 0, panY: 0, zoom: 1 }));
                  setCaptionStyle((s) => ({ ...s, positionXPercent: 50, positionYPercent: 78 }));
                }}
                onAttachReplacementFile={(f) => void handleAttachReplacementFile(f)}
              />
            </section>

            <InspectorPane
              activeTab={desktopTab}
              onTabChange={setDesktopTab}
              hasCaptions={captions.length > 0}
              captionStyle={captionStyle}
              customFontName={customFontName}
              crop={crop}
              silenceConfig={silenceConfig}
              silencesSavedSec={silencesSavedSec}
              summary={summary}
              summaryError={summaryError}
              viralClips={viralClips}
              aiBusy={aiBusy}
              onCaptionStyleChange={setCaptionStyle}
              onUploadCustomFont={(f) => void handleUploadCustomFont(f)}
              onCropChange={setCrop}
              onSilenceConfigChange={setSilenceConfig}
              onRunSilenceDetection={() => void handleRunSilenceDetection()}
              onSummarize={() => void handleSummarize()}
              onFindViralClips={() => void handleFindViralClips()}
              onApplyViralClip={(clip) => {
                handleSeek(clip.start);
                if (videoRef.current?.paused) handleTogglePlay();
              }}
              onSeek={handleSeek}
            />
          </main>

          {/* MOBILE 55% / 45% STUDIO (< 1024px) */}
          <main className="flex lg:hidden flex-1 min-h-0 flex-col overflow-hidden bg-[#070708]">
            <section aria-label="Mobile video preview" className="h-[55%] min-h-0 p-2">
              <VideoStage
                videoRef={videoRef}
                videoUrl={videoUrl}
                fileName={fileName}
                duration={duration}
                currentTime={currentTime}
                isPlaying={isPlaying}
                isMuted={isMuted}
                skipSilences={skipSilences}
                keepSegments={keepSegments}
                peaks={peaks}
                crop={crop}
                captions={captions}
                captionStyle={captionStyle}
                scriptMode={scriptMode}
                isMobileLayout
                onTogglePlay={handleTogglePlay}
                onToggleMute={() => setIsMuted((m) => !m)}
                onToggleSkipSilences={() => setSkipSilences((s) => !s)}
                onSeek={handleSeek}
                onToggleSegment={(segId) =>
                  setKeepSegments((prev) =>
                    prev.map((s) => (s.id === segId ? { ...s, enabled: !s.enabled } : s))
                  )
                }
                onEnableAllSegments={() =>
                  setKeepSegments((prev) => prev.map((s) => ({ ...s, enabled: true })))
                }
                onCropChange={setCrop}
                onCaptionStyleChange={setCaptionStyle}
                onResetPlacement={() => {
                  setCrop((c) => ({ ...c, panX: 0, panY: 0, zoom: 1 }));
                  setCaptionStyle((s) => ({ ...s, positionXPercent: 50, positionYPercent: 78 }));
                }}
                onAttachReplacementFile={(f) => void handleAttachReplacementFile(f)}
              />
            </section>

            <div className="h-[45%] min-h-0">
              <MobileDrawer
                activeTab={mobileTab}
                onTabChange={setMobileTab}
                hasVideo={Boolean(videoUrl)}
                captions={captions}
                currentTime={currentTime}
                byok={byok}
                whisperProgress={whisperProgress}
                scriptMode={scriptMode}
                hasDevanagariDemo={hasDevanagariDemo}
                silencesCount={Math.max(0, keepSegments.length - 1)}
                skipSilences={skipSilences}
                silencesSavedSec={silencesSavedSec}
                aiBusy={aiBusy}
                captionStyle={captionStyle}
                customFontName={customFontName}
                crop={crop}
                silenceConfig={silenceConfig}
                summary={summary}
                summaryError={summaryError}
                viralClips={viralClips}
                onToggleScriptMode={setScriptMode}
                onLanguageChange={(language) => {
                  const next = { ...byok, language };
                  setByok(next);
                  saveByokSettings(next);
                }}
                onToggleAutoCaption={(autoCaptionOnLoad) => {
                  const next = { ...byok, autoCaptionOnLoad };
                  setByok(next);
                  saveByokSettings(next);
                }}
                onTranscribe={() => void runTranscription()}
                onPolishCaptions={() => void handlePolishCaptions()}
                onAutoCutSilences={() => setSkipSilences((s) => !s)}
                onSeek={handleSeek}
                onUpdateSegmentText={handleUpdateSegmentText}
                onDeleteSegment={handleDeleteSegment}
                onImportSubtitles={(f) => void handleImportSubtitles(f)}
                onDownloadSrt={handleDownloadSrt}
                onDownloadVtt={handleDownloadVtt}
                onCaptionStyleChange={setCaptionStyle}
                onUploadCustomFont={(f) => void handleUploadCustomFont(f)}
                onCropChange={setCrop}
                onSilenceConfigChange={setSilenceConfig}
                onRunSilenceDetection={() => void handleRunSilenceDetection()}
                onSummarize={() => void handleSummarize()}
                onFindViralClips={() => void handleFindViralClips()}
                onApplyViralClip={(clip) => {
                  handleSeek(clip.start);
                  if (videoRef.current?.paused) handleTogglePlay();
                }}
              />
            </div>
          </main>
        </>
      )}

      <EngineSettingsDialog
        open={settingsOpen}
        settings={byok}
        onSave={(next) => {
          setByok(next);
          saveByokSettings(next);
        }}
        onClose={() => setSettingsOpen(false)}
      />

      <ExportModal
        open={exportOpen}
        progress={exportProgress}
        exportBlob={exportBlob}
        downloadUrl={exportUrl}
        downloadFilename={exportFilename}
        onCancel={() => {
          exportAbortRef.current?.abort();
          setExportOpen(false);
        }}
        onClose={() => setExportOpen(false)}
      />
    </div>
  );
}

export default App;
