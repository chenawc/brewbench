import type { CatalogProduct } from "@/types/catalog";
import type { EquipmentType } from "@/types/equipment";
import type { AnySpec } from "@/lib/compat/types";
import { lookupEntry } from "@/lib/compat/resolve";
import { siblingOf } from "@/lib/sameProduct";
import { hasForeignScript } from "@/lib/english";

/** Several merchants' listings of the same product, shown as one choice. */
export interface ProductGroup {
  key: string;
  /** Our clean name when we know the model ("Breville", "Barista Express"), else undefined. */
  known?: { brand: string; model: string; spec: AnySpec };
  /** The listing we store when this group is picked: best match, with a photo when possible. */
  rep: CatalogProduct;
  listings: CatalogProduct[];
  sellers: string[];
}

const compact = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "");

/**
 * Collapse merchant listings into one entry per product. Listings that match a model in our
 * spec database group by that model, unless the title names a sibling model (src/lib/sameProduct.ts),
 * which groups with other listings of that sibling; anything else groups only with identical titles.
 */
export function groupListings(type: EquipmentType, typedBrand: string, results: CatalogProduct[]): ProductGroup[] {
  const groups = new Map<string, ProductGroup>();
  for (const p of results) {
    const match = lookupEntry(type, p.brand || typedBrand, "", p.title);
    // "Mignon Specialita Smart" matches the Specialita's spec but is a different grinder: give it its
    // own group under its own title, without the Specialita's name or specs.
    const sibling = match && siblingOf(p.title, match.brand, match.model);
    const entry = sibling ? undefined : match;
    const key = entry ? `spec:${entry.id}` : sibling ? `sibling:${match!.id}:${sibling}` : `title:${compact(p.title)}`;
    const g = groups.get(key);
    if (g) g.listings.push(p);
    else groups.set(key, { key, known: entry && { brand: entry.brand, model: entry.model, spec: entry.spec }, rep: p, listings: [p], sellers: [] });
  }
  const out = [...groups.values()];
  for (const g of out) {
    // Prefer a listing written in English, then one with a photo, then the closest match.
    g.rep = [...g.listings].sort((a, b) => Number(hasForeignScript(a.title)) - Number(hasForeignScript(b.title)) || Number(!!b.imageUrl) - Number(!!a.imageUrl) || b.matchScore - a.matchScore)[0];
    g.sellers = [...new Set(g.listings.map((l) => l.seller).filter((s): s is string => !!s))];
  }
  // Best match first; known models ahead of unknown listings on a tie.
  const score = (g: ProductGroup) => Math.max(...g.listings.map((l) => l.matchScore)) + (g.known ? 0.05 : 0);
  return out.sort((a, b) => score(b) - score(a));
}
