import { type FormEvent, useMemo, useState } from 'react';
import {
  Apple,
  Check,
  ChevronDown,
  Download,
  ExternalLink,
  KeyRound,
  Laptop,
  Lock,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Unlock,
} from 'lucide-react';

/**
 * GOOGLE AI STUDIO SINGLE-FILE DOWNLOAD STOREFRONT — KINETIX LOCAL ($5 ONE-TIME)
 *
 * Setup before publishing:
 * 1. Replace CHECKOUT_URL with your real Stripe Payment Link, Gumroad, LemonSqueezy, or Razorpay $5 checkout URL.
 * 2. Replace DOWNLOAD_ASSETS urls with your hosted GitHub Releases / Cloudflare R2 / Google Drive direct download links.
 * 3. Optional: Configure your payment provider redirect URL to `<your-app-url>/?unlocked=1&license=KX-PRO-2026`.
 */
const STORE_CONFIG = {
  appName: 'Kinetix Local',
  version: 'v1.0.0',
  priceLabel: '$5',
  compareAtPrice: '$29/mo',
  checkoutUrl: 'https://buy.stripe.com/YOUR_5_DOLLAR_PAYMENT_LINK',
  demoValidPrefixes: ['KX-', 'KINETIX-'],
};

type PlatformId = 'android' | 'windows' | 'macos';

interface PlatformDownload {
  id: PlatformId;
  os: string;
  format: string;
  fileName: string;
  fileSize: string;
  requirements: string;
  highlights: string[];
  downloadUrl: string;
}

