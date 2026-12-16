/**
 * Checks on what the site recommends, written separately from src/lib/compat/evaluate.ts so a bug
 * there can't hide itself. They read the shopper's gear from the spec database (the same facts the
 * app uses) but decide fit with their own simple rules: sizes, mounts, filter papers, room under the
 * spout, bean-to-cup machines, what the shopper already owns, and whether each default listing is one
 * a US shopper should be sent to.
 */
import type { CatalogProduct } from "../../src/types/catalog.ts";
import type { EquipmentType } from "../../src/types/equipment.ts";
import type { Pick, BrewFocus } from "../../src/types/picks.ts";
import type { Kit } from "../../src/types/kits.ts";
import type { AccessorySpec, AnySpec, BrewerSpec, GrinderSpec, KettleSpec, MachineSpec, ScaleSpec, Setup } from "../../src/lib/compat/types.ts";
import { accessories, brewers, findSpec, grinders, kettles, machines, scales, type SpecEntry } from "../../src/lib/compat/specs.ts";
import { looksForeign, totalPrice } from "../../src/lib/market.ts";
import { market } from "../../audit/market-reference.ts";
import { flag, checked, money } from "./lib.ts";

const TABLE: Partial<Record<EquipmentType, SpecEntry[]>> = {
  "espresso-machine": machines,
  grinder: grinders,
  scale: scales,
  brewer: brewers,
  kettle: kettles,
  accessory: accessories,
};
export const specOf = (type: EquipmentType, brand: string, model: string): AnySpec | undefined =>
  findSpec(TABLE[type] ?? [], brand, model)?.spec;

const ESPRESSO_TOOLS = new Set(["tamper", "distribution", "puck-screen", "funnel", "basket", "portafilter", "knock-box"]);
const SIZED = new Set(["tamper", "distribution", "puck-screen", "funnel", "basket", "portafilter"]);

/** Diameters (mm) that fit each basket size: tampers run slightly under, screens slightly over. */
const FITS_MM: Record<number, [number, number]> = { 49: [48.5, 49.5], 51: [50.5, 51.6], 53: [52.5, 53.6], 54: [53, 54.1], 58: [57.5, 58.6] };

/** Words a store uses for each portafilter mount (our own list, not mounts.ts). */
const MOUNT_WORDS: Record<string, RegExp> = {
  e61: /\be-?61\b/i,
  gaggia: /gaggia/i,
  rancilio: /rancilio|silvia/i,
  lamarzocco: /la ?marzocco|\blinea\b|\bgs3\b/i,
  "breville-54": /breville|sage/i,
  "breville-58": /breville|sage/i,
  "delonghi-51": /dedica|de'?\s?longhi(?![^·|]*\b9\s*series)/i,
  // La Specialista is De'Longhi's "9 series" (EC9xxx); IKAPE sells it as "De'Longhi 9 Series".
  "delonghi-specialista": /specialista|\b9\s*series\b|\bec9\d/i,
  "profitec-go": /profitec/i,
};

/** Paper sizes and how stores write them (our own list, not compat/filters.ts). */
const PAPER_WORDS: Record<string, RegExp> = {
  "01": /(?<![\d.])01(?![\d.])|1\s*-\s*2\s*cups?|\bcup\s*1\b/i,
  "02": /(?<![\d.])02(?![\d.])|1\s*-\s*4\s*cups?|\bcup\s*4\b/i,
  "03": /(?<![\d.])03(?![\d.])|1\s*-\s*6\s*cups?/i,
  "155": /(?<!\d)155(?!\d)/,
  "185": /(?<!\d)185(?!\d)/,
  "3-cup": /\b3\s*-?\s*cups?\b/i,
  "6-cup": /\b6\s*(?:-|to)?\s*(?:8|10)?\s*-?\s*cups?\b|fs-?100/i,
};
const SAME_PAPER: Record<string, string[]> = { "01": ["01", "02", "03"], "02": ["01", "02", "03"], "03": ["01", "02", "03"], "155": ["155", "185"], "185": ["155", "185"], "3-cup": ["3-cup", "6-cup"], "6-cup": ["3-cup", "6-cup"] };

/** What the store will send: the option values we chose, else the title. */
function chosenText(p: CatalogProduct): string {
  const picked = [...(p.selected ?? []).map((s) => s.label), ...(p.order ?? []).filter((o) => o.kind === "fit").map((o) => o.label)];
  return picked.join(" · ");
}
const mmIn = (text: string) => [...text.matchAll(/(\d{2}(?:\.\d+)?)\s*mm/gi)].map((m) => Number(m[1])).filter((n) => n >= 40 && n <= 70);

