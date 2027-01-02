import type { EquipmentType } from "../src/types/equipment.ts";
import type { Tier } from "../src/types/picks.ts";
import type { CustomKitResponse, Kit, KitItem, KitStyle, KitsResponse } from "../src/types/kits.ts";
import type { AccessorySpec, AnySpec, Fit, Setup } from "../src/lib/compat/types.ts";
import { evaluate, isCompatible } from "../src/lib/compat/evaluate.ts";
import { searchCatalog } from "./catalog.ts";
import { bestOffer, curated, offersFor, specFor, type Curated } from "./picks.ts";
import { storeCount } from "../src/lib/offers.ts";
import { listingsFor } from "./listingCheck.ts";
import { failedLookups, withVariants } from "./variants.ts";
import { inTheBox, listInBox, type InTheBox } from "../src/lib/compat/included.ts";

/**
 * Recommended kits: complete sets of gear, built around what the user owns, at 3–5 budgets.
 *
 * Each kit is assembled slot by slot in dependency order (machine → grinder → brewer → kettle →
 * scale → accessories). Every candidate is checked with the same compatibility rules as Explore
 * against the user's gear plus everything already chosen for that kit, so a kit can never contain
 * e.g. a combo machine and a separate grinder, or a 54 mm tamper for a 58 mm machine.
 * When the kit is complete, every item is re-checked against all the others.
 */

type Role = AccessorySpec["role"];

interface Recipe {
  id: string;
  name: string;
  tagline: string;
  /** Tier for most slots. */
  base: Tier;
  /** Tier for the grinder (where extra money shows in the cup). */
  grinder: Tier;
  /** Optional accessories added beyond the essentials, by budget. */
  extras: Role[];
  /** The point of this kit is a standalone grinder, so skip machines with one built in. */
  separateGrinder: boolean;
  /** Fuller kits may replace basic accessories that came in the box (a stock tamper) with better ones. */
  upgrades: boolean;
  /** Tier for accessories (default: value, with mid for baskets and portafilters). */
  accessories?: Tier;
  /**
   * Budget kits: the most to spend on each piece of main gear. Each slot then takes the priciest
   * compatible pick within its cap (or the cheapest, if none is), ignoring tiers.
   */
  caps?: Partial<Record<EquipmentType, number>>;
}

const RECIPES: Recipe[] = [
  { id: "starter", name: "Starter", tagline: "Everything you need, nothing you don't.", base: "value", grinder: "value", extras: [], separateGrinder: false, upgrades: false },
  { id: "grinder-first", name: "Grinder-first", tagline: "Spend where it shows in the cup: a better grinder.", base: "value", grinder: "mid", extras: ["distribution"], separateGrinder: true, upgrades: false },
  { id: "sweet-spot", name: "Sweet spot", tagline: "Mid-range across the board, with the extras that help.", base: "mid", grinder: "mid", extras: ["distribution", "knock-box", "puck-screen", "towel", "pitcher", "storage"], separateGrinder: false, upgrades: false },
  { id: "enthusiast", name: "Enthusiast", tagline: "Prosumer gear and a precise grinder, with room to grow.", base: "mid", grinder: "premium", extras: ["distribution", "knock-box", "puck-screen", "towel", "pitcher", "funnel", "portafilter", "storage"], separateGrinder: true, upgrades: true },
  { id: "no-compromises", name: "No compromises", tagline: "Café-grade at home.", base: "premium", grinder: "premium", extras: ["distribution", "knock-box", "puck-screen", "towel", "pitcher", "funnel", "basket", "portafilter", "storage"], separateGrinder: true, upgrades: true },
];

/** Names when the grinder is already covered, so grinder-led wording doesn't apply. */
const COVERED_GRINDER_NAMES: Record<string, { name: string; tagline: string }> = {
  starter: { name: "Starter", tagline: "Everything you still need, nothing you don't." },
  "grinder-first": { name: "Step up", tagline: "The essentials plus a tool for more even extraction." },
  "sweet-spot": { name: "Sweet spot", tagline: "Mid-range picks with the extras that help." },
  enthusiast: { name: "Enthusiast", tagline: "Better gear and a fuller toolkit, with room to grow." },
  "no-compromises": { name: "No compromises", tagline: "Premium picks and every upgrade worth having." },
};

