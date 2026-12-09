import type { CaptionSegment } from '../types/studio';
import { splitTextToWords } from './captions';

export interface DemoClipResult {
  file: File;
  captions: CaptionSegment[];
}

/**
 * Generates a realistic 4.8s 16:9 creator demo video locally with Web Audio
 * speech bursts + deliberate silent pauses so users can test silence cutting,
 * 9:16 crop, animated captions, saved projects, and MP4 export with zero uploads.
 */
export async function generateDemoVideo(): Promise<DemoClipResult> {
  const width = 1280;
  const height = 720;
  const durationSec = 4.8;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D unavailable');

  const audioCtx = new AudioContext();
  const dest = audioCtx.createMediaStreamDestination();

  // Speech-like phrases separated by ~0.75s silences for silence-detector demo
  const phrases = [
    { start: 0.25, end: 1.55, text: 'Zero uploads, zero cloud fees.' },
    { start: 2.35, end: 3.55, text: 'Silences cut automatically right here.' },
    { start: 4.05, end: 4.7, text: 'Export crisp vertical MP4 clips.' },
  ];

  const baseTime = audioCtx.currentTime + 0.05;
  for (const p of phrases) {
    const osc = audioCtx.createOscillator();
    const mod = audioCtx.createOscillator();
    const modGain = audioCtx.createGain();
    const gain = audioCtx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(175, baseTime + p.start);
    mod.frequency.setValueAtTime(5.5, baseTime + p.start);
    modGain.gain.setValueAtTime(42, baseTime + p.start);

    mod.connect(modGain);
    modGain.connect(osc.frequency);

    gain.gain.setValueAtTime(0.0001, baseTime + p.start);
    gain.gain.exponentialRampToValueAtTime(0.28, baseTime + p.start + 0.08);
    gain.gain.setValueAtTime(0.24, baseTime + p.end - 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0001, baseTime + p.end);

    osc.connect(gain);
    gain.connect(dest);

    osc.start(baseTime + p.start);
    mod.start(baseTime + p.start);
    osc.stop(baseTime + p.end + 0.02);
    mod.stop(baseTime + p.end + 0.02);
  }

  const stream = canvas.captureStream(30);
  const audioTrack = dest.stream.getAudioTracks()[0];
  if (audioTrack) stream.addTrack(audioTrack);

  const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp8,opus')
    ? 'video/webm;codecs=vp8,opus'
    : 'video/webm';
  const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 2_500_000 });
  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };

  const startedAt = performance.now();
  let rafId = 0;

  const drawFrame = () => {
    const elapsed = (performance.now() - startedAt) / 1000;
    const speaking = phrases.some((p) => elapsed >= p.start && elapsed <= p.end);

    // Obsidian + warm amber studio backdrop matching Kinetix Local palette
    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, '#070708');
    grad.addColorStop(0.55, '#121216');
    grad.addColorStop(1, '#1c1409');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // Subtle 1px studio grid
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.lineWidth = 1;
    for (let x = 0; x < width; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }

    // Animated host silhouette centered in frame
    const pulse = speaking ? Math.sin(elapsed * 22) * 14 : 0;
    const cx = width / 2;
    const cy = height * 0.43;

    ctx.fillStyle = 'rgba(245, 158, 11, 0.22)';
    ctx.beginPath();
    ctx.arc(cx, cy, 128 + pulse, 0, Math.PI * 2);
    ctx.fill();

    // Shoulders
    ctx.fillStyle = '#27272a';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 165, 160, 95, 0, Math.PI, Math.PI * 2);
    ctx.fill();

    // Head
    ctx.fillStyle = '#fafafa';
    ctx.beginPath();
    ctx.arc(cx, cy - 10, 74, 0, Math.PI * 2);
    ctx.fill();

    // Speaking indicator pill
    ctx.fillStyle = speaking ? '#10b981' : '#3f3f46';
    ctx.beginPath();
    ctx.roundRect(cx - 94, height - 92, 188, 36, 18);
    ctx.fill();

    ctx.fillStyle = speaking ? '#070708' : '#e4e4e7';
    ctx.font = '700 16px "Geist Mono Variable", ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(speaking ? 'SPEAKING' : 'SILENCE PAUSE', cx, height - 74);

    if (elapsed < durationSec) {
      rafId = requestAnimationFrame(drawFrame);
    }
  };

  const stopped = new Promise<Blob>((resolve) => {
    recorder.onstop = () => {
      cancelAnimationFrame(rafId);
      resolve(new Blob(chunks, { type: mimeType }));
    };
  });

  recorder.start(100);
  drawFrame();

  await new Promise((r) => setTimeout(r, durationSec * 1000));
  recorder.stop();
  const blob = await stopped;
  stream.getTracks().forEach((t) => t.stop());
  await audioCtx.close();

  const file = new File([blob], 'demo-creator-clip.webm', { type: mimeType });
  const captions: CaptionSegment[] = phrases.map((p, idx) => ({
    id: `demo-seg-${idx}`,
    start: p.start,
    end: p.end,
    text: p.text,
    words: splitTextToWords(p.text, p.start, p.end, `demo-w-${idx}`),
  }));

  return { file, captions };
}
