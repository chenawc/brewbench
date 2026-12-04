import type { CatalogProduct } from "../src/types/catalog.ts";
import type { EquipmentType } from "../src/types/equipment.ts";
import { allSpecs, findSpec, type SpecEntry } from "../src/lib/compat/specs.ts";
import { detectType } from "../src/lib/detectType.ts";
import { CURRENCY } from "./catalog.ts";

/**
 * Is a catalog listing really the curated product, or a part, a sibling model, a rental…?
 * The search score only says the brand and model words appear; these checks look closer.
 */

const tokens = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .replace(/(\w)\+/g, "$1 plus ") // "Virtuoso+" → "virtuoso plus"; a lone "+ free gift" is not a variant
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
const compact = (s: string) => tokens(s).join("");

/** Words that make a sibling model when they sit inside or right after the model name ("Encore ESP Pro", "Classic Evo Pro"). */
const VARIANT_AFTER = new Set(["pro", "plus", "mini", "max", "evo", "lite", "ultra", "esp", "signature", "s", "se", "duo", "twin", "neo", "impress"]);
/** …or right before it ("Electric Atmos", "Mini Bambino"). */
const VARIANT_BEFORE = new Set(["electric", "mini", "oracle"]);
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

/** Same word, or a plain plural of a word ("scales", "baskets"). Not for codes: "C3s" is not a "C3". */
const same = (w: string, m: string) => w === m || (/^\p{L}{4,}$/u.test(m) && (w === `${m}s` || w === `${m}es`));
const MAX_GAP = 5;

/** Find the model's words in order in the title (gaps allowed: "Ode Brew Grinder (Gen 2)"). */
function locate(title: string[], model: string[]): { start: number; end: number; gaps: string[] } | undefined {
  for (let s = 0; s < title.length; s++) {
    if (!same(title[s], model[0])) continue;
    let at = s;
    const gaps: string[] = [];
    let ok = true;
    for (const m of model.slice(1)) {
      let next = -1;
      for (let j = at + 1; j <= Math.min(at + 1 + MAX_GAP, title.length - 1); j++) {
        if (same(title[j], m)) {
          next = j;
          break;
        }
      }
      if (next < 0) {
        ok = false;
        break;
      }
      gaps.push(...title.slice(at + 1, next));
      at = next;
    }
    if (ok) return { start: s, end: at, gaps };
  }
  return undefined;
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

  // 2. Sibling models: "Encore ESP" isn't an "Encore", "Stagg EKG Pro" isn't a "Stagg EKG".
  const after = words[at.end + 1];
  const before = words[at.start - 1];
  // Also the title's last word: "Fellow Stagg EKG Electric Pour Over Kettle PRO".
  const last = at.end < words.length - 1 ? words[words.length - 1] : undefined;
  const variant = [...at.gaps, after, last].find((w) => w && VARIANT_AFTER.has(w) && !own.has(w)) ?? (before && VARIANT_BEFORE.has(before) && !own.has(before) ? before : undefined);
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
 */
export function listingsFor(brand: string, model: string, type: EquipmentType, all: CatalogProduct[]): CatalogProduct[] {
  const batch = (findSpec(allSpecs, brand, model)?.spec as { method?: string } | undefined)?.method === "batch";
  const kept: CatalogProduct[] = [];
  for (const p of all) {
    const check = checkListing(brand, model, type, p);
    if (!check.ok) continue;
    if (batch && p.price?.currency === CURRENCY && p.price.amount < MIN_BATCH_BREWER_USD) continue;
    // "Ratio Six Series 2 Thermal Carafe" is a spare carafe; "Moccamaster KBT Thermal Carafe Coffee Maker" is the machine.
    if (batch && /\bcarafe\b/i.test(p.title) && !/coffee ?maker|brewer|machine|coffeemaker/i.test(p.title)) continue;
    kept.push(check.condition ? { ...p, condition: check.condition } : p);
  }
  const usd = kept.filter((p) => p.price?.currency === CURRENCY).map((p) => p.price!.amount).sort((a, b) => a - b);
  if (usd.length < 3) return kept;
  const median = usd[Math.floor(usd.length / 2)];
  // Cheap items vary a lot by size and pack (a 0.8 L vs 1.2 L kettle); only judge pricier gear.
  if (median < 100) return kept;
  return kept.filter((p) => p.price?.currency !== CURRENCY || (p.price.amount >= median * 0.6 && p.price.amount <= median * 1.8));
}
