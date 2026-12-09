import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Cpu } from 'lucide-react';

interface ProcessingScanProps {
  fileName: string;
  stageLabel?: string;
}

const DEFAULT_STAGES = [
  'Decoding audio stream',
  'Analyzing speech & silent pauses',
  'Preparing offline Whisper studio',
];

export function ProcessingScan({ fileName, stageLabel }: ProcessingScanProps) {
  const [stageIdx, setStageIdx] = useState(0);

  useEffect(() => {
    const t1 = setTimeout(() => setStageIdx(1), 280);
    const t2 = setTimeout(() => setStageIdx(2), 560);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);

  return (
    <main className="relative flex flex-1 items-center justify-center bg-[#070708] px-4 py-10">
      <motion.div
        initial={{ opacity: 0, scale: 0.97 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.98 }}
        className="w-full max-w-md rounded-2xl border border-white/[0.1] bg-[#121216]/95 p-7 shadow-[0_24px_70px_rgba(0,0,0,0.7)] backdrop-blur-xl"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-amber-500/35 bg-amber-500/15 text-amber-400">
              <Cpu className="h-4 w-4 animate-pulse" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-zinc-100">{fileName}</p>
              <p className="font-mono-tech text-[11px] text-emerald-400">ON-DEVICE AUDIO ENGINE</p>
            </div>
          </div>
          <span className="font-mono-tech shrink-0 text-xs font-semibold text-amber-400">
            {Math.min(100, (stageIdx + 1) * 33)}%
          </span>
        </div>

        <div className="relative my-6 flex h-16 items-center justify-between gap-1 overflow-hidden rounded-xl border border-white/[0.06] bg-[#070708] px-3">
          {Array.from({ length: 32 }, (_, i) => (
            <motion.span
              key={i}
              initial={{ scaleY: 0.25 }}
              animate={{
                scaleY: [0.22, 0.35 + ((i * 19) % 7) * 0.1, 0.25],
              }}
              transition={{
                duration: 0.7,
                repeat: Infinity,
                delay: i * 0.02,
                ease: 'easeInOut',
              }}
              className="w-1.5 flex-1 origin-center rounded-full bg-amber-400/80"
              style={{ height: '72%' }}
            />
          ))}
          <motion.div
            initial={{ x: '-100%' }}
            animate={{ x: '220%' }}
            transition={{ duration: 0.9, repeat: Infinity, ease: 'easeInOut' }}
            className="pointer-events-none absolute inset-y-0 w-24 bg-gradient-to-r from-transparent via-amber-400/25 to-transparent"
          />
        </div>

        <div className="space-y-1.5">
          <p className="font-mono-tech text-xs text-zinc-200">
            {stageLabel || DEFAULT_STAGES[stageIdx]}
          </p>
          <p className="text-[11px] text-zinc-500">Zero network transfer — processing local media buffer.</p>
        </div>
      </motion.div>
    </main>
  );
}
