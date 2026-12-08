import type { CatalogProduct } from "../src/types/catalog.ts";
import type { Want } from "../src/lib/compat/types.ts";
import { planOrder } from "../src/lib/variants.ts";
import { createDiskCache } from "./diskCache.ts";
import { getShopifyVariant, type VariantFields } from "./providers/shopify.ts";

/**
 * Point each listing at the variant the shopper should order: the size that fits their gear
 * (Fit.want), the US voltage, and otherwise the store's default. A listing whose store doesn't
 * sell the size they need is dropped. Each listing gets `order` (what to choose, for the kit card,
 * pick card and cart), and its link, price and stock are the chosen variant's own.
 */

// null = the store has no such variant (remembered, so we don't ask again).
const cache = createDiskCache<VariantFields | null>("server/.cache/variants.json", 24 * 60 * 60 * 1000);
const TIMEOUT_MS = 15_000;

export async function withVariants(listings: CatalogProduct[], want?: Want): Promise<CatalogProduct[]> {
  const out = await Promise.all(listings.map((p) => oneListing(p, want)));
  return out.filter((p): p is CatalogProduct => p !== null);
}

async function oneListing(p: CatalogProduct, want?: Want): Promise<CatalogProduct | null> {
  const plan = planOrder(p, want);
  if (!plan.ok) return null; // this store doesn't sell the size that fits
  const order = plan.order.length ? plan.order : undefined;
  if (!plan.refetch || p.source !== "shopify") return { ...p, order };

  const key = `${p.id}|${JSON.stringify(plan.select)}`;
  let v = cache.get(key);
  if (v === undefined) {
    try {
      v = (await getShopifyVariant(p.id, plan.select, AbortSignal.timeout(TIMEOUT_MS))) ?? null;
      cache.set(key, v);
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
    selected: v.selected ?? plan.select,
  };
  return { ...variant, order: planOrder(variant, want).order };
}
