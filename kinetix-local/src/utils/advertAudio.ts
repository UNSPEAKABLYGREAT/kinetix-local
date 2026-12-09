import { ADVERT_DURATION_SEC } from './advertRenderer';

export type AdvertAudioMixMode = 'full' | 'voice-only' | 'music-only';

interface BeatCue {
  url: string;
  startSec: number;
}

const SOUNDTRACK_URL = '/advert/soundtrack.mp3';

const NARRATOR_CUES: BeatCue[] = [
  { url: '/advert/beat1.mp3', startSec: 0.08 },
  { url: '/advert/beat2.mp3', startSec: 2.86 },
  { url: '/advert/beat3.mp3', startSec: 5.66 },
  { url: '/advert/beat4.mp3', startSec: 9.26 },
  { url: '/advert/beat5.mp3', startSec: 12.64 },
  { url: '/advert/beat6.mp3', startSec: 15.46 },
];

// Cache decoded audio tracks by URL + sampleRate so repeated mixes stay instant
const decodedBufferCache = new Map<string, AudioBuffer>();

async function loadAudioAsset(
  ctx: BaseAudioContext,
  url: string
): Promise<AudioBuffer | null> {
  const key = `${url}::${ctx.sampleRate}`;
  const hit = decodedBufferCache.get(key);
  if (hit) return hit;

  try {
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) return null;
    const raw = await res.arrayBuffer();
    const decoded = await ctx.decodeAudioData(raw);
    decodedBufferCache.set(key, decoded);
    return decoded;
  } catch {
    return null;
  }
}

export function clearAdvertAudioCache(): void {
  decodedBufferCache.clear();
}

function scheduleSnipTick(ctx: BaseAudioContext, dest: AudioNode, timeSec: number) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(1400, timeSec);
  osc.frequency.exponentialRampToValueAtTime(620, timeSec + 0.03);

  gain.gain.setValueAtTime(0.06, timeSec);
  gain.gain.exponentialRampToValueAtTime(0.0001, timeSec + 0.04);

  osc.connect(gain);
  gain.connect(dest);
  osc.start(timeSec);
  osc.stop(timeSec + 0.045);
}

/**
 * Renders the 48kHz stereo launch advert master mix:
 * - Pre-rendered lush Rhodes + Juno bass + 120 BPM chillwave instrumental (/advert/soundtrack.mp3)
 * - Untouched 1.0x natural BrianMultilingualNeural voiceover lines (zero speed/pitch distortion)
 * - Gentle vocal de-essing (-2dB @ 6.2kHz) + warm body shelf (+1.5dB @ 180Hz)
 * - Smooth sidechain music ducking whenever the narrator speaks
 */
export async function renderAdvertMasterAudio(
  mode: AdvertAudioMixMode = 'full'
): Promise<AudioBuffer> {
  const sampleRate = 48000;
  const totalSamples = Math.round(ADVERT_DURATION_SEC * sampleRate);
  const offline = new OfflineAudioContext(2, totalSamples, sampleRate);

  const masterComp = offline.createDynamicsCompressor();
  masterComp.threshold.setValueAtTime(-12, 0);
  masterComp.knee.setValueAtTime(18, 0);
  masterComp.ratio.setValueAtTime(3.2, 0);
  masterComp.attack.setValueAtTime(0.006, 0);
  masterComp.release.setValueAtTime(0.22, 0);

  const masterGain = offline.createGain();
  masterGain.gain.setValueAtTime(0.95, 0);
  masterComp.connect(masterGain);
  masterGain.connect(offline.destination);

  const musicDuckGain = offline.createGain();
  musicDuckGain.gain.setValueAtTime(mode === 'voice-only' ? 0 : 0.72, 0);
  musicDuckGain.connect(masterComp);

  // Studio vocal chain: clean sub-rumble cut + warm body + gentle metallic de-esser
  const voiceHp = offline.createBiquadFilter();
  voiceHp.type = 'highpass';
  voiceHp.frequency.setValueAtTime(85, 0);

  const voiceWarmth = offline.createBiquadFilter();
  voiceWarmth.type = 'lowshelf';
  voiceWarmth.frequency.setValueAtTime(190, 0);
  voiceWarmth.gain.setValueAtTime(1.5, 0);

  const voiceDeEss = offline.createBiquadFilter();
  voiceDeEss.type = 'highshelf';
  voiceDeEss.frequency.setValueAtTime(6200, 0);
  voiceDeEss.gain.setValueAtTime(-2.2, 0);

  const narratorBus = offline.createGain();
  narratorBus.gain.setValueAtTime(mode === 'music-only' ? 0 : 1.05, 0);
  narratorBus.connect(voiceHp);
  voiceHp.connect(voiceWarmth);
  voiceWarmth.connect(voiceDeEss);
  voiceDeEss.connect(masterComp);

  // 1. Studio Instrumental Soundtrack + Subtle UI Scissor Ticks
  if (mode !== 'voice-only') {
    const musicBuf = await loadAudioAsset(offline, SOUNDTRACK_URL);
    if (musicBuf) {
      const mSrc = offline.createBufferSource();
      mSrc.buffer = musicBuf;
      mSrc.connect(musicDuckGain);
      mSrc.start(0, 0, Math.min(musicBuf.duration, ADVERT_DURATION_SEC));
    }

    scheduleSnipTick(offline, musicDuckGain, 10.2);
    scheduleSnipTick(offline, musicDuckGain, 10.6);
    scheduleSnipTick(offline, musicDuckGain, 11.0);
  }

  // 2. Natural 1.0x Neural Narrator Voiceover + Smooth Sidechain Music Ducking
  if (mode !== 'music-only') {
    const buffers = await Promise.all(
      NARRATOR_CUES.map((cue) => loadAudioAsset(offline, cue.url))
    );

    NARRATOR_CUES.forEach((cue, i) => {
      const buf = buffers[i];
      if (!buf) return;

      const clipEnd = Math.min(ADVERT_DURATION_SEC - 0.04, cue.startSec + buf.duration);
      const src = offline.createBufferSource();
      src.buffer = buf;
      // Always keep native 1.0x rate so zero pitch or WSOLA robotic artifacts occur
      src.playbackRate.setValueAtTime(1.0, cue.startSec);
      src.connect(narratorBus);
      src.start(cue.startSec, 0, Math.max(0.05, clipEnd - cue.startSec));

      if (mode === 'full') {
        const duckAttack = Math.max(0, cue.startSec - 0.08);
        const duckRelease = Math.min(ADVERT_DURATION_SEC - 0.03, clipEnd + 0.14);
        musicDuckGain.gain.setValueAtTime(0.72, duckAttack);
        musicDuckGain.gain.linearRampToValueAtTime(0.32, cue.startSec + 0.07);
        musicDuckGain.gain.setValueAtTime(0.32, Math.max(cue.startSec + 0.08, clipEnd - 0.02));
        musicDuckGain.gain.linearRampToValueAtTime(0.72, duckRelease);
      }
    });
  }

  return offline.startRendering();
}
