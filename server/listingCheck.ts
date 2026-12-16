import type { CatalogProduct } from "../src/types/catalog.ts";
import type { EquipmentType } from "../src/types/equipment.ts";
import { allSpecs, findSpec, type SpecEntry } from "../src/lib/compat/specs.ts";
import { detectType } from "../src/lib/detectType.ts";
import { CURRENCY } from "./catalog.ts";
import { market } from "../audit/market-reference.ts";
import { compact, locate, same, siblingWord, tokens } from "../src/lib/sameProduct.ts";
import { assessTrust } from "../src/lib/storeTrust.ts";
import { totalPrice } from "../src/lib/market.ts";

/**
 * Is a catalog listing really the curated product, or a part, a sibling model, a rental…?
 * The search score only says the brand and model words appear; these checks look closer.
 */

/** Phrases that make it a different product. */
const OTHER_PRODUCT = [/single[- ]serve/];
/** Words that mean it's for the product, not the product itself. */
const ADDON = /\b(accessor(?:y|ies)|replacement|spare|burr set|burrs to fit|holder|stand|filters?|lids?|bundle)\b/;
/** Not for sale as a product. */
const RENTAL = /\b(rental|rent|hire|mieten|lease|subscription only)\b/;

const CONDITIONS: Array<[RegExp, string]> = [
  [/\b(refurb\w*|renewed|factory serviced|reconditioned|b[- ](?:class|stock|grade))\b/, "Refurbished"],
  [/\b(open[- ]box|ex[- ]display|demo unit|demo)\b/, "Open box"],
  [/\b(used|pre[- ]?owned|pre[- ]?loved|like new|second[- ]hand)\b/, "Used"],
];

export interface ListingCheck {
  ok: boolean;
  /** Why it was left out (for logs and the debug script). */
  reason?: string;
  /** "Refurbished", "Open box" or "Used" when the listing says so. */
  condition?: string;
}

export function checkListing(brand: string, model: string, type: EquipmentType, p: CatalogProduct): ListingCheck {
  const text = `${p.title}`.toLowerCase().normalize("NFKD").replace(/\p{M}/gu, "");
  const words = tokens(p.title);
  const modelWords = tokens(model);
  const own = new Set([...tokens(brand), ...modelWords]);
  const condition = CONDITIONS.find(([re]) => re.test(text))?.[1];

  if (RENTAL.test(text)) return { ok: false, reason: "rental" };

  // 1. The model's words, in order: "Timemore C3S" is not a "C3".
  let at = locate(words, modelWords);
  // Consumables are often listed back to front ("Kalita Wave Filters, 185").
  if (!at && type === "accessory" && modelWords.every((m) => words.some((w) => same(w, m)))) {
    const idx = modelWords.map((m) => words.findIndex((w) => same(w, m)));
    at = { start: Math.min(...idx), end: Math.max(...idx), gaps: [] };
  }
  if (!at) return { ok: false, reason: "model words not found in order" };

  // 2. Sibling models: "Encore ESP" isn't an "Encore", "Mignon Specialita Smart" isn't a "Mignon Specialita".
  //    Shared with the add-equipment dialog (src/lib/sameProduct.ts).
  const variant = siblingWord(words, at, own, brand);
  if (variant) return { ok: false, reason: `variant "${variant}"` };
  if (OTHER_PRODUCT.some((re) => re.test(text))) return { ok: false, reason: "different product" };

  // 3. Add-ons: "Burrs to fit Lagom P64", "Niche Zero accessories set", "Kalita Wave filters".
  const lead = words.slice(0, at.start);
  if (lead.some((w) => w === "for" || w === "fit" || w === "compatible")) return { ok: false, reason: "made for it, not it" };
  // "WDT Tool with Stand": what comes after "with" is included, not the product itself.
  const addon = text.split(/\s(?:with|w\/|incl\.?|including)\s/)[0].match(ADDON)?.[1];
  if (addon && !own.has(addon) && !tokens(addon).every((w) => own.has(w))) {
    // Filters can be the accessory itself ("Kalita Wave 185 Filters"); a stand for it can't.
    if (type !== "accessory" || !/^filters?$/.test(addon)) return { ok: false, reason: `add-on "${addon}"` };
  }

  // 4. Wrong kind of thing: a scale listed under a grinder name, a dripper under filters.
  const mine = findSpec(allSpecs, brand, model);
  const kind = detectType(brand, p, { titleOnly: true });
  if (kind && kind !== type) {
    const spec = mine?.spec as { builtInGrinder?: boolean; alsoBrews?: boolean } | undefined;
    const fine =
      (type === "accessory" && (kind === "brewer" || kind === "accessory")) ||
      // Combination machines are fairly described by their other half too.
      (kind === "grinder" && !!spec?.builtInGrinder) ||
      (kind === "brewer" && type === "espresso-machine" && !!spec?.alsoBrews);
    if (!fine) return { ok: false, reason: `looks like a ${kind}` };
  }

  // 5. Another model from the same brand named in the title: "Breville Oracle Dual Boiler".
  if (mine) {
    const c = compact(p.title);
    const myAliases = [compact(mine.model), ...mine.aliases.map(compact)];
    const clash = allSpecs.find(
      (e: SpecEntry) =>
        e.id !== mine.id &&
        e.spec.kind === mine.spec.kind &&
        compact(e.brand) === compact(mine.brand) &&
        [compact(e.model), ...e.aliases.map(compact)].some((a) => a.length >= 3 && c.includes(a) && !myAliases.some((m) => m.includes(a))),
    );
    if (clash) return { ok: false, reason: `names ${clash.brand} ${clash.model}` };
  }

  return { ok: true, condition };
}

