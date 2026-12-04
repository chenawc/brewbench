import { useMemo } from "react";
import { formatPrice } from "@/lib/format";

interface PriceRangeProps {
  prices: number[];
  min: number;
  max: number;
  value: [number, number];
  onChange: (v: [number, number]) => void;
  step?: number;
  bins?: number;
}

/** Dual-thumb price slider with a histogram of products behind it. */
export function PriceRange({ prices, min, max, value, onChange, step = 10, bins = 16 }: PriceRangeProps) {
  const counts = useMemo(() => {
    const c = Array(bins).fill(0) as number[];
    const w = (max - min) / bins;
    prices.forEach((p) => {
      const i = Math.min(bins - 1, Math.max(0, Math.floor((p - min) / w)));
      c[i]++;
    });
    return c;
  }, [prices, min, max, bins]);
  const peak = Math.max(1, ...counts);
  const [lo, hi] = value;
  const binWidth = (max - min) / bins;

  return (
    <div className="space-y-3">
      <div className="flex h-16 items-end gap-1" aria-hidden>
        {counts.map((n, i) => {
          const start = min + i * binWidth;
          const active = start + binWidth > lo && start < hi;
          return (
            <div
              key={i}
              className="flex-1 rounded-t-[6px] transition-colors duration-150"
              style={{
                height: `${Math.max(8, (n / peak) * 100)}%`,
                background: active ? "var(--color-crema)" : "var(--color-foam)",
              }}
            />
          );
        })}
      </div>
      <div className="range-dual relative h-6">
        <div className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-oat" />
        <div
          className="absolute top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-crema"
          style={{ left: `${((lo - min) / (max - min)) * 100}%`, right: `${100 - ((hi - min) / (max - min)) * 100}%` }}
        />
        <input
          type="range"
          aria-label="Minimum price"
          min={min}
          max={max}
          step={step}
          value={lo}
          onChange={(e) => onChange([Math.min(+e.target.value, hi - step), hi])}
        />
        <input
          type="range"
          aria-label="Maximum price"
          min={min}
          max={max}
          step={step}
          value={hi}
          onChange={(e) => onChange([lo, Math.max(+e.target.value, lo + step)])}
        />
      </div>
      <div className="flex justify-between text-sm">
        <span className="num">{formatPrice(lo)}</span>
        <span className="num">{formatPrice(hi)}</span>
      </div>
    </div>
  );
}
