export type AdvertAspect = '9:16' | '16:9';

export const ADVERT_DURATION_SEC = 18.0;

export const ADVERT_SCENES = [
  { id: 1, title: '01 Hook', start: 0.0, end: 2.8 },
  { id: 2, title: '02 Brand', start: 2.8, end: 5.6 },
  { id: 3, title: '03 99 Langs', start: 5.6, end: 9.2 },
  { id: 4, title: '04 Cuts & Styles', start: 9.2, end: 12.6 },
  { id: 5, title: '05 Workflow', start: 12.6, end: 15.4 },
  { id: 6, title: '06 Finale', start: 15.4, end: 18.0 },
] as const;

export function getAdvertDimensions(
  aspect: AdvertAspect,
  quality: 'fast-720p' | 'ultra-1080p' = 'fast-720p'
): { width: number; height: number; fps: number } {
  if (quality === 'ultra-1080p') {
    return aspect === '9:16'
      ? { width: 1080, height: 1920, fps: 60 }
      : { width: 1920, height: 1080, fps: 60 };
  }
  return aspect === '9:16'
    ? { width: 720, height: 1280, fps: 24 }
    : { width: 1280, height: 720, fps: 24 };
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function easeOutCubic(t: number): number {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3);
}

function easeOutExpo(t: number): number {
  const x = clamp01(t);
  return x === 1 ? 1 : 1 - Math.pow(2, -10 * x);
}

