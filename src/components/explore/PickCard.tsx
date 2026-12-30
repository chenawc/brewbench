import { useState } from "react";
import { ArrowUpRight, Check, Repeat, ShoppingBag, Star } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { Pick, PickRating, Tier } from "@/types/picks";
import type { EquipmentType } from "@/types/equipment";
import { cartId, type CartItem } from "@/types/cart";
import { useCart } from "@/hooks/useCart";
import { Card, buttonStyles } from "@/components/ui";
import { ProductImage } from "@/components/equipment/ProductImage";
import { formatPrice } from "@/lib/format";
import { looksForeign } from "@/lib/market";
import { priceStanding } from "@/lib/offers";
import { trustCaution } from "@/lib/storeTrust";
import { cn } from "@/lib/cn";
import { track, trackStoreClick } from "@/lib/analytics";
import { tierLabel } from "./tiers";
import { FitBadge, FitDetails } from "./FitDetails";
import { MerchantPicker, shippingLabel } from "./MerchantPicker";
import { OrderOptions } from "./OrderOptions";
import type { CatalogProduct } from "@/types/catalog";

const tierTone: Record<Tier, string> = {
  value: "bg-sage/15 text-[#4d6649] dark:text-sage",
  mid: "bg-honey/25 text-[#7a5a12] dark:text-honey",
  premium: "bg-crema/15 text-crema-deep dark:text-crema",
};

interface PickCardProps {
  pick: Pick;
  n: number;
  icon: LucideIcon;
  type: EquipmentType;
  /** When the cart already fills this need, adding swaps this pick in for that item. */
  swapFor?: CartItem;
}

export function PickCard({ pick, n, icon, type, swapFor }: PickCardProps) {
  const cart = useCart();
  const id = cartId(type, pick.brand, pick.model);
  const inCart = cart.has(id);
  // Which retailer to buy from: their choice here, else what's in their cart, else our default.
  const [picked, setPicked] = useState<CatalogProduct | null>(null);
  const p = picked ?? cart.items.find((i) => i.id === id)?.product ?? pick.product;
  const choose = (offer: CatalogProduct) => {
    setPicked(offer);
    track("store_select", { store: offer.seller, product: `${pick.brand} ${pick.model}`, category: type });
    if (inCart) cart.update(id, { product: offer });
  };
  const add = () => {
    if (swapFor) cart.remove(swapFor.id);
    cart.add({ id, type, brand: pick.brand, model: pick.model, tier: pick.tier, product: p, addedAt: new Date().toISOString() });
  };
  return (
    <Card interactive className="flex flex-col gap-4 p-4">
      <div className="relative">
        <ProductImage
          src={pick.product.imageUrl ?? p.imageUrl}
          alt={`${pick.brand} ${pick.model}`}
          fallbackIcon={icon}
          iconSize={40}
          className="aspect-square w-full rounded-md border border-foam"
        />
        <span className="num absolute left-2 top-2 grid size-7 place-items-center rounded-full bg-crema text-xs text-white shadow-card">
          {n}
        </span>
        <span className={cn("absolute right-2 top-2 rounded-full px-2.5 py-1 text-xs font-semibold", tierTone[pick.tier])}>
          {tierLabel[pick.tier]}
        </span>
      </div>
      <div className="space-y-1.5 px-1">
        <p className="eyebrow">{pick.brand}</p>
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="text-lg font-semibold leading-snug">{pick.model}</h3>
          {p.price && (
            <span className="shrink-0 text-right">
              <span className="num block">{formatPrice(p.price.amount, p.price.currency)}</span>
              {shippingLabel(p) && <span className="block text-xs text-roast">{shippingLabel(p)}</span>}
            </span>
          )}
        </div>
        <PriceStanding offers={pick.offers ?? []} chosen={p} />
        <Rating rating={pick.rating} />
        <OrderOptions order={p.order} want={pick.fit.want} className="pt-1" />
        <p className="pt-1 text-sm">
          <span className="font-medium text-espresso">Our take: </span>
          <span className="text-roast">{pick.verdict ?? pick.why}</span>
        </p>
        {pick.offers && pick.offers.length > 1 && (
          <div className="pt-1.5">
            <MerchantPicker offers={pick.offers} chosen={p} onChoose={choose} name={`${pick.brand} ${pick.model}`} />
          </div>
        )}
      </div>
      <div className="space-y-2.5 border-t border-foam px-1 pt-3">
        <FitBadge fit={pick.fit} />
        <FitDetails fit={pick.fit} name={`${pick.brand} ${pick.model}`} />
      </div>
      <div className="mt-auto px-1">
        {inCart ? (
          <button
            type="button"
            onClick={() => cart.remove(id)}
            className={cn(buttonStyles({ variant: "secondary" }), "h-10 w-full border-sage text-sm text-[#4d6649] hover:bg-sage/10 dark:text-sage")}
            aria-label={`In cart. Remove ${pick.brand} ${pick.model} from cart`}
          >
            <Check size={16} strokeWidth={3} aria-hidden /> In cart · Remove
          </button>
        ) : (
          <button type="button" onClick={add} className={cn(buttonStyles(), "h-10 w-full text-sm")}>
            {swapFor ? <Repeat size={16} aria-hidden /> : <ShoppingBag size={16} aria-hidden />}
            {swapFor ? `Swap in for ${swapFor.brand} ${swapFor.model}` : "Add to cart"}
          </button>
        )}
      </div>
      {p.url && (
        <a
          href={p.url}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => trackStoreClick("explore", { type, brand: pick.brand, model: pick.model, product: p })}
          className="mx-1 -mt-1 inline-flex items-center gap-1 self-start text-sm font-medium text-crema hover:text-crema-deep"
        >
          {p.seller ? `See it at ${p.seller}` : "View product"}
          <ArrowUpRight size={16} aria-hidden />
          <span className="sr-only">(opens in a new tab)</span>
        </a>
      )}
    </Card>
  );
}