/** Names for accessory-only kits (main gear already owned or in the cart). */
const TOOLKIT_NAMES: Record<string, { name: string; tagline: string }> = {
  starter: { name: "The essentials", tagline: "The one or two tools your setup still needs." },
  "grinder-first": { name: "Better shots", tagline: "Essentials plus a tool for more even extraction." },
  "sweet-spot": { name: "Barista toolkit", tagline: "Everything for clean, consistent shots and milk." },
  enthusiast: { name: "Full toolkit", tagline: "A complete bench, from dosing to diagnosing shots." },
  "no-compromises": { name: "Everything", tagline: "Every upgrade worth having." },
};

const tierOrder: Tier[] = ["value", "mid", "premium"];
const ROLE_LABEL: Record<Role, string> = {
  tamper: "Tamper",
  distribution: "Distribution tool",
  "puck-screen": "Puck screen",
  "knock-box": "Knock box",
  towel: "Microfiber towel",
  funnel: "Dosing funnel",
  basket: "Precision basket",
  portafilter: "Bottomless portafilter",
  pitcher: "Milk pitcher",
  storage: "Bean storage",
  filters: "Paper filters",
};
const TYPE_LABEL: Partial<Record<EquipmentType, string>> = {
  "espresso-machine": "Espresso machine",
  grinder: "Grinder",
  brewer: "Brewer",
  kettle: "Kettle",
  scale: "Scale",
};

interface Chosen {
  type: EquipmentType;
  role: string;
  c: Curated;
  spec: AnySpec;
  product: KitItem["product"];
  stores?: number;
}

/** The user's setup plus kit items chosen so far (accessories don't change compatibility of others). */
function withChosen(base: Setup, chosen: Chosen[], skip?: Chosen): Setup {
  const s: Setup = { ...base };
  for (const ch of chosen) {
    if (ch === skip) continue;
    const owned = { name: `${ch.c.brand} ${ch.c.model}`, spec: ch.spec, assumed: [], source: "database" as const };
    if (ch.spec.kind === "espresso-machine" && !s.machine) s.machine = owned as Setup["machine"];
    if (ch.spec.kind === "grinder" && !s.grinder) s.grinder = owned as Setup["grinder"];
    if (ch.spec.kind === "scale" && !s.scale) s.scale = owned as Setup["scale"];
    if (ch.spec.kind === "brewer" && !s.brewer) s.brewer = owned as Setup["brewer"];
    if (ch.spec.kind === "kettle" && !s.kettle) s.kettle = owned as Setup["kettle"];
  }
  return s;
}

