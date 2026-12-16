import type { CatalogProduct, OptionChoice } from "../src/types/catalog.ts";
import type { Want } from "../src/lib/compat/types.ts";
import { planOrder } from "../src/lib/variants.ts";
import { createDiskCache } from "./diskCache.ts";
import { getShopifyVariant, type VariantFields } from "./providers/shopify.ts";
import { channel3Listings, getChannel3Product } from "./providers/channel3.ts";

/**
 * Point each listing at the variant the shopper should order: the size that fits their gear
 * (Fit.want), the US voltage, and otherwise the store's default. A listing whose store doesn't
 * sell the size they need is dropped. Each listing gets `order` (what to choose, for the kit card,
 * pick card and cart), and its link, price and stock are the chosen variant's own.
 */

// null = the store has no such variant (remembered, so we don't ask again).
const cache = createDiskCache<VariantFields | null>("server/.cache/variants.json", 24 * 60 * 60 * 1000);
// Channel3's buy links go stale sooner, and asking is free: keep its variants for 3 hours.
const channel3Cache = createDiskCache<VariantFields | null>("server/.cache/channel3-variants.json", 3 * 60 * 60 * 1000);
const TIMEOUT_MS = 15_000;

export async function withVariants(listings: CatalogProduct[], want?: Want): Promise<CatalogProduct[]> {
  const out = await Promise.all(listings.map((p) => oneListing(p, want)));
  return out.filter((p): p is CatalogProduct => p !== null);
}

async function oneListing(p: CatalogProduct, want?: Want): Promise<CatalogProduct | null> {
  const plan = planOrder(p, want);
  if (!plan.ok) return null; // this store doesn't sell the size that fits
  const order = plan.order.length ? plan.order : undefined;
  if (!plan.refetch) return { ...p, order };

  const c3 = p.source === "channel3";
  const store = c3 ? channel3Cache : cache;
  // A Channel3 product has one listing per store, so the store is part of the key.
  const key = `${p.id}|${c3 ? `${p.domain}|` : ""}${JSON.stringify(plan.select)}`;
  let v = store.get(key);
  if (v === undefined) {
    try {
      const signal = AbortSignal.timeout(TIMEOUT_MS);
      v = (c3 ? await channel3Variant(p, plan.select, signal) : await getShopifyVariant(p.id, plan.select, signal)) ?? null;
      store.set(key, v);
    } catch (err) {
      // Couldn't ask: keep the listing, but say which option to choose on the store's page,
      // since its link goes to the store's default variant.
      console.warn(`[variants] ${p.title}: ${(err as Error).message}`);
      return { ...p, order: order?.map((o) => (o.kind === "fit" || o.kind === "set" ? { ...o, kind: "open" as const, values: undefined } : o)) };
    }
  }
  if (!v) return null; // the store lists the option but not this combination
  const variant: CatalogProduct = {
    ...p,
    available: undefined,
    shipsToBuyer: undefined,
    shippingCost: undefined,
    ...v,
    // The store is the same: keep the name and address we settled on (lib/storeTrust.ts).
    seller: p.seller ?? v.seller,
    domain: p.domain ?? v.domain,
    selected: v.selected ?? plan.select,
  };
  return { ...variant, order: planOrder(variant, want).order };
}

/**
 * The same store's offer for the variant with these options, from Channel3's product details (free).
 * Undefined when that store doesn't sell it, or Channel3 settled on other options than those asked for.
 */
async function channel3Variant(p: CatalogProduct, select: OptionChoice[], signal: AbortSignal): Promise<VariantFields | undefined> {
  const product = await getChannel3Product(p.id, signal, select);
  if (!product) return undefined;
  const got = product.variants?.selected ?? [];
  if (!select.every((s) => got.some((g) => g.name.toLowerCase() === s.name.toLowerCase() && g.label.toLowerCase() === s.label.toLowerCase()))) return undefined;
  const offer = channel3Listings(product).find((l) => l.domain === p.domain);
  if (!offer) return undefined;
  return { price: offer.price, url: offer.url, seller: offer.seller, available: offer.available, shippingCost: offer.shippingCost, selected: offer.selected } as VariantFields;
}