function easeOutBack(t: number): number {
  const x = clamp01(t);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

function phase(t: number, start: number, end: number): number {
  return clamp01((t - start) / Math.max(0.001, end - start));
}

function fadeEnvelope(t: number, start: number, end: number, fadeIn = 0.25, fadeOut = 0.22): number {
  if (t < start || t > end) return 0;
  const inAlpha = clamp01((t - start) / fadeIn);
  const outAlpha = clamp01((end - t) / fadeOut);
  return Math.min(inAlpha, outAlpha);
}

// Deterministic particle coordinates (golden angle spiral)
const DOTS = Array.from({ length: 96 }, (_, i) => {
  const angle = i * 2.3999632;
  const normR = Math.sqrt((i + 1) / 96);
  const twinklePhase = (i * 0.73) % (Math.PI * 2);
  return { angle, normR, twinklePhase };
});

function drawSparkMark(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  color = '#F59E0B'
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-size * 0.22, -size * 0.52);
  ctx.lineTo(size * 0.34, -size * 0.52);
  ctx.lineTo(size * 0.08, -size * 0.04);
  ctx.lineTo(size * 0.48, -size * 0.04);
  ctx.lineTo(-size * 0.26, size * 0.54);
  ctx.lineTo(-size * 0.04, size * 0.08);
  ctx.lineTo(-size * 0.42, size * 0.08);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawRoundedPanel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: string,
  stroke?: string,
  lineWidth = 2
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

function drawParticleRing(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  t: number,
  alpha: number
) {
  ctx.save();
  for (const dot of DOTS) {
    const r = radius * (0.28 + dot.normR * 0.72);
    const a = dot.angle + t * 0.14;
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    const twinkle = 0.45 + 0.55 * Math.sin(t * 3 + dot.twinklePhase);
    ctx.fillStyle = `rgba(245, 158, 11, ${(alpha * twinkle * (1 - dot.normR * 0.45)).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(px, py, (1.8 + (1 - dot.normR) * 2.2) * (radius / 380), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Renders one crisp 60fps frame of the 18-second Kinetix Local animated launch advert.
 * Supports both 9:16 (1080x1920) vertical and 16:9 (1920x1080) landscape resolutions.
 */
export function renderAdvertFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  tInput: number
): void {
  const t = Math.max(0, Math.min(ADVERT_DURATION_SEC, tInput));
  const isPortrait = height > width;
  const unit = Math.min(width, height);
  const cx = width / 2;
  const cy = height / 2;
  const uiFont = '"Geist Variable", -apple-system, BlinkMacSystemFont, sans-serif';
  const monoFont = '"Geist Mono Variable", ui-monospace, SFMono-Regular, monospace';

  // 1. Deep Obsidian Backdrop & Slow Moving Nexdra Hairline Grid
  ctx.fillStyle = '#070708';
  ctx.fillRect(0, 0, width, height);

  // Subtle ambient amber & emerald depth blooms
  const bloom = ctx.createRadialGradient(cx, cy * 0.86, 0, cx, cy * 0.86, unit * 0.85);
  bloom.addColorStop(0, 'rgba(245, 158, 11, 0.13)');
  bloom.addColorStop(0.55, 'rgba(16, 185, 129, 0.04)');
  bloom.addColorStop(1, 'rgba(7, 7, 8, 0)');
  ctx.fillStyle = bloom;
  ctx.fillRect(0, 0, width, height);

  const gridStep = Math.round(unit * 0.08);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.036)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let x = 0; x < width; x += gridStep) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
  }
  for (let y = 0; y < height; y += gridStep) {
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
  }
  ctx.stroke();

  // Persistent Minimalist Telemetry Frame Chrome
  const margin = Math.round(unit * 0.045);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.09)';
  ctx.lineWidth = 2;
  ctx.strokeRect(margin, margin, width - margin * 2, height - margin * 2);

  ctx.font = `600 ${Math.round(unit * 0.019)}px ${monoFont}`;
  ctx.fillStyle = 'rgba(228, 228, 231, 0.55)';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('KINETIX LOCAL // ON-DEVICE STUDIO', margin + 22, margin + 28);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#10B981';
  ctx.fillText(`AIR-GAPPED • ${t.toFixed(2)}s`, width - margin - 22, margin + 28);

  // Thin progress bar along very bottom frame border
  const totalProg = clamp01(t / ADVERT_DURATION_SEC);
  ctx.fillStyle = 'rgba(245, 158, 11, 0.85)';
  ctx.fillRect(margin, height - margin - 4, (width - margin * 2) * totalProg, 4);

  // =========================================================================
  // SCENE 1 (0.0s - 2.8s): HOOK — "STOP UPLOADING RAW FOOTAGE"
  // =========================================================================
  if (t <= 2.9) {
    const alpha = fadeEnvelope(t, 0, 2.85, 0.18, 0.25);
    ctx.save();
    ctx.globalAlpha = alpha;

    const p1 = easeOutExpo(phase(t, 0.05, 0.65));
    const p2 = easeOutExpo(phase(t, 0.35, 0.95));
    const p3 = easeOutExpo(phase(t, 0.65, 1.25));
    const flip = easeOutBack(phase(t, 1.65, 2.25));

    const titleSize = Math.round(unit * (isPortrait ? 0.08 : 0.07));
    ctx.textAlign = 'center';

    const line1Y = cy - height * (isPortrait ? 0.21 : 0.25);
    const line2Y = line1Y + titleSize * 1.15;
    const line3Y = line2Y + titleSize * 1.15;

    ctx.font = `800 ${titleSize}px ${uiFont}`;
    ctx.fillStyle = '#FAFAFA';
    ctx.fillText('STOP UPLOADING', cx, line1Y + (1 - p1) * 22);

    ctx.fillStyle = '#E4E4E7';
    ctx.fillText('RAW VIDEO', cx, line2Y + (1 - p2) * 22);

    ctx.fillStyle = '#F59E0B';
    ctx.fillText('TO THE CLOUD.', cx, line3Y + (1 - p3) * 22);

    // Cloud Upload Bar morphing cleanly far below headline into "0 BYTES UPLOADED"
    const cardW = unit * 0.72;
    const cardH = unit * 0.12;
    const cardY = cy + height * (isPortrait ? 0.12 : 0.14);

    if (flip < 0.5) {
      const fakeUp = phase(t, 0.8, 1.65);
      drawRoundedPanel(
        ctx,
        cx - cardW / 2,
        cardY,
        cardW,
        cardH,
        20,
        'rgba(18, 18, 22, 0.92)',
        'rgba(244, 63, 94, 0.55)'
      );
      ctx.font = `600 ${Math.round(unit * 0.023)}px ${monoFont}`;
      ctx.fillStyle = '#FDA4AF';
      ctx.fillText(
        `WAITING FOR CLOUD UPLOAD... ${Math.round(fakeUp * 42)}% (2.4 GB)`,
        cx,
        cardY + cardH * 0.38
      );
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(cx - cardW * 0.42, cardY + cardH * 0.68, cardW * 0.84, 10);
      ctx.fillStyle = '#FB7185';
      ctx.fillRect(cx - cardW * 0.42, cardY + cardH * 0.68, cardW * 0.84 * fakeUp * 0.42, 10);
    } else {
      const reveal = clamp01((flip - 0.5) * 2);
      ctx.save();
      ctx.translate(cx, cardY + cardH / 2);
      ctx.scale(lerp(0.86, 1, reveal), lerp(0.86, 1, reveal));
      drawRoundedPanel(
        ctx,
        -cardW / 2,
        -cardH / 2,
        cardW,
        cardH,
        20,
        'rgba(16, 185, 129, 0.14)',
        'rgba(16, 185, 129, 0.75)',
        3
      );
      ctx.font = `700 ${Math.round(unit * 0.028)}px ${monoFont}`;
      ctx.fillStyle = '#34D399';
      ctx.fillText('ZERO BYTES LEAVE YOUR DEVICE', 0, 0);
      ctx.restore();
    }

    ctx.restore();
  }

  // =========================================================================
  // SCENE 2 (2.8s - 5.6s): BRAND REVEAL — "KINETIX LOCAL"
  // =========================================================================
  if (t >= 2.65 && t <= 5.75) {
    const alpha = fadeEnvelope(t, 2.65, 5.75, 0.25, 0.25);
    const enter = easeOutBack(phase(t, 2.8, 3.65));
    const sweep = phase(t, 3.5, 4.9);

    ctx.save();
    ctx.globalAlpha = alpha;

    drawParticleRing(ctx, cx, cy - unit * 0.04, unit * lerp(0.18, 0.54, enter), t, alpha * 0.9);

    const logoBoxSize = unit * 0.14;
    const logoY = cy - unit * 0.19;
    drawRoundedPanel(
      ctx,
      cx - logoBoxSize / 2,
      logoY - logoBoxSize / 2,
      logoBoxSize,
      logoBoxSize,
      logoBoxSize * 0.25,
      '#121216',
      'rgba(245, 158, 11, 0.65)',
      3
    );
    drawSparkMark(ctx, cx, logoY, logoBoxSize * 0.62, '#F59E0B');

    ctx.textAlign = 'center';
    ctx.font = `600 ${Math.round(unit * 0.023)}px ${monoFont}`;
    ctx.fillStyle = '#F59E0B';
    ctx.fillText('01 // MEET YOUR OFFLINE CREATOR SUITE', cx, cy - unit * 0.06);

    const brandSize = Math.round(unit * (isPortrait ? 0.105 : 0.095));
    ctx.save();
    ctx.translate(cx, cy + unit * 0.05);
    ctx.scale(lerp(0.84, 1, enter), lerp(0.84, 1, enter));
    ctx.font = `900 ${brandSize}px ${uiFont}`;
    ctx.fillStyle = '#FAFAFA';
    ctx.fillText('KINETIX LOCAL', 0, 0);

    // Animated warm gold sweep over letters
    ctx.fillStyle = `rgba(245, 158, 11, ${(Math.sin(sweep * Math.PI) * 0.45).toFixed(2)})`;
    ctx.fillText('LOCAL', brandSize * 1.18, 0);
    ctx.restore();

    // Emerald capability badge
    const pillW = unit * 0.68;
    const pillH = unit * 0.072;
    drawRoundedPanel(
      ctx,
      cx - pillW / 2,
      cy + unit * 0.16,
      pillW,
      pillH,
      pillH / 2,
      'rgba(18, 18, 22, 0.92)',
      'rgba(16, 185, 129, 0.45)',
      2
    );
    ctx.font = `600 ${Math.round(unit * 0.023)}px ${monoFont}`;
    ctx.fillStyle = '#34D399';
    ctx.fillText('LOCAL WHISPER GPU • NO SUBSCRIPTIONS', cx, cy + unit * 0.16 + pillH / 2);

    ctx.restore();
  }

  // =========================================================================
  // SCENE 3 (5.6s - 9.2s): 99 LANGUAGES & KINETIC WORD-BY-WORD SYNC
  // =========================================================================
  if (t >= 5.45 && t <= 9.35) {
    const alpha = fadeEnvelope(t, 5.45, 9.35, 0.25, 0.25);
    const localT = Math.max(0, t - 5.6);
    const enter = easeOutExpo(phase(t, 5.6, 6.2));

    ctx.save();
    ctx.globalAlpha = alpha;

    ctx.textAlign = 'center';
    const eyebrowY = isPortrait ? margin + unit * 0.12 : height * 0.145;
    const headlineY = isPortrait ? margin + unit * 0.19 : height * 0.22;

    ctx.font = `600 ${Math.round(unit * 0.022)}px ${monoFont}`;
    ctx.fillStyle = '#F59E0B';
    ctx.fillText('02 // BUILT-IN MULTILINGUAL WHISPER', cx, eyebrowY);

    ctx.font = `800 ${Math.round(unit * (isPortrait ? 0.068 : 0.056))}px ${uiFont}`;
    ctx.fillStyle = '#FAFAFA';
    ctx.fillText('99 LANGUAGES. OFFLINE.', cx, headlineY);

    // Floating Creator Reel Studio Card scaled comfortably within safe bounds
    const phoneW = unit * (isPortrait ? 0.56 : 0.34);
    const phoneH = unit * (isPortrait ? 0.84 : 0.45);
    const phoneX = cx - phoneW / 2;
    const phoneY =
      (isPortrait ? cy - phoneH * 0.44 : height * 0.295) + (1 - enter) * 60;

    drawRoundedPanel(
      ctx,
      phoneX,
      phoneY,
      phoneW,
      phoneH,
      30,
      '#101014',
      'rgba(255, 255, 255, 0.16)',
      3
    );

    // Stylized speaker frame inside card
    const headR = phoneW * 0.135;
    const headY = phoneY + phoneH * 0.33;
    const speakPulse = 1 + Math.abs(Math.sin(localT * 10)) * 0.14;
    ctx.fillStyle = 'rgba(245, 158, 11, 0.18)';
    ctx.beginPath();
    ctx.arc(cx, headY, headR * 1.62 * speakPulse, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#27272A';
    ctx.beginPath();
    ctx.ellipse(cx, headY + headR * 2.05, headR * 2.0, headR * 1.05, 0, Math.PI, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#F4F4F5';
    ctx.beginPath();
    ctx.arc(cx, headY, headR, 0, Math.PI * 2);
    ctx.fill();

    // Live kinetic captions inside card cycling Hinglish -> Tamil -> English
    const phrases = [
      { words: ['YAAR,', 'ZERO', 'UPLOADS!'], activeIdx: Math.floor((localT * 3) % 3) },
      { words: ['தமிழ்,', 'हिन्दी,', '99 LANGS'], activeIdx: Math.floor((localT * 3) % 3) },
    ];
    const currentPhrase = localT < 1.8 ? phrases[0] : phrases[1];
    const capY = phoneY + phoneH * 0.74;
    const wordFontSize = Math.round(phoneW * 0.086);
    ctx.font = `900 ${wordFontSize}px ${uiFont}`;

    const gap = phoneW * 0.03;
    const widths = currentPhrase.words.map((w) => ctx.measureText(w).width + gap * 2);
    const totalW = widths.reduce((a, b) => a + b, 0);
    let cursorX = cx - totalW / 2;

    currentPhrase.words.forEach((word, i) => {
      const boxW = widths[i];
      const boxH = wordFontSize * 1.46;
      const isAct = i === currentPhrase.activeIdx;
      const scale = isAct ? 1.08 : 1;

      ctx.save();
      ctx.translate(cursorX + boxW / 2, capY);
      ctx.scale(scale, scale);
      if (isAct) {
        drawRoundedPanel(ctx, -boxW / 2, -boxH / 2, boxW, boxH, 12, '#F59E0B');
        ctx.fillStyle = '#070708';
      } else {
        drawRoundedPanel(ctx, -boxW / 2, -boxH / 2, boxW, boxH, 12, 'rgba(7, 7, 8, 0.8)');
        ctx.fillStyle = '#FFFFFF';
      }
      ctx.textAlign = 'center';
      ctx.fillText(word, 0, 2);
      ctx.restore();

      cursorX += boxW;
    });

    // Orbiting Language Pill Strip safely inside bottom frame margin
    const langs = ['TAMIL தமிழ்', 'HINDI हिन्दी', 'ENGLISH', 'JAPANESE 日本語', 'SPANISH'];
    const chipRowY = isPortrait ? phoneY + phoneH + unit * 0.075 : height * 0.855;
    const pillStep = unit * (isPortrait ? 0.19 : 0.24);
    const activeChip = Math.floor(localT * 1.45) % langs.length;
    langs.forEach((lbl, idx) => {
      const px = cx + (idx - 2) * pillStep;
      const w = unit * (isPortrait ? 0.175 : 0.215);
      const h = unit * 0.05;
      const on = idx === activeChip;
      drawRoundedPanel(
        ctx,
        px - w / 2,
        chipRowY - h / 2,
        w,
        h,
        h / 2,
        on ? 'rgba(245, 158, 11, 0.22)' : 'rgba(18, 18, 22, 0.9)',
        on ? '#F59E0B' : 'rgba(255, 255, 255, 0.1)',
        2
      );
      ctx.font = `600 ${Math.round(unit * (isPortrait ? 0.0155 : 0.017))}px ${monoFont}`;
      ctx.fillStyle = on ? '#FDE68A' : '#A1A1AA';
      ctx.fillText(lbl, px, chipRowY);
    });

    ctx.restore();
  }

  // =========================================================================
  // SCENE 4 (9.2s - 12.6s): SILENCE AUTO-CUT & PRESET CYCLER
  // =========================================================================
  if (t >= 9.05 && t <= 12.75) {
    const alpha = fadeEnvelope(t, 9.05, 12.75, 0.22, 0.22);
    const sceneT = Math.max(0, t - 9.2);
    const cutAnim = easeOutCubic(phase(t, 9.5, 11.3));

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.textAlign = 'center';

    const eyebrowY = isPortrait ? margin + unit * 0.12 : height * 0.145;
    const headlineY = isPortrait ? margin + unit * 0.19 : height * 0.22;

    ctx.font = `600 ${Math.round(unit * 0.022)}px ${monoFont}`;
    ctx.fillStyle = '#10B981';
    ctx.fillText('03 // SMART PAUSE REMOVAL & STYLING', cx, eyebrowY);

    ctx.font = `800 ${Math.round(unit * (isPortrait ? 0.064 : 0.054))}px ${uiFont}`;
    ctx.fillStyle = '#FAFAFA';
    ctx.fillText('CUT DEAD AIR. POP WORDS.', cx, headlineY);

    // Waveform Panel showing grey silence bars shrinking out!
    const waveCardW = unit * 0.82;
    const waveCardH = isPortrait ? unit * 0.24 : height * 0.23;
    const waveY = isPortrait ? cy - unit * 0.22 : height * 0.305;
    drawRoundedPanel(
      ctx,
      cx - waveCardW / 2,
      waveY,
      waveCardW,
      waveCardH,
      24,
      '#101014',
      'rgba(255, 255, 255, 0.1)'
    );

    ctx.font = `600 ${Math.round(unit * 0.02)}px ${monoFont}`;
    ctx.fillStyle = cutAnim > 0.6 ? '#34D399' : '#A1A1AA';
    ctx.fillText(
      cutAnim > 0.6 ? '✓ -7.6s SILENCE AUTO-TRIMMED' : 'SCANNING AUDIO PAUSES...',
      cx,
      waveY + waveCardH * 0.2
    );

    const bars = 44;
    const barAreaW = waveCardW * 0.86;
    const startBarX = cx - barAreaW / 2;
    for (let i = 0; i < bars; i++) {
      const isPause = (i >= 12 && i <= 18) || (i >= 28 && i <= 33);
      const shrink = isPause ? 1 - cutAnim : 1;
      const bw = (barAreaW / bars) * 0.62 * Math.max(0.15, shrink);
      const bx = startBarX + (i / bars) * barAreaW;
      const bh = isPause
        ? unit * 0.025 * Math.max(0.2, shrink)
        : unit * (0.04 + Math.abs(Math.sin(i * 0.8)) * 0.085);
      const by = waveY + waveCardH * 0.62 - bh / 2;

      ctx.fillStyle = isPause
        ? `rgba(244, 63, 94, ${(1 - cutAnim * 0.8).toFixed(2)})`
        : cutAnim > 0.5
        ? '#F59E0B'
        : '#52525B';
      ctx.beginPath();
      ctx.roundRect(bx, by, Math.max(2, bw), bh, 4);
      ctx.fill();
    }

    // Preset Cycle Cards Below (safe index guard prevents negative modulo!)
    const presets = [
      { name: 'CREATOR GOLD', bg: '#18181B', hi: '#FACC15', fg: '#FFFFFF', br: '#FACC15' },
      { name: 'TERRACOTTA PILL', bg: '#231614', hi: '#E05A3A', fg: '#FFFFFF', br: '#E05A3A' },
      { name: 'FROSTED MINIMAL', bg: '#F4F4F5', hi: '#E05A3A', fg: '#18181B', br: '#FFFFFF' },
      { name: 'NEON PULSE', bg: '#0A1C16', hi: '#10B981', fg: '#ECFDF5', br: '#10B981' },
    ];
    const activePreset = Math.floor(sceneT * 1.35) % presets.length;
    const p = presets[activePreset] ?? presets[0];
    const styleCardW = unit * 0.82;
    const styleCardH = isPortrait ? unit * 0.24 : height * 0.23;
    const styleY = isPortrait ? cy + unit * 0.08 : height * 0.585;

    drawRoundedPanel(
      ctx,
      cx - styleCardW / 2,
      styleY,
      styleCardW,
      styleCardH,
      24,
      p.bg,
      p.br,
      3
    );

    ctx.font = `600 ${Math.round(unit * 0.019)}px ${monoFont}`;
    ctx.fillStyle = p.hi;
    ctx.fillText(`STYLE PRESET // ${p.name} + CUSTOM .TTF`, cx, styleY + styleCardH * 0.25);

    ctx.font = `900 ${Math.round(unit * 0.052)}px ${uiFont}`;
    ctx.fillStyle = p.fg;
    ctx.fillText('KINETIC CAPTIONS', cx, styleY + styleCardH * 0.64);

    ctx.restore();
  }

  // =========================================================================
  // SCENE 5 (12.6s - 15.4s): SUMMARY, SAVED VAULT & HARDWARE MP4
  // =========================================================================
  if (t >= 12.45 && t <= 15.55) {
    const alpha = fadeEnvelope(t, 12.45, 15.55, 0.22, 0.22);
    const sceneT = Math.max(0, t - 12.6);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.textAlign = 'center';

    const eyebrowY = isPortrait ? margin + unit * 0.12 : height * 0.145;
    const headlineY = isPortrait ? margin + unit * 0.19 : height * 0.22;

    ctx.font = `600 ${Math.round(unit * 0.022)}px ${monoFont}`;
    ctx.fillStyle = '#F59E0B';
    ctx.fillText('04 // FULL LAUNCH WORKFLOW', cx, eyebrowY);

    ctx.font = `800 ${Math.round(unit * (isPortrait ? 0.066 : 0.055))}px ${uiFont}`;
    ctx.fillStyle = '#FAFAFA';
    ctx.fillText('EVERY TOOL INCLUDED.', cx, headlineY);

    const cards = [
      { tag: '01 // AI SUMMARY', title: 'TL;DR & Clickable Moments', sub: 'Offline key moments + social tags' },
      { tag: '02 // SAVED VIDEOS', title: 'Local IndexedDB Vault', sub: 'Reload & resume clips in 1 click' },
      { tag: '03 // MP4 RENDER', title: '1080p Hardware Export', sub: 'Zero watermarks • Web & Android APK' },
    ];

    const colLayout = !isPortrait;
    const cardW = colLayout ? unit * 0.49 : unit * 0.82;
    const cardH = colLayout ? unit * 0.34 : unit * 0.185;
    const activeBeat = Math.floor(sceneT * 1.15) % 3;

    cards.forEach((item, idx) => {
      const cardReveal = easeOutExpo(phase(t, 12.6 + idx * 0.22, 13.3 + idx * 0.22));
      const x = colLayout ? margin + unit * 0.12 + idx * (cardW + unit * 0.04) : cx - cardW / 2;
      const y = colLayout
        ? cy - cardH * 0.35 + (1 - cardReveal) * 40
        : cy - unit * 0.22 + idx * (cardH + unit * 0.032) + (1 - cardReveal) * 40;
      const lit = idx === activeBeat;

      drawRoundedPanel(
        ctx,
        x,
        y,
        cardW,
        cardH,
        22,
        lit ? 'rgba(245, 158, 11, 0.12)' : '#101014',
        lit ? '#F59E0B' : 'rgba(255, 255, 255, 0.1)',
        lit ? 3 : 2
      );

      ctx.textAlign = colLayout ? 'center' : 'left';
      const tx = colLayout ? x + cardW / 2 : x + unit * 0.04;

      ctx.font = `600 ${Math.round(unit * 0.019)}px ${monoFont}`;
      ctx.fillStyle = lit ? '#F59E0B' : '#10B981';
      ctx.fillText(item.tag, tx, y + cardH * 0.26);

      ctx.font = `800 ${Math.round(unit * (colLayout ? 0.03 : 0.038))}px ${uiFont}`;
      ctx.fillStyle = '#FAFAFA';
      ctx.fillText(item.title, tx, y + cardH * 0.54);

      ctx.font = `500 ${Math.round(unit * (colLayout ? 0.021 : 0.024))}px ${uiFont}`;
      ctx.fillStyle = '#A1A1AA';
      ctx.fillText(item.sub, tx, y + cardH * 0.78);
    });

    ctx.restore();
  }

  // =========================================================================
  // SCENE 6 (15.4s - 18.0s): CLOSING CTA — "YOUR NEXT CLIP IS ONE DROP AWAY"
  // =========================================================================
  if (t >= 15.25) {
    const alpha = fadeEnvelope(t, 15.25, ADVERT_DURATION_SEC + 0.5, 0.25, 0.1);
    const enter = easeOutBack(phase(t, 15.4, 16.35));

    ctx.save();
    ctx.globalAlpha = alpha;

    drawParticleRing(ctx, cx, cy - unit * 0.03, unit * 0.58 * enter, t, alpha);

    const sparkBox = unit * 0.14;
    drawRoundedPanel(
      ctx,
      cx - sparkBox / 2,
      cy - unit * 0.28,
      sparkBox,
      sparkBox,
      26,
      '#121216',
      '#F59E0B',
      3
    );
    drawSparkMark(ctx, cx, cy - unit * 0.28 + sparkBox / 2, sparkBox * 0.62, '#F59E0B');

    ctx.textAlign = 'center';
    const ctaSize = Math.round(unit * (isPortrait ? 0.078 : 0.068));
    ctx.font = `900 ${ctaSize}px ${uiFont}`;
    ctx.fillStyle = '#FAFAFA';
    ctx.fillText('YOUR NEXT CLIP IS', cx, cy - unit * 0.04 + (1 - enter) * 24);

    ctx.fillStyle = '#F59E0B';
    ctx.fillText('ONE DROP AWAY.', cx, cy + ctaSize * 1.15 - unit * 0.04 + (1 - enter) * 24);

    const btnW = unit * 0.64;
    const btnH = unit * 0.088;
    const btnY = cy + unit * 0.15;
    drawRoundedPanel(ctx, cx - btnW / 2, btnY, btnW, btnH, 18, '#FAFAFA');
    ctx.font = `800 ${Math.round(unit * 0.032)}px ${uiFont}`;
    ctx.fillStyle = '#070708';
    ctx.fillText('KINETIX LOCAL — WEB & ANDROID APK', cx, btnY + btnH / 2);

    ctx.font = `600 ${Math.round(unit * 0.02)}px ${monoFont}`;
    ctx.fillStyle = '#34D399';
    ctx.fillText('100% PRIVATE • 100% UNLOCKED', cx, btnY + btnH + unit * 0.065);

    ctx.restore();
  }
}