/** Pick the best compatible candidate for one slot that has a real listing. */
async function fill(
  type: EquipmentType,
  role: Role | undefined,
  target: Tier,
  style: KitStyle,
  setup: Setup,
  chosen: Chosen[],
  allow: (spec: AnySpec) => boolean = () => true,
  exclude: Set<string> = new Set(),
  cap?: number,
): Promise<Chosen | undefined> {
  const t = tierOrder.indexOf(target);
  // Skip anything already in the cart (e.g. a tamper added from Explore gear).
  const pool = (curated[type] ?? []).filter((c) => c.focus.includes(style) && !exclude.has(`${c.brand} ${c.model}`.toLowerCase()));
  const ranked = pool
    .map((c) => {
      const spec = specFor(type, c);
      if (!spec) return null;
      if (role && (spec.kind !== "accessory" || spec.role !== role)) return null;
      if (!allow(spec)) return null;
      const fit = evaluate(spec, withChosen(setup, chosen), style);
      if (!isCompatible(fit)) return null;
      const d = Math.abs(tierOrder.indexOf(c.tier) - t);
      if (d > 1 && type !== "accessory" && cap === undefined) return null; // stay near the kit's budget
      return { c, spec, fit, rank: fit.score - d * 15 };
    })
    .filter((x): x is { c: Curated; spec: AnySpec; fit: Fit; rank: number } => x !== null)
    .sort((a, b) => b.rank - a.rank);

  // Picks with a caution on a must-have check ("likely too wide for your drip tray", "check your
  // brewer takes these") only when nothing without one is available. Paper filters are left out
  // instead: buyers should use the ones made for their brewer (the kit notes it).
  const cautioned = (f: Fit) => f.checks.some((x) => x.critical && x.status === "warn");
  const noFallback = role === "filters";
  const preferClean = <T extends { fit: Fit }>(list: T[]): T[] => {
    const clean = list.filter((x) => !cautioned(x.fit));
    return noFallback || clean.length ? clean : list;
  };

  const role_ = role ? ROLE_LABEL[role] : TYPE_LABEL[type] ?? type;
  // The variant to order (e.g. the 53.3 mm tamper) at its lowest price, and how many stores sell it.
  const lookup = async (c: Curated, fit: Fit) => {
    const { results } = await searchCatalog(c.brand, c.model, undefined, 8);
    const listings = await withVariants(listingsFor(c.brand, c.model, type, results), fit.want);
    const product = bestOffer(listings, type);
    return product ? { product, stores: storeCount(offersFor(listings, type)) } : undefined;
  };

  // Budget kits: price every compatible candidate, then take the priciest within the cap (the best fit
  // among near-equal prices), or the cheapest if nothing is within it.
  if (cap !== undefined) {
    const priced: Array<{ c: Curated; spec: AnySpec; fit: Fit; product: NonNullable<Chosen["product"]>; stores: number; price: number }> = [];
    for (let k = 0; k < ranked.length; k += 6) {
      const batch = await Promise.all(ranked.slice(k, k + 6).map(async (r) => ({ ...r, found: await lookup(r.c, r.fit) })));
      for (const b of batch) if (b.found?.product.price) priced.push({ ...b, product: b.found.product, stores: b.found.stores, price: b.found.product.price.amount });
    }
    const usable = preferClean(priced);
    if (!usable.length) return undefined;
    const within = usable.filter((p) => p.price <= cap).sort((a, b) => b.price - a.price || b.fit.score - a.fit.score);
    const pick = within.length
      ? within.filter((p) => p.price >= within[0].price * 0.95).sort((a, b) => b.fit.score - a.fit.score)[0]
      : usable.sort((a, b) => a.price - b.price)[0];
    return { type, role: role_, c: pick.c, spec: pick.spec, product: pick.product, stores: pick.stores };
  }

  // Without a cap: clean picks first, in rank order; cautioned ones only after them (never for filters).
  const ordered = [...preferClean(ranked), ...(noFallback ? [] : ranked.filter((r) => cautioned(r.fit)))];
  for (const { c, spec, fit } of [...new Set(ordered)].slice(0, 4)) {
    const found = await lookup(c, fit);
    if (found?.product.price) return { type, role: role_, c, spec, product: found.product, stores: found.stores };
  }
  return undefined;
}

