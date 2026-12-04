import { cn } from "@/lib/cn";

interface SpecMeterProps {
  label: string;
  value: number; // 0–max
  max?: number;
  caption?: string;
  className?: string;
}

/** Labelled 0–5 bar with a plain-language caption. */
export function SpecMeter({ label, value, max = 5, caption, className }: SpecMeterProps) {
  const pct = Math.max(0, Math.min(1, value / max)) * 100;
  return (
    <div className={cn("space-y-1.5", className)}>
      <div className="flex items-baseline justify-between text-sm">
        <span className="font-medium">{label}</span>
        <span className="num text-roast">
          {value}/{max}
        </span>
      </div>
      <div
        className="h-2.5 rounded-full bg-oat"
        role="meter"
        aria-label={label}
        aria-valuenow={value}
        aria-valuemin={0}
        aria-valuemax={max}
      >
        <div
          className="h-full rounded-full bg-crema transition-[width] duration-[var(--dur-chart)] ease-[var(--ease-settle)]"
          style={{ width: `${pct}%` }}
        />
      </div>
      {caption && <p className="text-xs text-roast">{caption}</p>}
    </div>
  );
}
