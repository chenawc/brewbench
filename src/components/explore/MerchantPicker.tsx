import { useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import type { CatalogProduct } from "@/types/catalog";
import { productKey } from "@/components/equipment/ProductMatches";
import { formatPrice } from "@/lib/format";
import { looksForeign } from "@/lib/market";
import { lowestOffer, storeCount } from "@/lib/offers";
import { trustCaution } from "@/lib/storeTrust";
import { cn } from "@/lib/cn";
import { track } from "@/lib/analytics";

interface Props {
  offers: CatalogProduct[];
  chosen: CatalogProduct;
  onChoose: (offer: CatalogProduct) => void;
  /** For labels: "Breville Bambino Plus". */
  name: string;
}

/** "Free shipping" / "+ $7.99 shipping" when the store lists it; nothing when it doesn't. */
export function shippingLabel(p: CatalogProduct): string | undefined {
  const s = p.shippingCost;
  if (!s) return undefined;
  return s.amount === 0 ? "Free shipping" : `+ ${formatPrice(s.amount, s.currency)} shipping`;
}

/**
 * "Compare 5 stores": opens the stores that ship to the US (the server already dropped the rest),
 * cheapest delivered price first, and lets the user choose where to buy. The card says which store
 * and how its price compares (PriceStanding).
 */
export function MerchantPicker({ offers, chosen, onChoose, name }: Props) {
  const [open, setOpen] = useState(false);
  const chosenKey = productKey(chosen);
  // "Best price" = the cheapest new listing from a US store, including listed shipping (the server's default
  // uses the same rule). Refurbished, open-box and stores abroad are tagged instead.
  const best = lowestOffer(offers);
  const stores = storeCount(offers);
  const listId = `merchants-${chosenKey.replace(/[^a-z0-9]/gi, "")}`;

  return (
    <div className={cn("rounded-md text-sm", open && "bg-oat/60")}>
      <button
        type="button"
        onClick={() => {
          if (!open) track("compare_stores", { product: name, store_count: stores });
          setOpen(!open);
        }}
        aria-expanded={open}
        aria-controls={listId}
        className="flex h-9 w-full items-center justify-center gap-1.5 rounded-md border border-crema/40 bg-milk px-3 text-sm font-medium text-crema transition-colors duration-150 hover:border-crema hover:bg-crema/5"
      >
        {open ? "Hide stores" : `Compare ${stores} stores`}
        <ChevronDown size={16} className={cn("shrink-0 transition-transform duration-200", open && "rotate-180")} aria-hidden />
      </button>

      {open && (
        <div id={listId} className="px-2 pb-2 pt-2">
          <ul role="radiogroup" aria-label={`Stores selling ${name}`} className="space-y-1">
            {offers.map((o) => {
              const key = productKey(o);
              const on = key === chosenKey;
              const isBest = o === best && offers.length > 1;
              const ship = shippingLabel(o);
              const caution = trustCaution(o);
              return (
                <li key={key}>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => onChoose(o)}
                    className={cn(
                      "flex w-full items-start gap-2.5 rounded-sm border px-2.5 py-2 text-left transition-colors duration-150",
                      on ? "border-crema bg-milk ring-1 ring-crema" : "border-transparent bg-milk/70 hover:border-foam hover:bg-milk",
                    )}
                  >
                    <span
                      className={cn(
                        "grid size-5 shrink-0 place-items-center rounded-full border-2",
                        on ? "border-crema bg-crema text-white" : "border-foam",
                      )}
                      aria-hidden
                    >
                      {on && <Check size={12} strokeWidth={3} />}
                    </span>
                    {/* Name gets the whole row (narrow cards would split it mid-word); price, shipping and tags go underneath. */}
                    <span className="min-w-0 flex-1">
                      <span className="block">{o.seller ?? "Store"}</span>
                      <span className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-roast">
                        {o.price && <span className="num text-sm text-espresso">{formatPrice(o.price.amount, o.price.currency)}</span>}
                        {ship && <span>{ship}</span>}
                        {isBest && <span className="whitespace-nowrap rounded-full bg-sage/15 px-2 py-0.5 text-[11px] font-medium text-[#4d6649] dark:text-sage">Best price</span>}
                        {o.condition && <span className="whitespace-nowrap rounded-full bg-honey/25 px-2 py-0.5 text-[11px] font-medium text-[#7a5a12] dark:text-honey">{o.condition}</span>}
                        {looksForeign(o) && <span className="whitespace-nowrap rounded-full bg-oat px-2 py-0.5 text-[11px] font-medium text-roast">Ships from abroad</span>}
                        {caution && (
                          <span
                            className="whitespace-nowrap rounded-full bg-honey/25 px-2 py-0.5 text-[11px] font-medium text-[#7a5a12] dark:text-honey"
                            title={o.trustWhy?.length ? `Why: ${o.trustWhy.join(", ")}` : undefined}
                          >
                            {caution[0].toUpperCase() + caution.slice(1)}
                          </span>
                        )}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          <p className="mt-1.5 px-1 text-xs text-roast">Stores that ship to the US. Best price includes shipping where the store lists it. Stores abroad may add import fees, and their electrical gear may be built for 230 V. Less-known stores and unusually low prices are never our best price: check the listing before buying.</p>
        </div>
      )}
    </div>
  );
}