/** Which slots a kit needs, given the user's gear and what the kit has chosen so far. */
async function buildKit(recipe: Recipe, style: KitStyle, setup: Setup, owned: Set<EquipmentType>, exclude: Set<string>): Promise<Kit | null> {
  const chosen: Chosen[] = [];
  const notes: string[] = [];
  const add = async (type: EquipmentType, tier: Tier, role?: Role, allow?: (spec: AnySpec) => boolean) => {
    const ch = await fill(type, role, tier, style, setup, chosen, allow, exclude, type === "accessory" ? undefined : recipe.caps?.[type]);
    if (ch) chosen.push(ch);
    return ch;
  };
  const current = () => withChosen(setup, chosen);
  const espresso = style !== "filter";
  const filter = style !== "espresso";

  // 1. Brewing devices first: everything else depends on them.
  const standalone = (spec: AnySpec) => !("builtInGrinder" in spec && spec.builtInGrinder);
  const wantGrinder = recipe.separateGrinder && !owned.has("grinder");
  if (espresso && !owned.has("espresso-machine")) await add("espresso-machine", recipe.base, undefined, wantGrinder ? standalone : undefined);
  if (filter && !owned.has("brewer") && !current().machine?.spec.alsoBrews) await add("brewer", recipe.base, undefined, wantGrinder ? standalone : undefined);

  // 2. Grinder, unless a combination machine already covers every way they'll brew.
  const m = current().machine?.spec;
  const b = current().brewer?.spec;
  const espressoCovered = !espresso || !!m?.builtInGrinder;
  const filterCovered = !filter || !!b?.builtInGrinder || !!(m?.alsoBrews && m.builtInGrinder);
  if (!owned.has("grinder")) {
    if (!espressoCovered || !filterCovered) await add("grinder", recipe.grinder);
    else if (m?.builtInGrinder) notes.push(`The ${current().machine!.name} has a grinder built in, so there's no separate grinder.`);
    else if (b?.builtInGrinder) notes.push(`The ${current().brewer!.name} grinds its own beans, so there's no separate grinder.`);
  }

  // 3. Kettle for pour-over / immersion.
  const brewer = current().brewer?.spec;
  if (filter && !owned.has("kettle")) {
    if (!brewer || brewer.method !== "batch") await add("kettle", recipe.base);
    else notes.push(`The ${current().brewer!.name} heats its own water, so no kettle.`);
  }

  // 4. Scale: needed for portafilter espresso and pour-over.
  const portafilter = current().machine?.spec.format === "portafilter";
  if (!owned.has("scale") && ((espresso && portafilter) || (filter && brewer?.method !== "batch"))) {
    await add("scale", recipe.base);
  }

  // 5. Accessories: essentials first, then extras by budget. Anything that came in the box with the
  // gear (a tamper, a milk jug, filter papers) is left out, except that fuller kits replace basic ones.
  const mach = current().machine?.spec;
  const box = inTheBox(current());
  const leftOut: InTheBox[] = [];
  const wanted = (r: Role) => {
    const inc = box[r];
    if (!inc || (recipe.upgrades && inc.quality === "basic")) return true;
    if (!leftOut.includes(inc)) leftOut.push(inc);
    return false;
  };
  const roles: Role[] = [];
  if (espresso && mach?.format === "portafilter") {
    if (box.tamper) {
      if (wanted("tamper")) roles.push("tamper");
    } else if (mach.basketType !== "pressurized" || recipe.base !== "value") roles.push("tamper"); // none in the box
  }
  if (mach?.format === "super-automatic" && espresso) notes.push(`The ${current().machine!.name} is bean-to-cup, so no tamper or portafilter tools.`);
  if (filter && current().brewer?.spec.method === "pour-over" && wanted("filters")) roles.push("filters");
  for (const r of recipe.extras) if (!roles.includes(r) && wanted(r)) roles.push(r);
  for (const by of new Set(leftOut.map((i) => i.by))) {
    const items = leftOut.filter((i) => i.by === by);
    notes.push(`The ${by} comes with ${listInBox(items)}, so this kit leaves ${items.length > 1 ? "them" : "it"} out.`);
  }
  for (const r of roles) {
    const ch = await add("accessory", recipe.accessories ?? (r === "basket" || r === "portafilter" ? "mid" : "value"), r);
    if (!ch && r === "filters" && current().brewer) notes.push(`Use the paper filters made for the ${current().brewer!.name}; none of our picks are a sure fit.`);
    const stock = box[r];
    if (ch && stock) notes.push(`The ${ch.c.brand} ${ch.c.model} is an upgrade on the ${stock.noun} that comes with the ${stock.by}.`);
  }

  if (!chosen.length) return null;

  // Final check: every item against the user's gear plus all other kit items.
  const items: KitItem[] = [];
  const worksTogether: string[] = [];
  for (const ch of chosen) {
    const fit = evaluate(ch.spec, withChosen(setup, chosen, ch), style);
    if (!isCompatible(fit)) return null; // never ship a kit that conflicts with itself
    items.push({ type: ch.type, role: ch.role, brand: ch.c.brand, model: ch.c.model, tier: ch.c.tier, why: ch.c.why, product: ch.product, stores: ch.stores, fit });
    const reason = fit.checks.find((c) => c.critical && c.status === "pass");
    if (reason && worksTogether.length < 6) worksTogether.push(`${ch.c.brand} ${ch.c.model}: ${reason.text}`);
    // Size-to-order notes, unless the compatibility reason above already says it.
    if (fit.variant && !reason?.text.toLowerCase().includes(fit.variant.toLowerCase())) notes.push(`${ch.c.brand} ${ch.c.model}: ${fit.variant.toLowerCase()}.`);
  }

  // A kit built around one machine that grinds (and brews) is really an all-in-one.
  const allInOne =
    !chosen.some((c) => c.type === "grinder") &&
    chosen.some((c) => (c.spec.kind === "espresso-machine" || c.spec.kind === "brewer") && c.spec.builtInGrinder);
  const currency = items[0].product.price!.currency;
  const total = items.reduce((sum, i) => sum + (i.product.price?.currency === currency ? i.product.price.amount : 0), 0);
  // When owned gear and the cart already cover the main equipment, kits are toolkits: name them for that.
  // Accessory-only kits are toolkits; kits where the grinder is already covered (owned, in the cart,
  // or built into a machine) can't be "grinder-first", so they get budget-based wording instead.
  const grinderCovered = !items.some((i) => i.type === "grinder") && !allInOne;
  const toolkit = items.every((i) => i.type === "accessory")
    ? TOOLKIT_NAMES[recipe.id]
    : grinderCovered
      ? COVERED_GRINDER_NAMES[recipe.id]
      : undefined;
  return {
    id: recipe.id,
    name: toolkit?.name ?? (allInOne && !owned.has("grinder") ? "All-in-one" : recipe.name),
    tagline: toolkit?.tagline ?? (allInOne && !owned.has("grinder") ? "One machine grinds and brews: less counter space, less fuss." : recipe.tagline),
    items, total: { amount: Math.round(total * 100) / 100, currency }, worksTogether, notes };
}

