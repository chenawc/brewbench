import type { CatalogProduct } from "../types/catalog.ts";
import type { EquipmentType } from "../types/equipment.ts";
import { lookupEntry } from "./compat/resolve.ts";

/** Words that name a kind of equipment in a listing title. Main gear is checked before accessories. */
const MAIN: Array<[Exclude<EquipmentType, "accessory" | "other">, RegExp]> = [
  ["espresso-machine", /espresso (?:coffee )?(?:machine|maker)|bean[- ]to[- ]cup|super[- ]automatic|cappuccino machine/g],
  ["grinder", /\bgrinder\b|\b(?:coffee|burr) mill\b/g],
  ["brewer", /\bdripper\b|pour[- ]?over\b|french press|aeropress|\bchemex\b|coffee maker|drip coffee|\bbrewer\b|cold brew|moka pot|\bsiphon\b/g],
  ["kettle", /\bkettle\b/g],
  ["scale", /\bscale\b/g],
];
const ACCESSORY = /\btamper\b|\bdistribut(?:or|ion tool)\b|knock ?box|milk (?:pitcher|jug)|\bwdt\b|puck screen|dosing (?:cup|funnel|ring)|\bportafilter\b|\bbasket\b/;

const TYPES: EquipmentType[] = ["espresso-machine", "grinder", "brewer", "kettle", "scale", "accessory"];

/**
 * Best guess at what kind of equipment a catalog listing is, or undefined if we can't tell.
 * 1. The listing title: "…Espresso Machine with Grinder" is a machine (what follows "with" is a
 *    feature), "Tamper for Breville…" is an accessory. Among several main-gear words the last one
 *    wins, since titles end with the product noun ("Ode Brew Grinder").
 * 2. Otherwise our spec database: a bare "Niche Zero" title is a grinder because we know that model.
 */
export function detectType(brand: string, p: CatalogProduct, opts: { titleOnly?: boolean } = {}): EquipmentType | undefined {
  const head = `${p.title} ${opts.titleOnly ? "" : (p.category ?? "")}`
    .toLowerCase()
    .replace(/(?:built[- ]in|integrated|with|w\/)\s+(?:conical |burr |flat )*grinder|grinder included/g, "")
    .split(/\s(?:with|w\/|for|\+|incl\.?|including|compatible)\s/)[0];

  let best: { type: EquipmentType; at: number } | undefined;
  for (const [type, re] of MAIN) {
    for (const m of head.matchAll(re)) if (!best || m.index > best.at) best = { type, at: m.index };
  }
  if (best) return best.type;
  if (ACCESSORY.test(head)) return "accessory";
  if (opts.titleOnly) return undefined;

  const known = TYPES.filter((t) => lookupEntry(t, p.brand || brand, "", p.title));
  return known.length === 1 ? known[0] : undefined;
}
