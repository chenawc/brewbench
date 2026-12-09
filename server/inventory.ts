import type { EquipmentType } from "../src/types/equipment.ts";
import type { CatalogProduct } from "../src/types/catalog.ts";
import type { InventoryItem, InventoryResponse, InventoryListing } from "../src/types/inventory.ts";
import { allSpecs, findSpec, type SpecEntry } from "../src/lib/compat/specs.ts";
import { canBuyHere, looksForeign, totalPrice } from "../src/lib/market.ts";
import { market } from "../audit/market-reference.ts";
import { searchCatalog } from "./catalog.ts";
import { listingsFor } from "./listingCheck.ts";
import { bestOffer, combinedRating, curated, offersFor } from "./picks.ts";
import { verdicts } from "./verdicts.ts";

/**
 * Debug view of everything we can recommend: each curated pick with its spec, our copy, the audit's
 * reference entry and every store listing we found for it. Not linked from the site.
 */
const CACHE_MS = 6 * 60 * 60 * 1000;
const cache = new Map<EquipmentType, { at: number; body: InventoryResponse }>();

const typeOfSpec = (e: SpecEntry): EquipmentType => e.spec.kind;

/** Run tasks a few at a time so a whole type doesn't flood the catalogs. */
async function pool<T, R>(items: T[], n: number, fn: (t: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let i = 0;
  await Promise.all(Array.from({ length: n }, async () => {
    while (i < items.length) {
      const k = i++;
      out[k] = await fn(items[k]);
    }
  }));
  return out;
}

const lean = (p: CatalogProduct): InventoryListing => ({
  title: p.title,
  seller: p.seller,
  source: p.source,
  url: p.url,
  price: p.price,
  shippingCost: p.shippingCost,
  total: p.price ? totalPrice(p) : undefined,
  rating: p.rating,
  available: p.available,
  shipsToBuyer: p.shipsToBuyer,
  condition: p.condition,
  foreign: looksForeign(p),
  buyable: canBuyHere(p) && !!p.price,
  options: p.options,
  matchScore: p.matchScore,
});

export async function getInventory(type: EquipmentType, refresh = false): Promise<InventoryResponse> {
  const hit = cache.get(type);
  if (!refresh && hit && Date.now() - hit.at < CACHE_MS) return hit.body;

  const picks = curated[type] ?? [];
  const items: InventoryItem[] = await pool(picks, 6, async (c) => {
    const entry = findSpec(allSpecs.filter((e) => typeOfSpec(e) === type), c.brand, c.model);
    const ref = market.find((m) => m.type === type && m.brand.toLowerCase() === c.brand.toLowerCase() && m.model.toLowerCase() === c.model.toLowerCase());
    let raw: CatalogProduct[] = [];
    let providers: Record<string, string> = {};
    try {
      ({ results: raw, providers } = await searchCatalog(c.brand, c.model, undefined, 8));
    } catch (e) {
      providers = { error: String(e) };
    }
    const kept = listingsFor(c.brand, c.model, type, raw);
    const best = bestOffer(kept, type);
    const detail = kept.find((p) => p.description || p.features?.length) ?? best;
    return {
      brand: c.brand,
      model: c.model,
      curated: true,
      tier: c.tier,
      focus: c.focus,
      why: c.why,
      verdict: verdicts[`${c.brand} ${c.model}`],
      specId: entry?.id,
      aliases: entry?.aliases,
      spec: entry?.spec,
      reference: ref && { priceUsd: ref.priceUsd, reputation: ref.reputation, note: ref.note },
      imageUrl: best?.imageUrl ?? kept.find((p) => p.imageUrl)?.imageUrl,
      description: detail?.description,
      features: detail?.features,
      rating: combinedRating(kept, type),
      best: best && lean(best),
      offers: offersFor(kept, type).length,
      listings: kept.map((p) => lean(p)).sort((a, b) => Number(b.buyable) - Number(a.buyable) || (a.total ?? 1e9) - (b.total ?? 1e9)),
      found: raw.length,
      rejected: raw.filter((r) => !kept.includes(r)).map((r) => `${r.title}${r.seller ? ` (${r.seller})` : ""}`),
      providers,
    };
  });

  // Gear we know specs for (so it can be owned and checked against) but don't recommend.
  const named = new Set(items.map((i) => i.specId));
  for (const e of allSpecs) {
    if (typeOfSpec(e) !== type || named.has(e.id)) continue;
    items.push({ brand: e.brand, model: e.model, curated: false, specId: e.id, aliases: e.aliases, spec: e.spec, listings: [], rejected: [], offers: 0, found: 0, providers: {} });
  }

  const body: InventoryResponse = { type, generatedAt: new Date().toISOString(), items };
  cache.set(type, { at: Date.now(), body });
  return body;
}