/**
 * Only check against owned gear for the style asked for: a filter kit for an espresso owner
 * shouldn't be judged on espresso, and vice versa. "both" keeps everything.
 */
function scope(style: KitStyle, setup: Setup, ownedTypes: EquipmentType[]): { scoped: Setup; owned: Set<EquipmentType> } {
  const scoped: Setup =
    style === "filter"
      ? { ...setup, machine: setup.machine?.spec.alsoBrews ? setup.machine : undefined }
      : style === "espresso"
        ? { ...setup, brewer: undefined, kettle: undefined }
        : setup;
  const owned = new Set(
    ownedTypes.filter((t) => (style === "filter" ? t !== "espresso-machine" || !!scoped.machine : style === "espresso" ? t !== "brewer" && t !== "kettle" : true)),
  );
  return { scoped, owned };
}

const cache = new Map<string, { at: number; body: KitsResponse }>();
const CACHE_MS = 6 * 60 * 60 * 1000;

/**
 * @param setup     resolved specs of the user's gear AND their cart (cart items count as planned gear)
 * @param ownedTypes types already covered by owned gear or the cart (accessories excepted)
 * @param exclude   "brand model" of items already in the cart, so kits never repeat them
 */
export async function getKits(style: KitStyle, setup: Setup, ownedTypes: EquipmentType[], exclude: string[] = []): Promise<KitsResponse> {
  const excluded = new Set(exclude.map((e) => e.toLowerCase()));
  const key = JSON.stringify([style, setup, [...ownedTypes].sort(), [...excluded].sort()]);
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.body;
  const failedBefore = failedLookups();

  const { scoped, owned } = scope(style, setup, ownedTypes);
  const built: Kit[] = [];
  // Sequential on purpose: lookups are rate-limited, and most are cached after the first kit.
  for (const recipe of RECIPES) {
    const kit = await buildKit(recipe, style, scoped, owned, excluded);
    if (kit) built.push(kit);
  }

  // Kits should differ in their main gear, not just accessories. Keep the first kit for each
  // main-gear combination; only bring near-duplicates back if that leaves fewer than three.
  const sig = (k: Kit, all = false) =>
    k.items
      .filter((i) => all || i.type !== "accessory")
      .map((i) => `${i.brand} ${i.model}`)
      .sort()
      .join("|") || "accessories-only";
  const kits: Kit[] = [];
  const nearDupes: Kit[] = [];
  const seen = new Set<string>();
  const seenFull = new Set<string>();
  for (const k of built) {
    if (seenFull.has(sig(k, true))) continue; // exact duplicate
    seenFull.add(sig(k, true));
    if (seen.has(sig(k))) nearDupes.push(k);
    else (seen.add(sig(k)), kits.push(k));
  }
  while (kits.length < 3 && nearDupes.length) kits.push(nearDupes.shift()!);
  kits.sort((a, b) => a.total.amount - b.total.amount);
  // Keep names unique (two budgets can both land on an all-in-one machine).
  const names = new Set<string>();
  for (const k of kits) {
    if (names.has(k.name)) k.name = `${k.name} plus`;
    names.add(k.name);
  }

  const basedOn = [setup.machine, setup.grinder, setup.scale, setup.brewer, setup.kettle].filter((x) => x).map((x) => x!.name);
  const body: KitsResponse = { style, kits, basedOn };
  // A store left out by a passing error shouldn't stay out for hours.
  if (kits.length && failedLookups() === failedBefore) cache.set(key, { at: Date.now(), body });
  return body;
}

