import { useEffect, useId, useRef } from 'react';

interface SliderFieldProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  formatValue?: (val: number) => string;
  onChange: (next: number) => void;
}

export function SliderField({
  label,
  value,
  min,
  max,
  step = 1,
  unit = '',
  formatValue,
  onChange,
}: SliderFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const id = useId();
  const display = formatValue ? formatValue(value) : `${value}${unit}`;

  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.setProperty('--attr-min', String(min));
    el.style.setProperty('--attr-max', String(max));
    el.style.setProperty('--control-value', String(value));
  }, [value, min, max]);

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2 text-xs">
        <label htmlFor={id} className="font-medium text-zinc-300">
          {label}
        </label>
        <span className="font-mono-tech text-[11px] font-semibold text-amber-400">{display}</span>
      </div>
      <input
        ref={inputRef}
        id={id}
        type="range"
        className="kinetix-slider"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-valuetext={display}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </div>
  );
}
