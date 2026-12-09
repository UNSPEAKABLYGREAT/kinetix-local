import { env, pipeline } from '@huggingface/transformers';
import ortJsepMjsUrl from '../../node_modules/@huggingface/transformers/dist/ort-wasm-simd-threaded.jsep.mjs?url';
import ortJsepWasmUrl from '../../node_modules/@huggingface/transformers/dist/ort-wasm-simd-threaded.jsep.wasm?url';

// Prefer locally bundled models (/models/) and bundled ONNX Runtime assets
// so both the website and the Android APK run 100% offline out of the box.
env.localModelPath = '/models/';
env.allowLocalModels = true;
env.allowRemoteModels = false;
env.useBrowserCache = false;

async function ensureLocalWasmRuntime(): Promise<void> {
  const wasmCfg = env.backends?.onnx?.wasm;
  if (!wasmCfg) return;
  wasmCfg.wasmPaths = {
    mjs: ortJsepMjsUrl,
    wasm: ortJsepWasmUrl,
  };
  if (wasmCfg.wasmBinary) return;
  try {
    const res = await fetch(ortJsepWasmUrl);
    if (res.ok) {
      wasmCfg.wasmBinary = await res.arrayBuffer();
    }
  } catch {
    // Fallback to wasmPaths resolution if arrayBuffer preload is unavailable
  }
}

interface WorkerTranscribeRequest {
  type: 'transcribe' | 'preload';
  audio?: Float32Array;
  modelId: string;
  useWebGpu: boolean;
  language: string;
}

interface PipelineChunk {
  text: string;
  timestamp: [number, number | null];
}

interface PipelineResult {
  text?: string;
  chunks?: PipelineChunk[];
}

let cachedKey = '';
let cachedPipeline: ((audio: Float32Array, opts: Record<string, unknown>) => Promise<PipelineResult>) | null = null;

async function hasWebGpuAdapter(): Promise<boolean> {
  try {
    const nav = self.navigator as Navigator & { gpu?: { requestAdapter: () => Promise<unknown | null> } };
    if (!nav?.gpu) return false;
    const adapter = await nav.gpu.requestAdapter();
    return Boolean(adapter);
  } catch {
    return false;
  }
}

async function ensurePipeline(modelId: string, useWebGpu: boolean) {
  await ensureLocalWasmRuntime();
  // Locally bundled Xenova/* models are q8 (_quantized.onnx), which run fast on WASM SIMD
  // and avoid WebGPU integer-quantization stalls on desktop & Android WebView.
  const isLocalQuantized = modelId.startsWith('Xenova/');
  env.allowRemoteModels = !isLocalQuantized;
  env.useBrowserCache = !isLocalQuantized;
  const webgpuAvailable = !isLocalQuantized && useWebGpu ? await hasWebGpuAdapter() : false;
  const device = webgpuAvailable ? 'webgpu' : 'wasm';
  const key = `${modelId}::${device}`;

  if (cachedPipeline && cachedKey === key) {
    return { asr: cachedPipeline, device };
  }

  self.postMessage({
    type: 'progress',
    status: 'downloading',
    progress: 0.08,
    message: 'Loading offline speech model...',
  });

  // Use q8 (_quantized.onnx) for locally bundled Xenova models so zero remote fetch is needed
  const dtype = modelId.startsWith('Xenova/')
    ? 'q8'
    : device === 'webgpu'
    ? { encoder_model: 'fp32', decoder_model_merged: 'q4' }
    : 'q8';

  const asr = await pipeline('automatic-speech-recognition', modelId, {
    device,
    dtype: dtype as 'q8',
    progress_callback: (info: { status?: string; progress?: number; file?: string }) => {
      if (info.status === 'progress' && typeof info.progress === 'number') {
        self.postMessage({
          type: 'progress',
          status: 'downloading',
          progress: Math.min(0.95, info.progress / 100),
          message: `Preparing offline speech (${Math.round(info.progress)}%)...`,
        });
      } else if (info.status === 'done' && info.file) {
        self.postMessage({
          type: 'progress',
          status: 'downloading',
          progress: 0.45,
          message: 'Warming up speech engine...',
        });
      }
    },
  });

  cachedPipeline = asr as unknown as (
    audio: Float32Array,
    opts: Record<string, unknown>
  ) => Promise<PipelineResult>;
  cachedKey = key;
  return { asr: cachedPipeline, device };
}

self.onmessage = async (event: MessageEvent<WorkerTranscribeRequest>) => {
  const data = event.data;

  try {
    if (data.type === 'preload') {
      const { device } = await ensurePipeline(data.modelId, data.useWebGpu);
      self.postMessage({
        type: 'preloaded',
        device,
        modelId: data.modelId,
      });
      return;
    }

    if (data.type !== 'transcribe' || !data.audio) return;

    const { asr } = await ensurePipeline(data.modelId, data.useWebGpu);

    self.postMessage({
      type: 'progress',
      status: 'transcribing',
      progress: 0.65,
      message: 'Listening and writing captions...',
    });

    const isMultilingual = !data.modelId.endsWith('.en');
    const options: Record<string, unknown> = {
      chunk_length_s: 30,
      stride_length_s: 5,
      return_timestamps: true,
      no_repeat_ngram_size: 4,
    };
    if (isMultilingual && data.language && data.language !== 'auto') {
      options.language = data.language;
      options.task = 'transcribe';
    }

    const result = await asr(data.audio, options);
    const cleanChunks = (result.chunks ?? []).filter(
      (c) => c.text && !/^\s*\[(?:BLANK_AUDIO|MUSIC|SILENCE|APPLAUSE)\]\s*$/i.test(c.text)
    );
    const cleanText = (result.text ?? '')
      .replace(/\[(?:BLANK_AUDIO|MUSIC|SILENCE|APPLAUSE)\]/gi, '')
      .trim();

    self.postMessage({
      type: 'result',
      text: cleanText,
      chunks: cleanChunks,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    self.postMessage({
      type: 'error',
      message,
    });
  }
};
