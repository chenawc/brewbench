import { useState } from "react";
import { ArrowUpRight, Database, Star } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { ProductGroup } from "@/lib/catalogGroups";
import { cn } from "@/lib/cn";
import { track } from "@/lib/analytics";
import { ProductImage } from "./ProductImage";
import { specChips } from "./specChips";
import { english } from "@/lib/english";

const MAX_LISTINGS = 6;

/**
 * Expanded view of one product in the add-equipment picker: more photos, what we know about the
 * model, the catalog's features and description, and each retailer's own listing title, so the
 * user can check it really is the item they own.
 */
export function ProductDetails({ group, icon }: { group: ProductGroup; icon: LucideIcon }) {
  const { rep, listings, known } = group;

  // Photos: the main listing's gallery first, then other retailers' main shots (often other angles).
  const photos = [...new Set([rep.imageUrl, ...(rep.images ?? []), ...listings.map((l) => l.imageUrl)].filter((u): u is string => !!u))].slice(0, 6);
  const [photo, setPhoto] = useState(photos[0]);

  // Retailer text varies in quality; take it from the most-reviewed listing (usually an established
  // shop), and say whose words they are.
  const byReviews = [...listings].sort((a, b) => (b.rating?.count ?? 0) - (a.rating?.count ?? 0));
  const textSource = byReviews.find((l) => l.features?.length || l.description);
  const features = textSource?.features ?? [];
  const description = textSource?.description;
  const from = textSource?.seller ? ` · from ${textSource.seller}` : "";
  const rating = listings
    .map((l) => l.rating)
    .filter((r): r is NonNullable<typeof r> => !!r)
    .sort((a, b) => b.count - a.count)[0];
  const [moreText, setMoreText] = useState(false);

  return (
    <div className="space-y-4 text-sm">
      <div className="grid gap-3 sm:grid-cols-[160px_1fr]">
        <div className="space-y-2">
          <ProductImage
            key={photo}
            src={photo}
            alt={known ? `${known.brand} ${known.model}` : english(rep.title) ?? rep.title}
            fallbackIcon={icon}
            iconSize={32}
            className="aspect-square w-full max-w-[200px] rounded-md border border-foam"
          />
          {photos.length > 1 && (
            <div className="flex flex-wrap gap-1.5" aria-label="More photos">
              {photos.map((u, i) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => setPhoto(u)}
                  aria-label={`Photo ${i + 1}`}
                  aria-pressed={u === photo}
                  className={cn("rounded-sm border-2", u === photo ? "border-crema" : "border-transparent hover:border-foam")}
                >
                  <ProductImage src={u} alt="" fallbackIcon={icon} iconSize={12} className="size-9 rounded-[6px]" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="min-w-0 space-y-3">
          {known && (
            <div className="space-y-1.5">
              <p className="flex items-center gap-1.5 text-xs font-medium text-sage">
                <Database size={13} aria-hidden /> We know this model
              </p>
              <div className="flex flex-wrap gap-1.5">
                {specChips(known.spec).map((c) => (
                  <span key={c} className="rounded-full bg-oat px-2.5 py-0.5 text-xs">
                    {c}
                  </span>
                ))}
              </div>
            </div>
          )}
          {rating && (
            <p className="flex items-center gap-1 text-xs text-roast">
              <Star size={13} className="fill-crema text-crema" aria-hidden />
              <span className="num text-espresso">{rating.value.toFixed(1)}</span> from {rating.count.toLocaleString()} reviews
            </p>
          )}
          {features.length > 0 && (
            <div>
              <p className="eyebrow mb-1">Key features<span className="normal-case tracking-normal">{from}</span></p>
              <ul className="list-disc space-y-1 pl-4 text-roast marker:text-foam">
                {features.map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
            </div>
          )}
          {description && (
            <div>
              <p className="eyebrow mb-1">Description{!features.length && <span className="normal-case tracking-normal">{from}</span>}</p>
              <p className={cn("whitespace-pre-line text-roast", !moreText && "line-clamp-3")}>{description}</p>
              {description.length > 180 && (
                <button type="button" onClick={() => setMoreText((m) => !m)} className="mt-1 text-xs font-medium text-crema hover:underline">
                  {moreText ? "Show less" : "Read more"}
                </button>
              )}
            </div>
          )}
          {!known && !features.length && !description && (
            <p className="text-roast">The catalog didn't include more about this one. The retailer pages below have the full details.</p>
          )}
        </div>
      </div>

      <div>
        <p className="eyebrow mb-1.5">How retailers list it</p>
        <ul className="divide-y divide-foam rounded-sm border border-foam bg-milk">
          {listings.slice(0, MAX_LISTINGS).map((l) => (
            <li key={`${l.source}:${l.id}`} className="flex items-start gap-3 px-3 py-2">
              <span className="min-w-0 flex-1">
                <span className="block text-espresso">{english(l.title) ?? l.title}</span>
                {l.seller && <span className="block text-xs text-roast">{l.seller}</span>}
              </span>
              {l.url && (
                <a
                  href={l.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => track("owned_product_click", { store: l.seller, click_location: "equipment_form" })}
                  className="flex shrink-0 items-center gap-0.5 text-xs font-medium text-crema hover:underline"
                >
                  View <ArrowUpRight size={13} aria-hidden />
                  <span className="sr-only">(opens {l.seller ?? "retailer"} in a new tab)</span>
                </a>
              )}
            </li>
          ))}
        </ul>
        {listings.length > MAX_LISTINGS && <p className="mt-1 text-xs text-roast">and {listings.length - MAX_LISTINGS} more listings</p>}
      </div>
    </div>
  );
}