/** Drip machines start well above the generic brewer floor; cheaper "matches" are carafes, lids and baskets. */
const MIN_BATCH_BREWER_USD = 60;

/**
 * The listings that really are this product, each tagged with its condition. Also drops price
 * outliers against the typical US-dollar price for the same product (open-box and refurbished
 * included, since they track the real price):
 *   - under 60% of typical: almost always a part, a deposit or bad data ("Barista Pro $216");
 *   - over 180% of typical: marked-up resellers ("Bello+ $4,298" when shops sell it for $1,849).
 * When the market reference knows the model's typical price, that comes first, with a wider band
 * (pack sizes and sales vary): under 45% or over 250% of it is dropped ("Hario Switch $121" at a
 * reseller when it sells for about $45; "Ninja Luxe Café $205" when it's about $500).
 *
 * Then every store is judged (lib/storeTrust.ts): suspect stores are dropped; less-known stores and
 * unusually low prices are kept but tagged, so they're never the default or "lowest price".
 */
export function listingsFor(brand: string, model: string, type: EquipmentType, all: CatalogProduct[]): CatalogProduct[] {
  const ref = referencePrice(type, brand, model);
  const usd = (p: CatalogProduct) => (p.price?.currency === CURRENCY ? totalPrice(p) : NaN);
  return assessTrust(priceChecked(brand, model, type, all), usd, ref, brand).filter((p) => p.trust !== "suspect");
}

/** The listings that really are this product, before stores are judged (for the audit). */
export function priceChecked(brand: string, model: string, type: EquipmentType, all: CatalogProduct[]): CatalogProduct[] {
  const batch = (findSpec(allSpecs, brand, model)?.spec as { method?: string } | undefined)?.method === "batch";
  const kept: CatalogProduct[] = [];
  const ref = referencePrice(type, brand, model);
  for (const p of all) {
    const check = checkListing(brand, model, type, p);
    if (!check.ok) continue;
    if (batch && p.price?.currency === CURRENCY && p.price.amount < MIN_BATCH_BREWER_USD) continue;
    // "Ratio Six Series 2 Thermal Carafe" is a spare carafe; "Moccamaster KBT Thermal Carafe Coffee Maker" is the machine.
    if (batch && /\bcarafe\b/i.test(p.title) && !/coffee ?maker|brewer|machine|coffeemaker/i.test(p.title)) continue;
    if (ref && p.price?.currency === CURRENCY && (p.price.amount < ref * 0.45 || p.price.amount > ref * 2.5)) continue;
    kept.push(check.condition ? { ...p, condition: check.condition } : p);
  }
  const usd = kept.filter((p) => p.price?.currency === CURRENCY).map((p) => p.price!.amount).sort((a, b) => a - b);
  if (usd.length < 3) return kept;
  const median = usd[Math.floor(usd.length / 2)];
  // Cheap items vary a lot by size and pack (a 0.8 L vs 1.2 L kettle); only judge pricier gear.
  if (median < 100) return kept;
  return kept.filter((p) => p.price?.currency !== CURRENCY || (p.price.amount >= median * 0.6 && p.price.amount <= median * 1.8));
}

/** The market reference's typical US price for this model, if it has one. */
export function referencePrice(type: EquipmentType, brand: string, model: string): number | undefined {
  const b = compact(brand), m = compact(model);
  return market.find((r) => r.type === type && compact(r.brand) === b && compact(r.model) === m)?.priceUsd;
}
