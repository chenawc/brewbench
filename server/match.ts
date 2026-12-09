import type { CatalogProduct } from "../src/types/catalog.ts";

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/\p{M}/gu, "") // drop accents: "Mahlkönig" matches "Mahlkonig"
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter(Boolean);

const PART_WORDS = [
  "for", "compatible", "replacement", "spare", "part", "parts", "bellows", "gasket", "seal",
  "cover", "case", "decal", "sticker", "skin", "mat", "upgrade", "kit", "screen", "dosing",
];

/**
 * How well a catalog product matches what the user typed (0–1).
 * Every brand word must appear, and nearly every model word, or it isn't "the same product".
 * Year nudges the score when the title names one.
 */
export function scoreMatch(p: Omit<CatalogProduct, "matchScore">, brand: string, model: string, year?: number) {
  const words = norm(`${p.brand ?? ""} ${p.title}`);
  const has = (t: string) =>
    words.some(
      (w) =>
        w === t ||
        w === `${t}s` ||
        w === `${t}es` ||
        // model codes: "bes870" should match "bes870xl"
        (/\d/.test(t) && t.length >= 4 && (w.startsWith(t) || t.startsWith(w)) && w.length >= 4),
    );

  const brandTokens = norm(brand);
  const modelTokens = norm(model);
  if (!modelTokens.length) return 0;

  const brandHit = brandTokens.length ? brandTokens.filter(has).length / brandTokens.length : 1;
  const modelHit = modelTokens.filter(has).length / modelTokens.length;
  if (brandHit < 1 || modelHit < 0.75) return 0;

  let score = 0.35 * brandHit + 0.65 * modelHit;

  // Parts and add-ons ("Bellows for Lagom P64", "Replacement gasket for …") aren't the product itself.
  const typed = new Set([...brandTokens, ...modelTokens]);
  if (PART_WORDS.some((w) => words.includes(w) && !typed.has(w))) score -= 0.5;
  if (year) {
    const years = p.title.match(/\b(19|20)\d{2}\b/g)?.map(Number) ?? [];
    if (years.includes(year)) score += 0.05;
    else if (years.length) score -= 0.15; // title names a different year/generation
  }
  return Math.max(0, Math.min(1, score));
}

/**
 * Drop near-duplicates (the same listing twice), keeping the best-scored one. The same product from
 * different stores is kept: each is an offer to compare.
 */
export function dedupe(products: CatalogProduct[]) {
  const seen = new Map<string, CatalogProduct>();
  for (const p of products) {
    const key = `${norm(p.title).join(" ")}|${(p.domain ?? p.seller ?? "").toLowerCase()}`;
    const prev = seen.get(key);
    if (!prev || p.matchScore > prev.matchScore || (p.matchScore === prev.matchScore && !prev.imageUrl && p.imageUrl)) {
      seen.set(key, p);
    }
  }
  return [...seen.values()];
}
