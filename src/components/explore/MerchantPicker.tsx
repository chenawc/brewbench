import { useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import type { CatalogProduct } from "@/types/catalog";
import { productKey } from "@/components/equipment/ProductMatches";
import { formatPrice } from "@/lib/format";
import { cn } from "@/lib/cn";

interface Props {
  offers: CatalogProduct[];
  chosen: CatalogProduct;
  onChoose: (offer: CatalogProduct) => void;
  /** For labels: "Breville Bambino Plus". */
  name: string;
}

/**
 * "Sold by X · Compare 5 retailers": opens a list of every retailer with their price, and lets the
 * user choose where to buy. Cheapest US-dollar price is tagged; other currencies are shown as-is.
 */
export function MerchantPicker({ offers, chosen, onChoose, name }: Props) {
  const [open, setOpen] = useState(false);
  const chosenKey = productKey(chosen);
  // "Best price" is for new stock; refurbished and open-box are tagged instead.
  const cheapest = offers.filter((o) => o.price?.currency === "USD" && !o.condition).sort((a, b) => a.price!.amount - b.price!.amount)[0];
  const foreign = offers.some((o) => o.price && o.price.currency !== "USD");
  const listId = `merchants-${chosenKey.replace(/[^a-z0-9]/gi, "")}`;

  return (
    <div className="rounded-md bg-oat/60 text-sm">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls={listId}
        className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left hover:bg-oat"
      >
        <span className="min-w-0 flex-1 truncate">
          <span className="text-roast">Sold by </span>
          <span className="font-medium">{chosen.seller ?? "this retailer"}</span>
          {chosen.condition && <span className="text-roast"> · {chosen.condition.toLowerCase()}</span>}
        </span>
        <span className="shrink-0 text-xs font-medium text-crema">
          {open ? "Hide" : `Compare ${offers.length} retailers`}
        </span>
        <ChevronDown size={14} className={cn("shrink-0 text-crema transition-transform duration-200", open && "rotate-180")} aria-hidden />
      </button>

      {open && (
        <div id={listId} className="px-2 pb-2">
          <ul role="radiogroup" aria-label={`Retailers selling ${name}`} className="space-y-1">
            {offers.map((o) => {
              const key = productKey(o);
              const on = key === chosenKey;
              const best = o === cheapest && offers.length > 1;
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
                    <span className="min-w-0 flex-1 truncate">{o.seller ?? "Retailer"}</span>
                    {o.condition && <span className="shrink-0 rounded-full bg-honey/25 px-2 py-0.5 text-[11px] font-medium text-[#7a5a12] dark:text-honey">{o.condition}</span>}
                    {best && <span className="shrink-0 rounded-full bg-sage/15 px-2 py-0.5 text-[11px] font-medium text-[#4d6649] dark:text-sage">Best price</span>}
                    {o.price && <span className="num shrink-0">{formatPrice(o.price.amount, o.price.currency)}</span>}
                  </button>
                </li>
              );
            })}
          </ul>
          {foreign && <p className="mt-1.5 px-1 text-xs text-roast">Prices in other currencies aren't converted, and those shops may not ship to you.</p>}
        </div>
      )}
    </div>
  );
}
