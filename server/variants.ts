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

// null = the store has no such variant (remembered, so we don't ask again). Expired answers are kept
// for a week, only to fall back on when the store's catalog can't be reached: a variant's link lasts.
const HOUR = 60 * 60 * 1000;
const KEEP_MS = 7 * 24 * HOUR;
const cache = createDiskCache<VariantFields | null>("server/.cache/variants.json", 24 * HOUR, KEEP_MS);
// Channel3's buy links go stale sooner, and asking is free: keep its variants for 3 hours.
const channel3Cache = createDiskCache<VariantFields | null>("server/.cache/channel3-variants.json", 3 * HOUR, KEEP_MS);
const TIMEOUT_MS = 10_000;
const RETRY_AFTER_MS = 500;

// The same variant is often wanted by several requests at once: ask the store once.
const asking = new Map<string, Promise<VariantFields | null>>();

let failures = 0;
/**
 * How many lookups have failed so far. Compare before and after building a response: if it changed,
 * a store may be missing only because of a passing error, so don't cache that response.
 */
export const failedLookups = () => failures;

export async function withVariants(listings: CatalogProduct[], want?: Want): Promise<CatalogProduct[]> {
  const out = await Promise.all(listings.map((p) => oneListing(p, want)));
  return out.filter((p): p is CatalogProduct => p !== null);
}

/** Ask the store's catalog for this variant, once more if the first try fails. */
async function askStore(p: CatalogProduct, select: OptionChoice[]): Promise<VariantFields | null> {
  const ask = () => (p.source === "channel3" ? channel3Variant(p, select, AbortSignal.timeout(TIMEOUT_MS)) : getShopifyVariant(p.id, select, TIMEOUT_MS));
  try {
    return (await ask()) ?? null;
  } catch {
    await new Promise((r) => setTimeout(r, RETRY_AFTER_MS));
    return (await ask()) ?? null;
  }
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
    let pending = asking.get(key);
    if (!pending) {
      pending = askStore(p, plan.select).finally(() => asking.delete(key));
      asking.set(key, pending);
    }
    try {
      v = await pending;
      store.set(key, v);
    } catch (err) {
      failures++;
      // Couldn't ask. Never fall back to the listing as it came: its link opens the store's default
      // variant, usually the wrong size. Use the last answer we had, else leave this store out for now.
      v = store.getStale(key);
      console.warn(`[variants] ${p.title}: ${(err as Error).message}; ${v ? "using the last known variant" : "leaving this listing out"}`);
      if (v === undefined) return null;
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