const PLATFORM_DOWNLOADS: PlatformDownload[] = [
  {
    id: 'android',
    os: 'Android',
    format: '.APK',
    fileName: 'KinetixLocal.apk',
    fileSize: '102.01 MB',
    requirements: 'Android 8.0+ (ARM64 / Universal)',
    highlights: [
      'Bundled 99-language Whisper Base offline model',
      'Direct Downloads folder MP4 & SRT save bridge',
      'Runs completely in Airplane Mode',
    ],
    downloadUrl:
      typeof window !== 'undefined' &&
      (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
        ? '/releases/KinetixLocal.apk'
        : 'https://github.com/UNSPEAKABLYGREAT/kinetix-local/releases/download/v1.0.0/KinetixLocal.apk',
  },
  {
    id: 'windows',
    os: 'Windows PC',
    format: '.EXE',
    fileName: 'KinetixLocal-Setup-1.0.0.exe',
    fileSize: '138.02 MB',
    requirements: 'Windows 10 / 11 (64-bit)',
    highlights: [
      'Hardware WebCodecs & GPU acceleration',
      'Supports custom .TTF brand font files & 4K canvas',
      'Zero cloud uploads — local IndexedDB vault',
    ],
    downloadUrl:
      typeof window !== 'undefined' &&
      (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
        ? '/releases/KinetixLocal-Setup-1.0.0.exe'
        : 'https://github.com/UNSPEAKABLYGREAT/kinetix-local/releases/download/v1.0.0/KinetixLocal-Setup-1.0.0.exe',
  },
  {
    id: 'macos',
    os: 'macOS',
    format: '.DMG',
    fileName: 'KinetixLocal-1.0.0-Universal.dmg',
    fileSize: '161.79 MB',
    requirements: 'macOS 12+ (Apple Silicon M1–M4 & Intel)',
    highlights: [
      'Metal-accelerated frame & subtitle rendering',
      'Universal binary for MacBook Air, Pro & iMac',
      'Universal macOS binary (Apple Silicon + Intel)',
    ],
    downloadUrl: 'https://github.com/UNSPEAKABLYGREAT/kinetix-local/releases/download/v1.0.0/KinetixLocal-1.0.0-Universal.dmg',
  },
];

const FAQ_ITEMS = [
  {
    q: 'Is it really just a $5 one-time payment?',
    a: 'Yes. Pay $5 once to unlock downloads for Android (.apk), Windows (.exe), and macOS (.dmg) with zero recurring subscriptions, zero per-minute fees, and zero watermarks.',
  },
  {
    q: 'Do I get all three platforms with one $5 purchase?',
    a: 'Yes! Your single $5 license unlocks the Android APK, Windows installer, and macOS Universal DMG so you can edit seamlessly across phone and computer.',
  },
  {
    q: 'Does Kinetix Local need internet after downloading?',
    a: 'Never. The offline 99-language speech AI model is bundled inside, so captioning, silence cutting, video summaries, custom fonts, and MP4 export work 100% air-gapped.',
  },
  {
    q: 'How do I install KinetixLocal.apk on Android?',
    a: 'Tap the downloaded KinetixLocal.apk file in your Android Files/Downloads app and allow installation from your browser or file manager when prompted.',
  },
];

function detectPreferredPlatform(): PlatformId {
  if (typeof navigator === 'undefined') return 'windows';
  const ua = navigator.userAgent.toLowerCase();
  if (ua.includes('android')) return 'android';
  if (ua.includes('mac')) return 'macos';
  return 'windows';
}

export default function App() {
  const initialParams = useMemo(() => {
    if (typeof window === 'undefined') return { unlocked: false, key: '' };
    const sp = new URLSearchParams(window.location.search);
    return {
      unlocked: sp.get('unlocked') === '1',
      key: sp.get('license') || '',
    };
  }, []);

  const [selectedPlatform, setSelectedPlatform] = useState<PlatformId>(() =>
    detectPreferredPlatform()
  );
  const [unlocked, setUnlocked] = useState<boolean>(initialParams.unlocked);
  const [licenseInput, setLicenseInput] = useState<string>(initialParams.key);
  const [showKeyBox, setShowKeyBox] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [downloadToast, setDownloadToast] = useState<string>('');

  const handleVerifyKey = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = licenseInput.trim().toUpperCase();
    const isValid =
      cleaned.length >= 6 &&
      STORE_CONFIG.demoValidPrefixes.some((p) => cleaned.startsWith(p));

    if (isValid) {
      setUnlocked(true);
      setStatusMessage('License verified — all 3 installers (.apk, .exe, .dmg) unlocked.');
    } else {
      setStatusMessage(
        'Enter a valid receipt key (e.g. starts with KX- or KINETIX-) or use Checkout above.'
      );
    }
  };

  const handleCheckout = () => {
    const isPlaceholder = STORE_CONFIG.checkoutUrl.includes('YOUR_5_DOLLAR_PAYMENT_LINK');
    if (isPlaceholder) {
      setStatusMessage(
        'Configure STORE_CONFIG.checkoutUrl with your Stripe / Gumroad / LemonSqueezy $5 link before going live.'
      );
      return;
    }
    window.open(STORE_CONFIG.checkoutUrl, '_blank', 'noopener,noreferrer');
  };

  const handleDownload = (item: PlatformDownload) => {
    if (!unlocked) {
      setShowKeyBox(true);
      setStatusMessage(`Complete the $5 one-time checkout or enter your license key to download ${item.fileName}.`);
      return;
    }
    const isPlaceholder = item.downloadUrl.includes('your-cdn.example.com');
    if (isPlaceholder) {
      if (item.id === 'macos') {
        setDownloadToast(
          'macOS .DMG requires macOS to compile: push to GitHub to run .github/workflows/build-desktop.yml (macos-latest) and paste the release URL.'
        );
      } else {
        setDownloadToast(
          `Configured file: ${item.fileName} (${item.fileSize}). Host on GitHub Releases / R2 and replace downloadUrl.`
        );
      }
      return;
    }
    const a = document.createElement('a');
    a.href = item.downloadUrl;
    a.download = item.fileName;
    a.rel = 'noopener noreferrer';
    a.click();
    setDownloadToast(`Downloading real installer: ${item.fileName} (${item.fileSize})...`);
  };

  const activeOs =
    PLATFORM_DOWNLOADS.find((p) => p.id === selectedPlatform) ?? PLATFORM_DOWNLOADS[0];

  return (
    <div className="min-h-screen bg-[#070708] text-zinc-100 antialiased selection:bg-amber-500/30 selection:text-amber-200">
      {/* Subtle architectural grid & warm amber glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 opacity-60"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.03) 1px, transparent 1px)',
          backgroundSize: '72px 72px',
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_50%_14%,rgba(245,158,11,0.12),transparent_52%),radial-gradient(ellipse_at_80%_75%,rgba(16,185,129,0.05),transparent_44%)]"
      />

      <div className="relative mx-auto max-w-6xl border-x border-white/[0.07]">
        {/* Top Bar */}
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] bg-[#070708]/90 px-4 py-3.5 sm:px-8 backdrop-blur-xl">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-amber-500/40 bg-amber-500/15 text-amber-400">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <span className="text-sm font-bold tracking-tight text-zinc-100">
                KINETIX <span className="text-amber-400">LOCAL</span>
              </span>
              <span className="ml-2 rounded-full border border-white/10 bg-[#121216] px-2 py-0.5 font-mono text-[10px] text-zinc-400">
                {STORE_CONFIG.version}
              </span>
            </div>
          </div>

          <nav className="hidden md:flex items-center gap-6 font-mono text-[11px] uppercase tracking-widest text-zinc-400">
            <a href="#platforms" className="hover:text-white transition">
              Downloads
            </a>
            <a href="#compare" className="hover:text-white transition">
              Compare
            </a>
            <a href="#faq" className="hover:text-white transition">
              FAQ
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setUnlocked((u: boolean) => !u)}
              className={`rounded-lg border px-2.5 py-1.5 font-mono text-[11px] font-medium transition ${
                unlocked
                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                  : 'border-white/10 bg-[#121216] text-zinc-400 hover:text-zinc-200'
              }`}
              title="Toggle unlocked download preview for testing"
            >
              {unlocked ? 'Unlocked Preview' : 'Preview Unlock'}
            </button>

            <button
              type="button"
              onClick={handleCheckout}
              className="flex h-9 items-center gap-1.5 rounded-lg bg-amber-500 px-3.5 text-xs font-bold text-zinc-950 shadow-[0_0_24px_rgba(245,158,11,0.3)] transition hover:bg-amber-400"
            >
              <span>Buy Once • {STORE_CONFIG.priceLabel}</span>
            </button>
          </div>
        </header>

        {/* Hero Section */}
        <section className="grid gap-8 border-b border-white/[0.08] px-4 py-10 sm:px-8 sm:py-14 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-7 space-y-5">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-400">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>100% Offline App • Zero Cloud Uploads • Zero Watermarks</span>
            </div>

            <div className="space-y-3">
              <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-amber-400">
                01 // LIFETIME DESKTOP &amp; ANDROID LICENSE
              </p>
              <h1 className="text-3xl sm:text-5xl font-bold uppercase tracking-[-0.04em] leading-[1.03] text-zinc-50">
                Own AI Video Captions Forever For{' '}
                <span className="text-amber-400">{STORE_CONFIG.priceLabel}.</span>
              </h1>
              <p className="max-w-xl text-sm leading-relaxed text-zinc-400">
                Stop paying {STORE_CONFIG.compareAtPrice} for cloud caption tools. Download Kinetix
                Local natively for <strong className="text-zinc-200">Android (.apk)</strong>,{' '}
                <strong className="text-zinc-200">Windows (.exe)</strong>, and{' '}
                <strong className="text-zinc-200">macOS (.dmg)</strong> — includes 99 offline
                languages (Tamil, Hindi, English &amp; more), pause removal, and 60fps MP4 export.
              </p>
            </div>

            {/* OS Quick Switch Pills */}
            <div className="flex flex-wrap gap-2">
              {PLATFORM_DOWNLOADS.map((p) => {
                const active = p.id === selectedPlatform;
                const Icon =
                  p.id === 'android' ? Smartphone : p.id === 'windows' ? Laptop : Apple;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedPlatform(p.id)}
                    className={`flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-semibold transition ${
                      active
                        ? 'border-amber-500/60 bg-amber-500/15 text-amber-200'
                        : 'border-white/[0.08] bg-[#121216] text-zinc-400 hover:border-white/20 hover:text-zinc-200'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {p.os} ({p.format})
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: $5 One-Time Checkout Box */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-amber-500/35 bg-[#101014]/95 p-6 shadow-[0_24px_80px_rgba(0,0,0,0.75)] space-y-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-amber-400">
                    ONE-TIME PURCHASE
                  </span>
                  <h2 className="mt-1 text-xl font-bold text-zinc-100">
                    All-Platform Bundle
                  </h2>
                </div>
                <div className="text-right">
                  <span className="text-xs text-zinc-500 line-through">
                    {STORE_CONFIG.compareAtPrice}
                  </span>
                  <p className="text-3xl font-extrabold tracking-tight text-amber-400">
                    {STORE_CONFIG.priceLabel}
                  </p>
                </div>
              </div>

              <ul className="space-y-2 text-xs text-zinc-300 border-y border-white/[0.07] py-4">
                {[
                  'Includes Android (.apk), Windows (.exe) & macOS (.dmg)',
                  '99-language offline Whisper speech AI pre-bundled',
                  'Silence auto-cut, 9:16 crop, .TTF fonts & AI summary',
                  'Unlimited clean 1080p/4K MP4 + .SRT/.VTT exports',
                  'Pay $5 once — lifetime access with zero recurring fees',
                ].map((feat) => (
                  <li key={feat} className="flex items-center gap-2">
                    <Check className="h-3.5 w-3.5 shrink-0 text-emerald-400" aria-hidden="true" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>

              {!unlocked ? (
                <div className="space-y-3">
                  <button
                    type="button"
                    onClick={handleCheckout}
                    className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-amber-500 text-sm font-bold text-zinc-950 shadow-[0_0_28px_rgba(245,158,11,0.3)] transition hover:bg-amber-400 active:scale-[0.99]"
                  >
                    <span>Pay {STORE_CONFIG.priceLabel} Once &amp; Download</span>
                    <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowKeyBox((v: boolean) => !v)}
                    className="flex w-full items-center justify-center gap-1.5 text-xs font-medium text-zinc-400 hover:text-amber-300"
                  >
                    <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Already paid? Enter your license key</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => handleDownload(activeOs)}
                  className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 text-sm font-bold text-zinc-950 shadow-[0_0_26px_rgba(16,185,129,0.28)] transition hover:bg-emerald-400"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  <span>
                    Download {activeOs.fileName} ({activeOs.fileSize})
                  </span>
                </button>
              )}

              {showKeyBox && !unlocked && (
                <form onSubmit={handleVerifyKey} className="flex gap-2 pt-1">
                  <input
                    type="text"
                    placeholder="KX-XXXX-XXXX"
                    value={licenseInput}
                    onChange={(e) => setLicenseInput(e.target.value)}
                    className="font-mono h-9 flex-1 rounded-lg border border-white/[0.12] bg-[#070708] px-3 text-xs text-zinc-100 focus:border-amber-500 focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="h-9 rounded-lg border border-amber-500/40 bg-amber-500/15 px-3.5 text-xs font-semibold text-amber-300 hover:bg-amber-500 hover:text-zinc-950"
                  >
                    Unlock
                  </button>
                </form>
              )}

              {statusMessage && (
                <p
                  role="status"
                  className="rounded-lg border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-200"
                >
                  {statusMessage}
                </p>
              )}
            </div>
          </div>
        </section>

        {/* Platform Cards Grid */}
        <section id="platforms" className="border-b border-white/[0.08] px-4 py-10 sm:px-8">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-amber-400">
                02 // CHOOSE YOUR INSTALLER
              </p>
              <h2 className="mt-1 text-2xl font-bold uppercase tracking-tight text-zinc-100">
                Native Packages For Every Device
              </h2>
            </div>

            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[11px] font-medium ${
                unlocked
                  ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                  : 'border-white/10 bg-[#121216] text-zinc-400'
              }`}
            >
              {unlocked ? (
                <>
                  <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>ALL 3 DOWNLOADS UNLOCKED</span>
                </>
              ) : (
                <>
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>LOCKED • $5 LIFETIME ACCESS</span>
                </>
              )}
            </span>
          </div>

          {downloadToast && (
            <div className="mb-5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-300">
              {downloadToast}
            </div>
          )}

          <div className="grid gap-4 md:grid-cols-3">
            {PLATFORM_DOWNLOADS.map((item) => {
              const Icon =
                item.id === 'android' ? Smartphone : item.id === 'windows' ? Laptop : Apple;
              const isSelected = item.id === selectedPlatform;
              return (
                <article
                  key={item.id}
                  onClick={() => setSelectedPlatform(item.id)}
                  className={`flex flex-col justify-between rounded-2xl border p-5 transition cursor-pointer ${
                    isSelected
                      ? 'border-amber-500/50 bg-[#121218]'
                      : 'border-white/[0.08] bg-[#0D0D11] hover:border-white/20'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/[0.1] bg-[#18181E] text-amber-400">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <span className="font-mono rounded-md border border-white/[0.1] bg-[#070708] px-2.5 py-1 text-xs font-bold text-amber-300">
                        {item.format}
                      </span>
                    </div>

                    <div>
                      <h3 className="text-lg font-bold text-zinc-100">{item.os}</h3>
                      <p className="font-mono text-[11px] text-zinc-400">
                        {item.fileName} • {item.fileSize}
                      </p>
                      <p className="mt-1 text-[11px] text-zinc-500">{item.requirements}</p>
                    </div>

                    <ul className="space-y-1.5 pt-2 border-t border-white/[0.06] text-xs text-zinc-300">
                      {item.highlights.map((h) => (
                        <li key={h} className="flex items-start gap-2">
                          <Check className="mt-0.5 h-3 w-3 shrink-0 text-emerald-400" />
                          <span>{h}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDownload(item);
                    }}
                    className={`mt-5 flex h-10 w-full items-center justify-center gap-2 rounded-xl text-xs font-bold transition ${
                      unlocked
                        ? 'bg-emerald-500 text-zinc-950 hover:bg-emerald-400'
                        : 'border border-amber-500/40 bg-amber-500/12 text-amber-300 hover:bg-amber-500 hover:text-zinc-950'
                    }`}
                  >
                    {unlocked ? (
                      <>
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Download {item.format}</span>
                      </>
                    ) : (
                      <>
                        <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Unlock {item.format} ({STORE_CONFIG.priceLabel})</span>
                      </>
                    )}
                  </button>
                </article>
              );
            })}
          </div>
        </section>

        {/* Simple Comparison */}
        <section id="compare" className="border-b border-white/[0.08] px-4 py-10 sm:px-8">
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-amber-400">
            03 // WHY PAY ONCE
          </p>
          <h2 className="mt-1 mb-5 text-2xl font-bold uppercase tracking-tight text-zinc-100">
            Keep Your Clips. Keep Your Cash.
          </h2>

          <div className="overflow-x-auto rounded-xl border border-white/[0.08] bg-[#0D0D11]">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/[0.08] bg-[#121216] font-mono text-[11px] uppercase text-zinc-400">
                <tr>
                  <th className="px-4 py-3">Capability</th>
                  <th className="px-4 py-3 text-amber-400">Kinetix Local ({STORE_CONFIG.priceLabel} Once)</th>
                  <th className="px-4 py-3">Cloud Caption Apps ($29/mo)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06] text-zinc-300">
                <tr>
                  <td className="px-4 py-3 font-medium">Annual Cost</td>
                  <td className="px-4 py-3 font-bold text-emerald-400">$5 Total Forever</td>
                  <td className="px-4 py-3 text-zinc-500">$348 / year</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-medium">Video Privacy</td>
                  <td className="px-4 py-3 text-emerald-400">100% On-Device (Zero Upload)</td>
                  <td className="px-4 py-3 text-zinc-500">Uploaded to remote servers</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-medium">99 Languages (Tamil, Hindi, EN)</td>
                  <td className="px-4 py-3 text-zinc-100">Built-in Offline Whisper AI</td>
                  <td className="px-4 py-3 text-zinc-500">Metered per minute</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-medium">Watermarks &amp; Limits</td>
                  <td className="px-4 py-3 text-emerald-400">Zero Watermarks • Unlimited</td>
                  <td className="px-4 py-3 text-zinc-500">Watermarked on lower tiers</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="grid gap-8 px-4 py-10 sm:px-8 lg:grid-cols-12">
          <div className="lg:col-span-4 space-y-2">
            <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-amber-400">
              04 // QUESTIONS
            </p>
            <h2 className="text-2xl font-bold uppercase tracking-tight text-zinc-100">
              Instant Delivery
            </h2>
            <p className="text-xs leading-relaxed text-zinc-400">
              Pay once and grab whichever installer matches your phone or laptop.
            </p>
          </div>

          <div className="lg:col-span-8 space-y-2.5">
            {FAQ_ITEMS.map((item) => (
              <details
                key={item.q}
                className="group rounded-xl border border-white/[0.08] bg-[#101014] open:border-amber-500/40"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-4 py-3.5 text-sm font-semibold text-zinc-100">
                  <span>{item.q}</span>
                  <ChevronDown className="h-4 w-4 shrink-0 text-zinc-400 transition group-open:rotate-180 group-open:text-amber-400" />
                </summary>
                <p className="border-t border-white/[0.06] px-4 py-3 text-xs leading-relaxed text-zinc-400">
                  {item.a}
                </p>
              </details>
            ))}
          </div>
        </section>

        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] px-4 py-5 sm:px-8 font-mono text-[11px] text-zinc-500">
          <span>KINETIX LOCAL • {STORE_CONFIG.version} • $5 ONE-TIME</span>
          <span>ANDROID APK • WINDOWS EXE • MACOS DMG</span>
        </footer>
      </div>
    </div>
  );
}
