import { useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import type { CatalogProduct } from "@/types/catalog";
import { productKey } from "@/components/equipment/ProductMatches";
import { formatPrice } from "@/lib/format";
import { looksForeign, totalPrice } from "@/lib/market";
import { cn } from "@/lib/cn";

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
 * "Sold by X · Compare 5 retailers": opens the retailers that ship to the US (the server already dropped
 * the rest), cheapest delivered price first, and lets the user choose where to buy.
 */
export function MerchantPicker({ offers, chosen, onChoose, name }: Props) {
  const [open, setOpen] = useState(false);
  const chosenKey = productKey(chosen);
  // "Best price" = the cheapest new listing from a US store, including listed shipping (the server's default
  // uses the same rule). Refurbished, open-box and stores abroad are tagged instead.
  const newOffers = offers.filter((o) => o.price && !o.condition).sort((a, b) => totalPrice(a) - totalPrice(b));
  const best = newOffers.find((o) => !looksForeign(o)) ?? newOffers[0];
  const listId = `merchants-${chosenKey.replace(/[^a-z0-9]/gi, "")}`;

  return (
    <div className="rounded-md bg-oat/60 text-sm">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls={listId}
        className="w-full rounded-md px-3 py-2 text-left hover:bg-oat"
      >
        {/* Two lines so the seller's name isn't squeezed out in narrow cards. */}
        <span className="block truncate">
          <span className="text-roast">Sold by </span>
          <span className="font-medium">{chosen.seller ?? "this retailer"}</span>
          {chosen.condition && <span className="text-roast"> · {chosen.condition.toLowerCase()}</span>}
          {looksForeign(chosen) && <span className="text-roast"> · ships from abroad</span>}
        </span>
        <span className="mt-0.5 flex items-center gap-1 text-xs font-medium text-crema">
          {open ? "Hide retailers" : `Compare ${offers.length} retailers`}
          <ChevronDown size={14} className={cn("shrink-0 transition-transform duration-200", open && "rotate-180")} aria-hidden />
        </span>
      </button>

      {open && (
        <div id={listId} className="px-2 pb-2">
          <ul role="radiogroup" aria-label={`Retailers selling ${name}`} className="space-y-1">
            {offers.map((o) => {
              const key = productKey(o);
              const on = key === chosenKey;
              const isBest = o === best && offers.length > 1;
              const ship = shippingLabel(o);
              return (
                <li key={key}>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => onChoose(o)}
                    className={cn(
                      "flex w-full items-center gap-2.5 rounded-sm border px-2.5 py-2 text-left transition-colors duration-150",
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
                    {/* Name on its own line; shipping and tags wrap underneath, so narrow cards never squeeze the name out. */}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate">{o.seller ?? "Retailer"}</span>
                      {(ship || isBest || o.condition || looksForeign(o)) && (
                        <span className="mt-0.5 flex flex-wrap items-center gap-1 text-xs text-roast">
                          {ship && <span className="mr-0.5">{ship}</span>}
                          {isBest && <span className="whitespace-nowrap rounded-full bg-sage/15 px-2 py-0.5 text-[11px] font-medium text-[#4d6649] dark:text-sage">Best price</span>}
                          {o.condition && <span className="whitespace-nowrap rounded-full bg-honey/25 px-2 py-0.5 text-[11px] font-medium text-[#7a5a12] dark:text-honey">{o.condition}</span>}
                          {looksForeign(o) && <span className="whitespace-nowrap rounded-full bg-oat px-2 py-0.5 text-[11px] font-medium text-roast">Ships from abroad</span>}
                        </span>
                      )}
                    </span>
                    {o.price && <span className="num shrink-0 self-start">{formatPrice(o.price.amount, o.price.currency)}</span>}
                  </button>
                </li>
              );
            })}
          </ul>
          <p className="mt-1.5 px-1 text-xs text-roast">Retailers that ship to the US. Best price includes shipping where the store lists it. Stores abroad may add import fees, and their electrical gear may be built for 230 V.</p>
        </div>
      )}
    </div>
  );
}
