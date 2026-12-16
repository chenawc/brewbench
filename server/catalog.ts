import type { CatalogProduct, CatalogSearchResponse } from "../src/types/catalog.ts";
import type { EquipmentType } from "../src/types/equipment.ts";
import { isPlausiblePrice } from "../src/lib/plausible.ts";
import { searchShopify } from "./providers/shopify.ts";
import { channel3Configured, channel3Listings, getChannel3Product, searchChannel3, type Channel3Product } from "./providers/channel3.ts";
import { dedupe, scoreMatch } from "./match.ts";
import { createDiskCache } from "./diskCache.ts";
import { MARKET } from "../src/lib/market.ts";

export const CURRENCY = MARKET.currency;
const MIN_SCORE = 0.6; // below this, it's not "the same product"
const TIMEOUT_MS = 20000; // includes time queued behind the rate-limit throttle
const HOUR = 60 * 60 * 1000;

type Listing = Omit<CatalogProduct, "matchScore">;

// Shopify: prices change, but not by the minute, so one search per product per day.
// v9: cached per provider, unscored (scoring happens on every call), with each store's web address.
const shopifyCache = createDiskCache<Listing[]>("server/.cache/shopify-v9.json", 24 * HOUR);
// Channel3: a search costs a credit, so remember which of its products are this model for a day…
const channel3Search = createDiskCache<string[]>("server/.cache/channel3-search.json", 24 * HOUR);
// …and refresh their offers (free) every few hours: Channel3's buy links and prices go stale.
const channel3Products = createDiskCache<Channel3Product | null>("server/.cache/channel3-products.json", 3 * HOUR);

/**
 * Search both catalogs for brand + model; returns scored, de-duplicated matches (best first), one per
 * store and product. With a type, listings priced too low to be that kind of equipment (parts, bad
 * data) are dropped.
 */
export async function searchCatalog(brand: string, model: string, year?: number, max = 6, type?: EquipmentType): Promise<CatalogSearchResponse> {
  const query = `${brand} ${model}`.trim();
  const signal = AbortSignal.timeout(TIMEOUT_MS);
  const providers: CatalogSearchResponse["providers"] = { shopify: "ok", channel3: channel3Configured() ? "ok" : "not-configured" };
  const score = (p: Listing): CatalogProduct => ({ ...p, matchScore: scoreMatch(p, brand, model, year) });

  const [shopify, channel3] = await Promise.all([
    fromShopify(query, signal).catch((e) => {
      console.warn("[shopify]", e.message);
      providers.shopify = "error";
      return [];
    }),
    providers.channel3 === "ok"
      ? fromChannel3(query, signal, (p) => score(p).matchScore >= MIN_SCORE).catch((e) => {
          console.warn("[channel3]", e.message);
          providers.channel3 = "error";
          return [];
        })
      : [],
  ]);

  const scored: CatalogProduct[] = [...channel3, ...shopify]
    .map(score)
    .filter((p) => p.matchScore >= MIN_SCORE && (!type || isPlausiblePrice(type, p.price)));

  const results = dedupe(scored)
    .sort(
      (a, b) =>
        b.matchScore - a.matchScore ||
        // Shopify returns sellers worldwide regardless of filters; prefer listings in our currency.
        Number(b.price?.currency === CURRENCY) - Number(a.price?.currency === CURRENCY) ||
        Number(!!b.imageUrl) - Number(!!a.imageUrl) ||
        Number(!!b.price) - Number(!!a.price) ||
        a.title.length - b.title.length, // shorter title = closer to the plain product
    )
    // One product can now come from several stores; leave room for them.
    .slice(0, max * 2);

  return { results, providers };
}

async function fromShopify(query: string, signal: AbortSignal): Promise<Listing[]> {
  const key = query.toLowerCase();
  const hit = shopifyCache.get(key);
  if (hit) return hit;
  const found = await searchShopify(query, signal);
  shopifyCache.set(key, found);
  return found;
}

/**
 * Channel3 offers for this model: which products match comes from a day-old search at most (one credit
 * per model per day); their prices, stock and links are at most three hours old.
 */
async function fromChannel3(query: string, signal: AbortSignal, matches: (p: Listing) => boolean): Promise<Listing[]> {
  const key = query.toLowerCase();
  let ids = channel3Search.get(key);
  if (!ids) {
    const found = await searchChannel3(query, signal);
    const kept = found.filter((p) => channel3Listings(p).some(matches));
    for (const p of kept) channel3Products.set(p.id, p); // fresh from the search, no need to ask again
    ids = kept.map((p) => p.id);
    channel3Search.set(key, ids);
  }
  const products = await Promise.all(
    ids.map(async (id) => {
      let p = channel3Products.get(id);
      if (p === undefined) {
        p = (await getChannel3Product(id, signal)) ?? null;
        channel3Products.set(id, p);
      }
      return p;
    }),
  );
  return products.flatMap((p) => (p ? channel3Listings(p) : []));
}