/** Optional accessories in the order extra budget goes to them: biggest difference in the cup first. */
const EXTRA_PRIORITY: Role[] = ["distribution", "knock-box", "puck-screen", "towel", "pitcher", "storage", "funnel", "portafilter", "basket"];

/** How a budget is shared between main gear: where money shows most in the cup gets most. */
const WEIGHT: Partial<Record<EquipmentType, number>> = { "espresso-machine": 6, grinder: 3, brewer: 1.2, kettle: 0.6, scale: 0.5 };
/** Variations on the split to try: machine-led, balanced, grinder-led. */
const SPLITS: Array<Partial<Record<EquipmentType, number>>> = [{}, { "espresso-machine": 1.5 }, { grinder: 1.8 }, { "espresso-machine": 0.6, grinder: 1.5 }];
/** Share of the budget held back for accessories before main gear is chosen. */
const ACCESSORY_RESERVE = 0.08;

const customCache = new Map<string, { at: number; body: CustomKitResponse }>();
const usd = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;

/**
 * A kit built to the user's own budget (USD), aiming to use as much of it as it can without going over.
 *
 * 1. Main gear: each piece gets a share of the budget (machine most, then grinder, …) and the priciest
 *    compatible pick within its share. A few splits are tried, with and without all-in-one machines.
 * 2. Leftover money goes to optional accessories, most useful first, then better versions of tools that
 *    came in the box.
 * 3. Top-up: any money still left goes to stepping up one piece of main gear at a time.
 * If even the cheapest compatible kit costs more than the budget, that kit is returned, marked over budget.
 */