/* ---------------- Listings ---------------- */

/** Is this listing one we may send a US shopper to by default? */
export function checkListing(suite: string, where: string, p: CatalogProduct | undefined, offers: CatalogProduct[] = []) {
  checked(suite);
  if (!p) return flag("blocking", suite, "listing.missing", where, "No product listing to link to.");
  if (!/^https:\/\//.test(p.url ?? "")) flag("blocking", suite, "listing.url", where, `Link isn't https: ${p.url}`);
  if (!p.price || !(p.price.amount > 0)) flag("blocking", suite, "listing.price", where, `No price (${JSON.stringify(p.price)}).`);
  else if (p.price.currency !== "USD") flag("blocking", suite, "listing.currency", where, `Priced in ${p.price.currency}, not USD.`);
  if (p.shipsToBuyer === false) flag("blocking", suite, "listing.ships", where, `${p.seller} doesn't ship to the US.`);
  if (p.available === false) flag("notable", suite, "listing.unavailable", where, `${p.seller}'s listing is marked unavailable.`);
  if (p.trust === "suspect") flag("blocking", suite, "listing.suspect", where, `Default store ${p.seller} (${p.domain}) is rated suspect.`);
  const bad = offers.filter((o) => o.trust === "suspect");
  if (bad.length) flag("blocking", suite, "offers.suspect", where, `Suspect stores in "Compare stores": ${bad.map((o) => o.domain).join(", ")}.`);
  const clean = (o: CatalogProduct) => !o.condition && !looksForeign(o) && o.trust !== "less-known" && !o.priceFlag && o.available !== false;
  if ((p.trust === "less-known" || p.priceFlag) && offers.some(clean)) {
    flag("blocking", suite, "listing.untrusted-default", where, `Default is ${p.seller} (${p.trust}${p.priceFlag ? ", unusually low price" : ""}) although a trusted store sells it.`);
  }
  if (p.condition && offers.some((o) => !o.condition && !looksForeign(o))) flag("notable", suite, "listing.used-default", where, `Default is ${p.condition} from ${p.seller} although a new one is sold in the US.`);
  if (looksForeign(p) && offers.some((o) => !looksForeign(o) && !o.condition)) flag("notable", suite, "listing.abroad-default", where, `Default store ${p.seller} looks to be abroad although a US store sells it.`);
}

const pricesSeen = new Set<string>();

/** Price far from the typical street price: a wrong product, an accessory listed as the machine, or bad data. */
export function checkPrice(suite: string, where: string, type: EquipmentType, brand: string, model: string, p?: CatalogProduct) {
  const ref = market.find((r) => r.type === type && r.brand.toLowerCase() === brand.toLowerCase() && r.model.toLowerCase() === model.toLowerCase());
  if (!ref || !p?.price || p.price.currency !== "USD") return;
  checked(suite);
  // Once per product and store: the same listing turns up in many scenarios.
  const once = `${brand}|${model}|${p.seller}|${p.price.amount}`;
  if (pricesSeen.has(once)) return;
  pricesSeen.add(once);
  const price = totalPrice(p);
  if (price < ref.priceUsd * 0.5) flag("notable", suite, "price.low", `${brand} ${model}`, `${money(price)} at ${p.seller} vs about ${money(ref.priceUsd)} typical: check it's the real product.`);
  if (price > ref.priceUsd * 2) flag("notable", suite, "price.high", `${brand} ${model}`, `${money(price)} at ${p.seller} vs about ${money(ref.priceUsd)} typical.`);
}

/* ---------------- Fit ---------------- */

/** One recommended item (pick or kit item) against the shopper's gear. */
export function checkFit(suite: string, where: string, type: EquipmentType, brand: string, model: string, product: CatalogProduct | undefined, fitChecks: { critical: boolean; status: string; text: string }[], setup: Setup, focus: BrewFocus) {
  checked(suite);
  const name = `${brand} ${model}`;
  const failed = fitChecks.filter((c) => c.critical && c.status === "fail");
  if (failed.length) flag("blocking", suite, "fit.critical-fail", where, `${name} is shown although it fails: ${failed.map((c) => c.text).join(" ")}`);

  const spec = specOf(type, brand, model);
  if (!spec) {
    flag("notable", suite, "spec.missing", where, `${name} isn't in the spec database, so compatibility can't be checked.`);
    return;
  }
  const m = setup.machine?.spec;
  const portafilter = m && m.format === "portafilter" ? m : undefined;

  if (spec.kind === "accessory") checkAccessory(suite, where, name, spec, product, setup, focus, portafilter);
  if (spec.kind === "grinder") checkGrinder(suite, where, name, spec, setup, focus, fitChecks);
  if (spec.kind === "scale" && portafilter) checkScale(suite, where, name, spec, portafilter, fitChecks);
  if (spec.kind === "kettle") checkKettle(suite, where, name, spec, setup, fitChecks);
  if (spec.kind === "espresso-machine") checkMachine(suite, where, name, spec, setup);
  if (spec.kind === "brewer") checkBrewer(suite, where, name, spec, setup);
}

type FitCheck = { critical: boolean; status: string; text: string };
/** Does the pick tell the shopper about this (a warning or failure whose text matches)? */
const cautions = (checks: FitCheck[], about: RegExp) => checks.some((c) => (c.status === "warn" || c.status === "fail") && about.test(c.text));

/** Espresso machine picks against the grinder the shopper owns. */
function checkMachine(suite: string, where: string, name: string, m: MachineSpec, setup: Setup) {
  const g = setup.grinder;
  if (!g) return;
  const can = g.spec.espresso;
  if (m.builtInGrinder && m.format === "portafilter" && (can === "entry" || can === "precise")) {
    flag("blocking", suite, "fit.double-grinder", where, `${name} has a built-in grinder, but ${g.name} already grinds for espresso.`);
  }
  if (m.builtInGrinder) return; // grinds for itself, whatever they own
  if (can === "none") flag("blocking", suite, "fit.machine-grinder", where, `${name} needs an espresso grinder; ${g.name} only grinds for filter, and the machine has none built in.`);
  if (can === "pressurized" && m.basketType === "non-pressurized") flag("blocking", suite, "fit.machine-grinder", where, `${name} has single-wall baskets only, which ${g.name} can't grind fine enough for.`);
}

/** Brewer picks against the grinder the shopper owns. */
function checkBrewer(suite: string, where: string, name: string, b: BrewerSpec, setup: Setup) {
  const g = setup.grinder;
  if (!g) return;
  if (b.builtInGrinder && g.spec.filter !== "none") flag("blocking", suite, "fit.double-grinder", where, `${name} is grind-and-brew, but ${g.name} already grinds for filter.`);
  if (!b.builtInGrinder && g.spec.filter === "none" && b.method !== "batch") flag("blocking", suite, "fit.brewer-grinder", where, `${name} needs a filter grind, which ${g.name} (espresso only) can't make.`);
}

/** Kettle picks: gooseneck for pour-over, and enough water for a full brew (or a warning saying not). */
function checkKettle(suite: string, where: string, name: string, k: KettleSpec, setup: Setup, checks: FitCheck[]) {
  const b = setup.brewer;
  if (!b) return;
  if (b.spec.needsGooseneck && !k.gooseneck) flag("blocking", suite, "fit.kettle", where, `${name} has no gooseneck, but ${b.name} is pour-over.`);
  if (b.spec.method !== "batch" && k.capacityMl < b.spec.maxBrewMl + 100 && !cautions(checks, /ml|capacity|brew/i)) {
    flag("blocking", suite, "fit.kettle-capacity", where, `${name} holds ${k.capacityMl} ml, short of a full ${b.spec.maxBrewMl} ml ${b.name} brew plus rinsing, and the pick doesn't say so.`);
  }
}

function checkAccessory(suite: string, where: string, name: string, a: AccessorySpec, product: CatalogProduct | undefined, setup: Setup, focus: BrewFocus, m?: MachineSpec) {
  const sa = setup.machine?.spec.format === "super-automatic";
  if (ESPRESSO_TOOLS.has(a.role) && sa) flag("blocking", suite, "fit.bean-to-cup", where, `${name} is a portafilter tool, but ${setup.machine!.name} is bean-to-cup.`);
  if (ESPRESSO_TOOLS.has(a.role) && focus === "filter" && !setup.machine) flag("blocking", suite, "fit.filter-only", where, `${name} is an espresso tool for a filter-only shopper.`);
  if (a.role === "pitcher" && setup.machine?.spec.steamWand === "none") flag("blocking", suite, "fit.no-steam", where, `${name} is a milk pitcher, but ${setup.machine!.name} has no steam wand.`);

  // Only accessories made in sizes (a WDT tool fits any basket).
  if (m && SIZED.has(a.role) && a.sizes?.length && product) {
    const [lo, hi] = FITS_MM[m.basketSize] ?? [0, 999];
    const chosen = mmIn(chosenText(product));
    const title = mmIn(product.title);
    const nums = chosen.length ? chosen : title.length === 1 ? title : [];
    if (nums.length && !nums.some((n) => n >= lo && n <= hi)) {
      flag("blocking", suite, "fit.size", where, `${name}: the link opens the ${nums.join("/")} mm version for a ${m.basketSize} mm basket (${setup.machine!.name}).`);
    } else if (!nums.length && !(product.order ?? []).some((o) => o.kind === "open" || o.kind === "fit")) {
      flag("notable", suite, "fit.size-unsaid", where, `${name}: no size chosen or named, and no "choose this size" line for the ${m.basketSize} mm basket.`);
    }
  }

  if (m && a.role === "portafilter" && product) {
    const own = MOUNT_WORDS[m.portafilter];
    const text = chosenText(product) || product.title;
    const others = Object.entries(MOUNT_WORDS).filter(([f, re]) => re !== own && f !== m.portafilter && re.test(text) && !(own && own.test(text)));
    if (own && others.length) flag("blocking", suite, "fit.mount", where, `${name}: "${text}" names ${others.map(([f]) => f).join("/")} but ${setup.machine!.name} is ${m.portafilter}.`);
    if (m.basketType === "pressurized" && setup.grinder && !["entry", "precise"].includes(setup.grinder.spec.espresso) && !m.builtInGrinder) {
      flag("blocking", suite, "fit.single-wall", where, `${name} needs a single-wall basket, which ${setup.grinder.name} can't grind for.`);
    }
  }

  if (a.role === "filters") {
    const b = setup.brewer?.spec;
    if (focus === "espresso" && !b) flag("blocking", suite, "fit.filters-espresso", where, `${name} offered to an espresso-only shopper.`);
    if (b && b.filter !== "unknown" && b.filter !== a.filterFit) flag("blocking", suite, "fit.paper-type", where, `${name} (${a.filterFit}) for ${setup.brewer!.name} (${b.filter}).`);
    if (b?.filterSize && product) {
      const want = b.filterSize;
      const text = chosenText(product) || product.title;
      const named = (SAME_PAPER[want] ?? []).filter((z) => PAPER_WORDS[z]?.test(text));
      if (named.length && !named.includes(want)) flag("blocking", suite, "fit.paper-size", where, `${name}: we'd send "${text}" (${named.join("/")}) for ${setup.brewer!.name}, which takes ${want}.`);
      else if (!named.length && !(product.order ?? []).some((o) => o.kind === "open" || o.kind === "fit")) flag("notable", suite, "fit.paper-size-unsaid", where, `${name}: paper size ${want} isn't chosen or named for ${setup.brewer!.name}.`);
    }
  }
}

function checkGrinder(suite: string, where: string, name: string, g: GrinderSpec, setup: Setup, focus: BrewFocus, checks: FitCheck[]) {
  const m = setup.machine?.spec;
  if (m && m.format === "portafilter" && !m.builtInGrinder && m.basketType === "non-pressurized" && (g.espresso === "none" || g.espresso === "pressurized")) {
    flag("blocking", suite, "fit.grinder-fineness", where, `${name} can't grind for ${setup.machine!.name}'s single-wall basket.`);
  }
  if (focus === "espresso" && !setup.machine && g.espresso === "none") flag("blocking", suite, "fit.grinder-espresso", where, `${name} is filter-only for an espresso shopper.`);
  if ((focus === "filter" || (setup.brewer && !setup.machine)) && g.filter === "none") flag("blocking", suite, "fit.grinder-filter", where, `${name} can't grind for filter.`);
  if (m?.format === "super-automatic" && focus === "espresso") flag("blocking", suite, "fit.grinder-bean-to-cup", where, `${name} offered although ${setup.machine!.name} grinds its own beans.`);
  // Brews both, with espresso to grind for: one grinder should do both, and switch without losing the setting.
  const espresso = focus === "both" && (!m || (m.format === "portafilter" && !m.builtInGrinder));
  if (espresso) {
    if ((g.filter === "none" || g.espresso === "none") && !cautions(checks, /espresso|filter|second grinder/i)) {
      flag("blocking", suite, "fit.grinder-both", where, `${name} can't do ${g.filter === "none" ? "filter" : "espresso"}, for a shopper who brews both, and the pick doesn't say so.`);
    } else if (!g.switchFriendly && !cautions(checks, /switch|setting/i)) {
      flag("notable", suite, "fit.grinder-switch", where, `${name} loses its espresso setting when switching to filter, and the pick doesn't say so.`);
    }
  }
}

function checkScale(suite: string, where: string, name: string, sc: ScaleSpec, m: MachineSpec, checks: FitCheck[]) {
  // Espresso needs a scale that keeps up with a 30-second shot.
  if (!sc.fastResponse && !cautions(checks, /slow|update|shot/i)) flag("blocking", suite, "fit.scale-speed", where, `${name} is slow to update for espresso, and the pick doesn't say so.`);
  const max = m.dripTray === "compact" ? 110 : 160;
  if (sc.widthMm > max) flag("blocking", suite, "fit.scale-width", where, `${name} is ${sc.widthMm} mm wide; the drip tray takes about ${max} mm.`);
  if (m.cupRoomMm !== undefined && sc.heightMm !== undefined && m.cupRoomMm - sc.heightMm < 55) {
    flag("blocking", suite, "fit.scale-height", where, `${name} (${sc.heightMm} mm) leaves ${m.cupRoomMm - sc.heightMm} mm for a cup under the spout.`);
  }
}

/* ---------------- Sets and kits ---------------- */

export function checkSet(suite: string, where: string, picks: Pick[], essential: boolean, ms: number, setup?: Setup) {
  const m = setup?.machine?.spec;
  if (picks.length && m?.format === "portafilter" && picks.every((p) => specOf("scale", p.brand, p.model))) {
    const fast = (p: Pick) => (specOf("scale", p.brand, p.model) as ScaleSpec).fastResponse;
    if (!fast(picks[0]) && picks.some(fast)) flag("notable", suite, "set.slow-scale-first", where, `${picks[0].brand} ${picks[0].model} (slow for espresso) ranks above faster scales.`);
  }
  checked(suite);
  if (!picks.length) {
    flag(essential ? "blocking" : "notable", suite, "set.empty", where, `No picks${essential ? " for an essential item" : ""}.`);
    return;
  }
  if (picks.length < 2) flag("notable", suite, "set.thin", where, `Only ${picks.length} pick.`);
  const names = picks.map((p) => `${p.brand} ${p.model}`.toLowerCase());
  const dup = names.filter((n, i) => names.indexOf(n) !== i);
  if (dup.length) flag("blocking", suite, "set.duplicate", where, `Same pick twice: ${dup.join(", ")}.`);
  // A caution pick ranked above one that fits without caveats.
  const clean = picks.findIndex((p) => p.fit?.verdict !== "caution");
  if (clean > 0) flag("notable", suite, "set.caution-first", where, `${picks[0].brand} ${picks[0].model} (caution) ranks above ${picks[clean].brand} ${picks[clean].model}, which fits without caveats.`);
  if (clean === -1) flag("info", suite, "set.all-caution", where, `Every pick carries a caution (e.g. "${picks[0].fit?.checks?.find((c) => c.status === "warn" && c.critical)?.text ?? ""}").`);
  if (ms > 20_000) flag("notable", suite, "perf.slow", where, `Took ${(ms / 1000).toFixed(1)} s.`);
}

export function checkKit(suite: string, where: string, kit: Kit, ownedTypes: EquipmentType[], exclude: string[]) {
  checked(suite);
  if (!kit.items.length) return flag("blocking", suite, "kit.empty", where, `Kit "${kit.name}" has no items.`);
  const main = kit.items.filter((i) => i.type !== "accessory");
  const types = main.map((i) => i.type);
  const twice = types.filter((t, i) => types.indexOf(t) !== i);
  if (twice.length) flag("blocking", suite, "kit.duplicate-type", where, `Kit "${kit.name}" has two ${twice[0]}s.`);
  const owned = main.filter((i) => ownedTypes.includes(i.type));
  if (owned.length) flag("blocking", suite, "kit.owned-type", where, `Kit "${kit.name}" includes a ${owned[0].type} (${owned[0].brand} ${owned[0].model}) the shopper already has.`);
  const ex = new Set(exclude.map((e) => e.toLowerCase()));
  const inCart = kit.items.filter((i) => ex.has(`${i.brand} ${i.model}`.toLowerCase()));
  if (inCart.length) flag("blocking", suite, "kit.cart-repeat", where, `Kit "${kit.name}" repeats ${inCart[0].brand} ${inCart[0].model}, already in the cart.`);
  const sum = kit.items.reduce((t, i) => t + (i.product?.price?.amount ?? 0), 0);
  const sumShip = kit.items.reduce((t, i) => t + (i.product ? totalPrice(i.product) : 0), 0);
  if (Math.abs(kit.total.amount - sum) > 1 && Math.abs(kit.total.amount - sumShip) > 1) {
    flag("blocking", suite, "kit.total", where, `Kit "${kit.name}" total ${money(kit.total.amount)} doesn't add up (items ${money(sum)}).`);
  }
}
