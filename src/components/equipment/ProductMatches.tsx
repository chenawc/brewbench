import { useState } from "react";
import { Check, ChevronDown, Loader2, PenLine } from "lucide-react";
import { ProductDetails } from "./ProductDetails";
import type { CatalogProduct } from "@/types/catalog";
import type { LucideIcon } from "lucide-react";
import type { EquipmentType } from "@/types/equipment";
import { groupListings, type ProductGroup } from "@/lib/catalogGroups";
import { cn } from "@/lib/cn";
import { ProductImage } from "./ProductImage";
import { english } from "@/lib/english";

export const sourceLabel: Record<CatalogProduct["source"], string> = { shopify: "Shopify", channel3: "Channel3" };

interface Props {
  status: "idle" | "loading" | "done" | "error";
  results: CatalogProduct[];
  /** Selected product key (`source:id`), or null for "use my own entry". */
  selected: string | null;
  onSelect: (key: string | null) => void;
  icon: LucideIcon;
  customLabel: string;
  type: EquipmentType;
  /** Brand as typed, used to recognise models in listing titles. */
  brand: string;
}

export const productKey = (p: CatalogProduct) => `${p.source}:${p.id}`;

/** "Sold by A", "Sold by A and B", "Sold by A and 4 other retailers". */
function soldBy(g: ProductGroup) {
  const [first, second] = g.sellers;
  const n = g.sellers.length;
  if (!first) return g.listings.length > 1 ? `Found in ${g.listings.length} listings` : "Found in product catalogs";
  if (n === 1) return `Sold by ${first}`;
  if (n === 2) return `Sold by ${first} and ${second}`;
  return `Sold by ${first} and ${n - 1} other retailers`;
}

/** "Is it one of these?" picker shown in the add-equipment form. */
export function ProductMatches({ status, results, selected, onSelect, icon, customLabel, type, brand }: Props) {
  // Which product rows have their details open.
  const [open, setOpen] = useState<Set<string>>(new Set());
  const toggle = (k: string) =>
    setOpen((o) => {
      const next = new Set(o);
      if (next.has(k)) next.delete(k);
      else next.add(k);
      return next;
    });

  if (status === "idle") return null;

  if (status === "loading" && results.length === 0) {
    return (
      <p className="flex items-center gap-2 rounded-md bg-oat px-4 py-3 text-sm text-roast" role="status">
        <Loader2 size={16} className="animate-spin" aria-hidden /> Looking for this product…
      </p>
    );
  }

  if (results.length === 0) {
    return (
      <p className="rounded-md bg-oat px-4 py-3 text-sm text-roast" role="status">
        {status === "error"
          ? "We couldn't search product catalogs just now. You can still add it as your own entry."
          : "No exact match in our catalogs. That's fine, we'll save it as you typed it."}
      </p>
    );
  }

  const option = (key: string | null, body: React.ReactNode, group?: ProductGroup) => {
    const isOn = selected === key;
    const expanded = !!group && open.has(group.key);
    const panelId = group && `details-${group.key.replace(/[^a-z0-9]/gi, "")}`;
    return (
      <div
        key={group?.key ?? "custom"}
        className={cn(
          "rounded-md border transition-colors duration-150",
          isOn ? "border-crema bg-crema/8 ring-1 ring-crema" : "border-foam",
        )}
      >
        <label className={cn("flex cursor-pointer items-center gap-3 rounded-md p-2.5 pr-4", !isOn && "hover:bg-oat")}>
          <input type="radio" name="catalog-match" className="sr-only" checked={isOn} onChange={() => onSelect(key)} />
          {body}
          <span
            className={cn(
              "ml-auto grid size-6 shrink-0 place-items-center rounded-full border-2",
              isOn ? "border-crema bg-crema text-white" : "border-foam",
            )}
            aria-hidden
          >
            {isOn && <Check size={14} strokeWidth={3} />}
          </span>
        </label>
        {group && (
          <>
            <button
              type="button"
              onClick={() => toggle(group.key)}
              aria-expanded={expanded}
              aria-controls={panelId}
              className="mb-2 ml-[78px] flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium text-crema hover:bg-oat"
            >
              {expanded ? "Hide details" : "Show details"}
              <ChevronDown size={14} className={cn("transition-transform duration-200", expanded && "rotate-180")} aria-hidden />
            </button>
            {expanded && (
              <div id={panelId} className="border-t border-foam px-3 pb-4 pt-3 sm:px-4">
                <ProductDetails group={group} icon={icon} />
              </div>
            )}
          </>
        )}
      </div>
    );
  };

  return (
    <fieldset className="space-y-2">
      <legend className="mb-2 flex items-center gap-2 text-sm font-medium">
        Is it one of these?
        {status === "loading" && <Loader2 size={14} className="animate-spin text-roast" aria-label="Updating" />}
      </legend>
      <div className="space-y-2">
        {groupListings(type, brand, results).map((g) => {
          // A group is on when the stored listing is any of its merchants' listings.
          const on = g.listings.find((l) => productKey(l) === selected);
          return option(
            on ? productKey(on) : productKey(g.rep),
            <>
              <ProductImage src={g.rep.imageUrl} alt="" fallbackIcon={icon} className="size-14 shrink-0 rounded-sm border border-foam" iconSize={20} />
              <span className="min-w-0">
                {g.known ? (
                  <span className="block text-sm leading-snug">
                    <span className="text-roast">{g.known.brand}</span> <span className="font-medium">{g.known.model}</span>
                  </span>
                ) : (
                  <span className="line-clamp-2 text-sm font-medium leading-snug">{english(g.rep.title) ?? g.rep.title}</span>
                )}
                <span className="mt-0.5 block truncate text-xs text-roast">{soldBy(g)}</span>
              </span>
            </>,
            g,
          );
        })}
        {option(
          null,
          <>
            <span className="grid size-14 shrink-0 place-items-center rounded-sm bg-oat text-roast">
              <PenLine size={20} aria-hidden />
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-medium">None of these</span>
              <span className="block truncate text-xs text-roast">Save “{customLabel}” as I typed it</span>
            </span>
          </>,
        )}
      </div>
    </fieldset>
  );
}
