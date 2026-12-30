import { ArrowUpRight, BadgeCheck, Pencil, SlidersHorizontal, Trash2 } from "lucide-react";
import { buildSetup, lookupEntry } from "@/lib/compat/resolve";
import { Card } from "@/components/ui";
import { equipmentTypeById } from "@/data/equipmentTypes";
import { formatPrice } from "@/lib/format";
import { isPlausiblePrice } from "@/lib/plausible";
import type { EquipmentItem } from "@/types/equipment";
import { ProductImage } from "./ProductImage";
import { specChips } from "./specChips";
import { english, sellerName } from "@/lib/english";
import { ownedGear, track } from "@/lib/analytics";

const setupKey = { "espresso-machine": "machine", grinder: "grinder", scale: "scale", brewer: "brewer", kettle: "kettle" } as const;

export function EquipmentCard({ item, onRemove, onEdit }: { item: EquipmentItem; onRemove: () => void; onEdit: () => void }) {
  const { label, icon } = equipmentTypeById[item.type];
  const p = item.product;
  // Resolved specs (database, the user's details, or assumptions) for compatibility.
  const key = setupKey[item.type as keyof typeof setupKey];
  const owned = key ? buildSetup([item])[key] : undefined;
  // Our clean name for the matched product, instead of the merchant's listing title.
  const known = p ? lookupEntry(item.type, p.brand || item.brand, "", p.title) : undefined;
  // Hide a listing price too low to be the real thing (a part or bad data).
  const price = p?.price && isPlausiblePrice(item.type, p.price) ? p.price : undefined;

  return (
    <Card className="flex flex-col gap-4 p-4">
      <div className="relative">
        <ProductImage
          src={p?.imageUrl}
          alt={english(p?.title) ?? `${item.brand} ${item.model}`}
          fallbackIcon={icon}
          iconSize={40}
          className="aspect-[4/3] w-full rounded-md border border-foam"
        />
        <div className="absolute right-2 top-2 flex gap-2">
          <button
            type="button"
            onClick={onEdit}
            aria-label={`Edit ${item.brand} ${item.model}`}
            className="grid size-10 place-items-center rounded-full bg-milk/90 text-roast shadow-card transition-colors hover:bg-milk hover:text-espresso"
          >
            <Pencil size={17} aria-hidden />
          </button>
          <button
            type="button"
            onClick={onRemove}
            aria-label={`Remove ${item.brand} ${item.model}`}
            className="grid size-10 place-items-center rounded-full bg-milk/90 text-roast shadow-card transition-colors hover:bg-milk hover:text-berry"
          >
            <Trash2 size={18} aria-hidden />
          </button>
        </div>
      </div>

      <div className="space-y-1 px-2">
        <p className="eyebrow">{label}</p>
        <h3 className="text-lg font-semibold leading-snug">
          {item.brand} {item.model}
        </h3>
        {p && (
          <p className="flex items-start gap-1.5 text-sm text-roast">
            <BadgeCheck size={16} className="mt-0.5 shrink-0 text-sage" aria-label="Matched product" />
            <span className="line-clamp-2" title={known ? `As listed: ${p.title}` : undefined}>
              {known ? `Matched to ${known.brand} ${known.model}` : english(p.title) ?? p.title}
            </span>
          </p>
        )}
        {(item.yearAcquired || price) && (
          <p className="text-sm text-roast">
            {item.yearAcquired && <>Since {item.yearAcquired}</>}
            {item.yearAcquired && price && " · "}
            {price && (
              <>
                about <span className="num text-espresso">{formatPrice(price.amount, price.currency)}</span> new
              </>
            )}
          </p>
        )}
        {item.notes && <p className="text-sm text-roast">{item.notes}</p>}
      </div>

      {owned &&
        (owned.source === "assumed" ? (
          <button
            type="button"
            onClick={onEdit}
            className="mx-2 flex items-start gap-2 rounded-md bg-honey/15 px-3 py-2 text-left text-xs text-espresso transition-colors hover:bg-honey/25"
          >
            <SlidersHorizontal size={14} className="mt-0.5 shrink-0 text-[#7a5a12] dark:text-honey" aria-hidden />
            <span>
              We don't know this model yet. <span className="font-semibold underline">Add its {listOf(owned.assumed)}</span> for
              better-matched picks.
            </span>
          </button>
        ) : (
          <ul className="mx-2 flex flex-wrap gap-1.5" aria-label="Specs used for matching">
            {specChips(owned.spec).map((c) => (
              <li key={c} className="rounded-full bg-oat px-2.5 py-1 text-xs text-roast">
                {c}
              </li>
            ))}
          </ul>
        ))}

      {p?.url && (
        <a
          href={p.url}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => track("owned_product_click", { ...ownedGear(item), store: p.seller, click_location: "my_equipment" })}
          className="mx-2 mt-auto inline-flex items-center gap-1 self-start text-sm font-medium text-crema hover:text-crema-deep"
        >
          View product{p.seller ? ` at ${sellerName(p.seller, p.url)}` : ""}
          <ArrowUpRight size={16} aria-hidden />
        </a>
      )}
    </Card>
  );
}

/** "basket type, basket size and portafilter mount" */
const listOf = (a: string[]) => (a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} and ${a[a.length - 1]}`);
