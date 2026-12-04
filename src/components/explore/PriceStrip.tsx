import type { Pick } from "@/types/picks";
import { formatPrice } from "@/lib/format";

/**
 * "Where do these sit on price?" — numbered dots on a single track, matching the card numbers.
 * Keeps the comparison glanceable without a full chart.
 */
export function PriceStrip({ picks }: { picks: Pick[] }) {
  const priced = picks
    .map((p, i) => ({ n: i + 1, amount: p.product.price?.amount, currency: p.product.price?.currency ?? "USD" }))
    .filter((p): p is { n: number; amount: number; currency: string } => p.amount != null);
  // Only compare like with like: keep the most common currency.
  const counts = new Map<string, number>();
  priced.forEach((p) => counts.set(p.currency, (counts.get(p.currency) ?? 0) + 1));
  const main = [...counts].sort((a, b) => b[1] - a[1])[0]?.[0];
  const same = priced.filter((p) => p.currency === main);
  if (same.length < 2) return null;

  const min = Math.min(...same.map((p) => p.amount));
  const max = Math.max(...same.map((p) => p.amount));
  const span = max - min || 1;
  const pos = (a: number) => 4 + ((a - min) / span) * 92; // keep dots off the very edges

  return (
    <figure className="rounded-lg bg-milk p-5 shadow-card" aria-label="Price comparison">
      <figcaption className="mb-4 flex items-baseline justify-between text-sm">
        <span className="font-medium">How the prices compare</span>
        <span className="text-roast">new, from the listed seller</span>
      </figcaption>
      <div className="relative h-10">
        <div className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-oat" />
        <div
          className="absolute top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-crema/35"
          style={{ left: `${pos(min)}%`, right: `${100 - pos(max)}%` }}
        />
        {same.map((p) => (
          <span
            key={p.n}
            title={formatPrice(p.amount, p.currency)}
            className="num absolute top-1/2 grid size-7 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 border-milk bg-crema text-xs text-white shadow-card"
            style={{ left: `${pos(p.amount)}%` }}
          >
            {p.n}
          </span>
        ))}
      </div>
      <div className="mt-2 flex justify-between text-sm">
        <span className="num">{formatPrice(min, main)}</span>
        <span className="num">{formatPrice(max, main)}</span>
      </div>
      <ul className="sr-only">
        {same.map((p) => (
          <li key={p.n}>
            Pick {p.n}: {formatPrice(p.amount, p.currency)}
          </li>
        ))}
      </ul>
    </figure>
  );
}