/** Fewer reviews than this and we say so, rather than let a perfect 5.0 from 3 people look solid. */
const FEW_REVIEWS = 20;

/**
 * Where this store's price stands: "Lowest price of 8 stores · Best Buy", "$20 above the lowest of
 * 8 stores · Seattle Coffee Gear" (when the shopper chose another store), or "Only at SharkNinja".
 */
function PriceStanding({ offers, chosen }: { offers: CatalogProduct[]; chosen: CatalogProduct }) {
  if (!chosen.price) return null;
  const { stores, lowest, over } = priceStanding(offers, chosen);
  const store = chosen.seller ?? "this store";
  const extra = [chosen.condition?.toLowerCase(), looksForeign(chosen) ? "ships from abroad" : undefined, trustCaution(chosen)].filter(Boolean);
  const tail = extra.length ? ` · ${extra.join(" · ")}` : "";
  if (stores <= 1) return <p className="text-xs text-roast">Only at <span className="font-medium text-espresso">{store}</span>{tail}</p>;
  return (
    <p className="text-xs text-roast">
      {lowest ? (
        <span className="font-medium text-[#4d6649] dark:text-sage">Lowest price of {stores} stores</span>
      ) : over < 0.5 ? (
        // A less-known store or an unusually low price: cheaper, but not "the lowest price".
        <span>Compared with {stores} stores</span>
      ) : (
        <span>
          <span className="num">{formatPrice(over, chosen.price.currency)}</span> above the lowest of {stores} stores
        </span>
      )}
      {" · "}
      <span className="font-medium text-espresso">{store}</span>
      {tail}
    </p>
  );
}

/** "★ 4.7 · 1,240 reviews", combined across stores. */
function Rating({ rating }: { rating?: PickRating }) {
  if (!rating) return <p className="text-xs text-roast/80">No buyer ratings in our catalogs yet</p>;
  const { value, count } = rating;
  const few = count < FEW_REVIEWS;
  return (
    <p
      className="flex flex-wrap items-center gap-x-1.5 text-xs text-roast"
      aria-label={`Rated ${value.toFixed(1)} out of 5 from ${count} reviews${few ? ", few reviews" : ""}`}
    >
      <Star size={14} className="fill-honey text-honey" aria-hidden />
      <span className="num font-semibold text-espresso">{value.toFixed(1)}</span>
      <span aria-hidden>·</span>
      <span className="num">{count.toLocaleString()} {count === 1 ? "review" : "reviews"}</span>
      {few && <span className="rounded-full bg-oat px-2 py-0.5 text-[11px]">Few reviews</span>}
    </p>
  );
}

export function PickCardSkeleton() {
  return (
    <div className="flex animate-pulse flex-col gap-4 rounded-lg bg-milk p-4 shadow-card" aria-hidden>
      <div className="aspect-square rounded-md bg-oat" />
      <div className="h-3 w-1/3 rounded-full bg-oat" />
      <div className="h-5 w-2/3 rounded-full bg-oat" />
      <div className="h-3 w-full rounded-full bg-oat" />
    </div>
  );
}