export async function getCustomKit(style: KitStyle, setup: Setup, ownedTypes: EquipmentType[], exclude: string[], budget: number): Promise<CustomKitResponse> {
  const excluded = new Set(exclude.map((e) => e.toLowerCase()));
  const key = JSON.stringify([style, setup, [...ownedTypes].sort(), [...excluded].sort(), budget]);
  const hit = customCache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.body;
  const failedBefore = failedLookups();
  const { scoped, owned } = scope(style, setup, ownedTypes);

  type Plan = { caps: Partial<Record<EquipmentType, number>>; separate: boolean; extras: Role[]; upgrades: boolean };
  const accTier: Tier = budget >= 3000 ? "mid" : "value";
  const recipe = (p: Plan): Recipe => ({
    id: "custom",
    name: "Your budget",
    tagline: "",
    base: "value",
    grinder: "value",
    extras: p.extras,
    separateGrinder: p.separate,
    upgrades: p.upgrades,
    accessories: accTier,
    caps: p.caps,
  });
  const build = (p: Plan) => buildKit(recipe(p), style, scoped, owned, excluded);
  type Built = { kit: Kit; plan: Plan };
  /**
   * Balanced: a separate grinder costs at least 30% of the espresso machine (up to $1,000), since the
   * grinder shows in the cup more than the machine. Stops "spend the budget" pairing a top machine with
   * an entry-level grinder.
   */
  const balanced = (k: Kit) => {
    const price = (t: EquipmentType) => k.items.find((i) => i.type === t)?.product.price?.amount;
    const machine = price("espresso-machine");
    const grinder = price("grinder");
    return !machine || !grinder || grinder >= Math.min(machine * 0.3, 1000);
  };
  const fits = (k: Kit | null): k is Kit => !!k && k.total.amount <= budget && balanced(k);

  // Main gear this kit may need, given what they own and how they brew.
  const espresso = style !== "filter";
  const filter = style !== "espresso";
  const slots = (["espresso-machine", "grinder", "brewer", "kettle", "scale"] as EquipmentType[]).filter(
    (t) => !owned.has(t) && (t === "espresso-machine" ? espresso : t === "brewer" || t === "kettle" ? filter : true),
  );
  const capsFor = (split: Partial<Record<EquipmentType, number>>) => {
    const w = (t: EquipmentType) => (WEIGHT[t] ?? 1) * (split[t] ?? 1);
    const sum = slots.reduce((s, t) => s + w(t), 0) || 1;
    const caps: Partial<Record<EquipmentType, number>> = {};
    for (const t of slots) caps[t] = (budget * (1 - ACCESSORY_RESERVE) * w(t)) / sum;
    return caps;
  };

  // Also try each real price point of the main piece (machine, else grinder): it takes exactly that
  // much, and the rest of the budget goes to the other gear, either by weight or mostly to the next
  // most important piece (usually the grinder). This finds e.g. a top machine with a grinder that just
  // fits, which fixed percentage splits step over.
  const bySize = [...slots].sort((a, b) => (WEIGHT[b] ?? 1) - (WEIGHT[a] ?? 1));
  const [lead, second] = bySize;
  const leadCaps = (price: number, favourSecond: boolean) => {
    const left = budget - price;
    const rest = slots.filter((t) => t !== lead);
    const caps: Partial<Record<EquipmentType, number>> = { [lead]: price };
    if (favourSecond && second) {
      caps[second] = left * 0.85;
      const others = rest.filter((t) => t !== second);
      const sum = others.reduce((n, t) => n + (WEIGHT[t] ?? 1), 0) || 1;
      for (const t of others) caps[t] = (left * 0.15 * (WEIGHT[t] ?? 1)) / sum;
    } else {
      const sum = rest.reduce((n, t) => n + (WEIGHT[t] ?? 1), 0) || 1;
      for (const t of rest) caps[t] = (left * (1 - ACCESSORY_RESERVE) * (WEIGHT[t] ?? 1)) / sum;
    }
    return caps;
  };
  const leadPrices: number[] = [];
  if (lead && slots.length > 1) {
    const pool = (curated[lead] ?? []).filter((c) => c.focus.includes(style));
    for (let k = 0; k < pool.length; k += 6) {
      const batch = await Promise.all(
        pool.slice(k, k + 6).map(async (c) => bestOffer(listingsFor(c.brand, c.model, lead, (await searchCatalog(c.brand, c.model, undefined, 8)).results), lead)?.price?.amount),
      );
      for (const price of batch) {
        // Worth trying: within budget, at least a quarter of it, and not within 3% of one already listed.
        if (price && price <= budget && price >= budget * 0.25 && !leadPrices.some((q) => Math.abs(q - price) / price < 0.03)) leadPrices.push(price);
      }
    }
  }
  const capSets = [...SPLITS.map(capsFor), ...leadPrices.flatMap((price) => [leadCaps(price, false), leadCaps(price, true)])];

  // 1. Main gear, essentials only.
  let best: Built | undefined;
  let cheapest: Built | undefined;
  for (const caps of capSets) {
    for (const separate of [false, true]) {
      const plan: Plan = { caps, separate, extras: [], upgrades: false };
      const kit = await build(plan);
      if (!kit) continue;
      if (!cheapest || kit.total.amount < cheapest.kit.total.amount) cheapest = { kit, plan };
      if (fits(kit) && (!best || kit.total.amount > best.kit.total.amount)) best = { kit, plan };
    }
  }
  // Nothing fits within the shares: try the lowest-priced gear outright before calling it over budget.
  let loose: Built | undefined;
  if (!best) {
    for (const separate of [false, true]) {
      const plan: Plan = { caps: Object.fromEntries(slots.map((t) => [t, 0])), separate, extras: [], upgrades: false };
      const kit = await build(plan);
      if (!kit) continue;
      if (!cheapest || kit.total.amount < cheapest.kit.total.amount) cheapest = { kit, plan };
      if (fits(kit) && (!best || kit.total.amount > best.kit.total.amount)) best = { kit, plan };
      if (kit.total.amount <= budget && (!loose || kit.total.amount > loose.kit.total.amount)) loose = { kit, plan };
    }
    best ??= loose;
  }
  // No main gear to buy (all owned, or the machine does the job): start from the most useful accessory
  // that fits the budget; step 2 then adds the rest.
  if (!cheapest) {
    for (const r of EXTRA_PRIORITY) {
      const plan: Plan = { caps: {}, separate: false, extras: [r], upgrades: false };
      const kit = await build(plan);
      if (!kit) continue;
      if (!cheapest || kit.total.amount < cheapest.kit.total.amount) cheapest = { kit, plan };
      if (!best && kit.total.amount <= budget) best = { kit, plan };
    }
  }
  if (!cheapest) return { budget, kit: null, overBudget: false };

  let chosen: Built = best ?? cheapest;
  if (best) {
    // Once a kit is chosen, later steps only need to stay within budget and no less balanced.
    const wasBalanced = balanced(chosen.kit);
    const tryPlan = async (plan: Plan) => {
      const kit = await build(plan);
      if (kit && kit.total.amount <= budget && (balanced(kit) || !wasBalanced) && kit.total.amount > chosen.kit.total.amount) chosen = { kit, plan };
    };
    // 2. Accessories, most useful first, then upgrades on tools that came in the box.
    for (const r of EXTRA_PRIORITY) await tryPlan({ ...chosen.plan, extras: [...chosen.plan.extras, r] });
    await tryPlan({ ...chosen.plan, upgrades: true });
    // 3. Top-up: give what's left to one piece of main gear at a time, biggest first.
    for (let pass = 0; pass < 2; pass++) {
      for (const t of [...slots].sort((a, b) => (WEIGHT[b] ?? 1) - (WEIGHT[a] ?? 1))) {
        const item = chosen.kit.items.find((i) => i.type === t);
        if (!item) continue;
        const left = budget - chosen.kit.total.amount;
        if (left < 20) break;
        await tryPlan({ ...chosen.plan, caps: { ...chosen.plan.caps, [t]: (item.product.price?.amount ?? 0) + left } });
      }
    }
  }
  const overBudget = !best;

  // Same shape as the other kits (items, fit checks, works-together, notes), with budget wording.
  const kit: Kit = { ...chosen.kit, notes: [...chosen.kit.notes] };
  const total = kit.total.amount;
  const main = kit.items.filter((i) => i.type !== "accessory").map((i) => `${i.brand} ${i.model}`);
  const around = main.length > 2 ? `${main.slice(0, 2).join(", ")} and more` : main.join(" and ");
  kit.id = "custom";
  kit.name = "Your budget";
  kit.tagline = overBudget
    ? `The lowest-priced compatible kit we can build is ${usd(total)}, over your ${usd(budget)} budget.`
    : main.length
      ? `Built around the ${around}, to make the most of ${usd(budget)}.`
      : `The most useful tools for your setup, within ${usd(budget)}.`;
  kit.notes.unshift(
    overBudget
      ? `Over budget by ${usd(total - budget)}. Untick items you can do without, or raise your budget.`
      : `${usd(total)} of your ${usd(budget)} budget (${Math.round((total / budget) * 100)}%)${budget - total >= 1 ? `, with ${usd(budget - total)} to spare` : ""}.`,
  );
  // Well under budget even after topping up: the top of our range is cheaper than their budget.
  if (!overBudget && total < budget * 0.85) {
    kit.notes.splice(
      1,
      0,
      `This is the top of our range for ${owned.size ? "what your setup still needs" : "this kind of setup"}: spending more wouldn't buy a better kit from our picks.`,
    );
  }
  const body: CustomKitResponse = { budget, kit, overBudget };
  if (failedLookups() === failedBefore) customCache.set(key, { at: Date.now(), body });
  return body;
}
