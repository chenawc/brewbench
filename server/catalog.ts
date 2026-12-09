import type { CatalogProduct, CatalogSearchResponse } from "../src/types/catalog.ts";
import type { EquipmentType } from "../src/types/equipment.ts";
import { isPlausiblePrice } from "../src/lib/plausible.ts";
import { searchShopify } from "./providers/shopify.ts";
import { channel3Configured, searchChannel3 } from "./providers/channel3.ts";
import { dedupe, scoreMatch } from "./match.ts";
import { createDiskCache } from "./diskCache.ts";
import { MARKET } from "../src/lib/market.ts";

export const CURRENCY = MARKET.currency;
const MIN_SCORE = 0.6; // below this, it's not "the same product"
const TIMEOUT_MS = 20000; // includes time queued behind the rate-limit throttle
// Prices change, but not by the minute: one lookup per product per day is plenty.
const cache = createDiskCache<CatalogSearchResponse>("server/.cache/catalog.json", 24 * 60 * 60 * 1000);

/**
 * Search both catalogs for brand + model; returns scored, de-duplicated matches (best first).
 * With a type, listings priced too low to be that kind of equipment (parts, bad data) are dropped.
 */
export async function searchCatalog(brand: string, model: string, year?: number, max = 6, type?: EquipmentType): Promise<CatalogSearchResponse> {
  // v7: store names in English (see src/lib/english.ts).
  // v6: listings carry the store's options (sizes, colours) and the linked variant's choices.
  const key = `v7|${brand}|${model}|${year ?? ""}|${max}${type ? `|${type}` : ""}`.toLowerCase(); // bump "v2" when matching rules change
  const hit = cache.get(key);
  if (hit) return hit;

  const query = `${brand} ${model}`.trim();
  const signal = AbortSignal.timeout(TIMEOUT_MS);
  const providers: CatalogSearchResponse["providers"] = { shopify: "ok", channel3: "ok" };

  const [shopify, channel3] = await Promise.all([
    searchShopify(query, signal).catch((e) => {
      console.warn("[shopify]", e.message);
      providers.shopify = "error";
      return [];
    }),
    channel3Configured()
      ? searchChannel3(query, signal).catch((e) => {
          console.warn("[channel3]", e.message);
          providers.channel3 = "error";
          return [];
        })
      : ((providers.channel3 = "not-configured"), []),
  ]);

  const scored: CatalogProduct[] = [...channel3, ...shopify]
    .map((p) => ({ ...p, matchScore: scoreMatch(p, brand, model, year) }))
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
    .slice(0, max);

  const body = { results, providers };
  // Only cache complete answers, so a rate-limited lookup is retried next time.
  if (!Object.values(providers).includes("error")) cache.set(key, body);
  return body;
}
