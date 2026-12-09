import { Palette, Ruler, TriangleAlert } from "lucide-react";
import type { OrderChoice } from "@/types/catalog";
import type { Want } from "@/lib/compat/types";
import { cn } from "@/lib/cn";
import { english, optionName } from "@/lib/english";

/**
 * What to order from this listing: the size (or capacity, or voltage) that fits, in the store's own
 * words, plus choices left to the shopper. Shown on kit cards, pick cards and in the cart, so the
 * size never hides in an explanation. The listing's link already goes to the variant shown.
 *
 *   Size 53.3mm  (fits your 54 mm basket)
 *   Color Black · 4 options
 *   Choose Size on the store's page: 01, 02, 03
 */
export function OrderOptions({ order, want, className }: { order?: OrderChoice[]; want?: Want; className?: string }) {
  // Older cart items and non-Shopify listings have no `order`: fall back to the size the fit check asked for.
  const raw: OrderChoice[] = order?.length ? order : want ? [{ name: "Size", label: want.label, kind: "open", why: want.why }] : [];
  // Cart items saved before store text was translated may still carry it ("顏色 米白色").
  const lines = raw.map((o) => ({
    ...o,
    name: optionName(o.name, o.values),
    label: english(o.label) ?? "",
    values: o.values && nonEmpty([...new Set(o.values.map((v) => english(v) ?? "").filter(Boolean))]),
  }));
  if (!lines.length) return null;
  return (
    <ul className={cn("flex flex-wrap gap-1.5 text-xs", className)} aria-label="What to order">
      {lines.map((o, n) => (
        <li key={`${o.name}-${n}`}>
          <Line o={o} />
        </li>
      ))}
    </ul>
  );
}

const nonEmpty = (a: string[]) => (a.length ? a : undefined);

function Line({ o }: { o: OrderChoice }) {
  if (o.kind === "fit" || o.kind === "set")
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-crema/12 px-2 py-0.5 font-medium text-crema-deep dark:text-crema" title={o.why}>
        <Ruler size={12} aria-hidden />
        {o.name} {o.label}
        {o.why && <span className="sr-only"> ({o.why})</span>}
      </span>
    );
  if (o.kind === "cosmetic")
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-oat px-2 py-0.5 text-roast" title="Change it on the store's page if you prefer another">
        <Palette size={12} aria-hidden />
        {o.name} {o.label}
        {o.values && o.values.length > 1 && <span className="opacity-80"> · {o.values.length} options</span>}
      </span>
    );
  // open: it matters, but the shopper picks on the store's page.
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-honey/20 px-2 py-0.5 text-[#7a5a12] dark:text-honey" title={o.why}>
      <TriangleAlert size={12} aria-hidden />
      {o.values ? (
        <>
          Choose {o.name.toLowerCase()} on the store's page: {o.values.slice(0, 4).join(", ")}
          {o.values.length > 4 ? "…" : ""}
        </>
      ) : (
        <>
          Choose the {[o.label, o.name.toLowerCase()].filter(Boolean).join(" ")} on the store's page
        </>
      )}
    </span>
  );
}
