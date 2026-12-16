// Shared by the browser and the server, so relative imports only.
import type { CatalogProduct } from "../types/catalog.ts";
import { looksForeign, totalPrice } from "./market.ts";
import { defaultable, storeHost } from "./storeTrust.ts";

/**
 * The listing we call "lowest price": the cheapest new listing from a US store, including listed
 * shipping (the server's default offer uses the same rule). Refurbished, open box and stores abroad
 * don't count, nor less-known stores or unusually low prices (lib/storeTrust.ts) unless nothing else is left.
 */
export function lowestOffer(offers: CatalogProduct[]): CatalogProduct | undefined {
  const fresh = offers.filter((o) => o.price && !o.condition).sort((a, b) => totalPrice(a) - totalPrice(b));
  return fresh.find((o) => !looksForeign(o) && defaultable(o)) ?? fresh.find((o) => !looksForeign(o)) ?? fresh[0];
}

/** How many different stores sell it (a store's new and open-box listings count once). */
export function storeCount(offers: CatalogProduct[]): number {
  return new Set(offers.map(storeHost)).size;
}

/**
 * Where the chosen listing stands against every store: the lowest of N, how much above the lowest,
 * or the only store selling it.
 */
export function priceStanding(offers: CatalogProduct[], chosen: CatalogProduct): { stores: number; lowest: boolean; over: number } {
  const all = offers.length ? offers : [chosen];
  const best = lowestOffer(all);
  const over = best && chosen.price ? Math.max(0, totalPrice(chosen) - totalPrice(best)) : 0;
  // An unusually low price or a less-known store isn't "the lowest price", even when it is cheaper.
  return { stores: storeCount(all), lowest: over < 0.5 && (chosen.url === best?.url || defaultable(chosen)), over };
}
