import type { EquipmentType } from "../src/types/equipment.ts";
import type { Tier } from "../src/types/picks.ts";
import type { CustomKitResponse, Kit, KitItem, KitStyle, KitsResponse } from "../src/types/kits.ts";
import type { AccessorySpec, AnySpec, Fit, Setup } from "../src/lib/compat/types.ts";
import { evaluate, isCompatible } from "../src/lib/compat/evaluate.ts";
import { searchCatalog } from "./catalog.ts";
import { bestOffer, curated, specFor, type Curated } from "./picks.ts";
import { listingsFor } from "./listingCheck.ts";
import { withVariants } from "./variants.ts";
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
}

const RECIPES: Recipe[] = [
  { id: "starter", name: "Starter", tagline: "Everything you need, nothing you don't.", base: "value", grinder: "value", extras: [], separateGrinder: false, upgrades: false },
  { id: "grinder-first", name: "Grinder-first", tagline: "Spend where it shows in the cup: a better grinder.", base: "value", grinder: "mid", extras: ["distribution"], separateGrinder: true, upgrades: false },
  { id: "sweet-spot", name: "Sweet spot", tagline: "Mid-range across the board, with the extras that help.", base: "mid", grinder: "mid", extras: ["distribution", "puck-screen", "pitcher", "storage"], separateGrinder: false, upgrades: false },
  { id: "enthusiast", name: "Enthusiast", tagline: "Prosumer gear and a precise grinder, with room to grow.", base: "mid", grinder: "premium", extras: ["distribution", "puck-screen", "pitcher", "funnel", "portafilter", "storage"], separateGrinder: true, upgrades: true },
  { id: "no-compromises", name: "No compromises", tagline: "Café-grade at home.", base: "premium", grinder: "premium", extras: ["distribution", "puck-screen", "pitcher", "funnel", "basket", "portafilter", "storage"], separateGrinder: true, upgrades: true },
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
      if (d > 1 && type !== "accessory") return null; // stay near the kit's budget
      return { c, spec, fit, rank: fit.score - d * 15 };
    })
    .filter((x): x is { c: Curated; spec: AnySpec; fit: Fit; rank: number } => x !== null)
    .sort((a, b) => b.rank - a.rank);

  for (const { c, spec, fit } of ranked.slice(0, 4)) {
    const { results } = await searchCatalog(c.brand, c.model, undefined, 8);
    // The variant to order (e.g. the 53.3 mm tamper), from a store that sells it.
    const product = bestOffer(await withVariants(listingsFor(c.brand, c.model, type, results), fit.want), type);
    if (product?.price) return { type, role: role ? ROLE_LABEL[role] : TYPE_LABEL[type] ?? type, c, spec, product };
  }
  return undefined;
}

/** Which slots a kit needs, given the user's gear and what the kit has chosen so far. */
async function buildKit(recipe: Recipe, style: KitStyle, setup: Setup, owned: Set<EquipmentType>, exclude: Set<string>): Promise<Kit | null> {
  const chosen: Chosen[] = [];
  const notes: string[] = [];
  const add = async (type: EquipmentType, tier: Tier, role?: Role, allow?: (spec: AnySpec) => boolean) => {
    const ch = await fill(type, role, tier, style, setup, chosen, allow, exclude);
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
    items.push({ type: ch.type, role: ch.role, brand: ch.c.brand, model: ch.c.model, tier: ch.c.tier, why: ch.c.why, product: ch.product, fit });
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
  if (kits.length) cache.set(key, { at: Date.now(), body });
  return body;
}

/** Optional accessories in the order extra budget goes to them: biggest difference in the cup first. */
const EXTRA_PRIORITY: Role[] = ["distribution", "puck-screen", "pitcher", "storage", "funnel", "portafilter", "basket"];

/** Main-gear budget levels, cheapest first: [everything else, grinder]. */
const LEVELS: [Tier, Tier][] = [
  ["value", "value"],
  ["value", "mid"],
  ["mid", "mid"],
  ["mid", "premium"],
  ["premium", "premium"],
];
const LEVEL_TEXT: Record<Tier, string> = { value: "Value", mid: "Mid-range", premium: "Premium" };

const customCache = new Map<string, { at: number; body: CustomKitResponse }>();
const usd = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;

/**
 * A kit built to the user's own budget (USD). Main gear first, since that's where money shows in the
 * cup: the highest budget level whose essentials fit. Leftover money then goes to optional accessories,
 * most useful first, as long as the total stays within budget. If even the cheapest compatible kit
 * costs more, that kit is returned and marked over budget.
 */
export async function getCustomKit(style: KitStyle, setup: Setup, ownedTypes: EquipmentType[], exclude: string[], budget: number): Promise<CustomKitResponse> {
  const excluded = new Set(exclude.map((e) => e.toLowerCase()));
  const key = JSON.stringify([style, setup, [...ownedTypes].sort(), [...excluded].sort(), budget]);
  const hit = customCache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.body;
  const { scoped, owned } = scope(style, setup, ownedTypes);

  type Plan = { level: [Tier, Tier]; separate: boolean; extras: Role[]; upgrades: boolean };
  const recipe = (p: Plan): Recipe => ({
    id: "custom",
    name: "Your budget",
    tagline: "",
    base: p.level[0],
    grinder: p.level[1],
    extras: p.extras,
    separateGrinder: p.separate,
    upgrades: p.upgrades,
    accessories: p.level[0] === "premium" ? "mid" : undefined,
  });
  const build = (p: Plan) => buildKit(recipe(p), style, scoped, owned, excluded);

  // 1. Main gear: the priciest essentials-only kit that fits, across budget levels, with and without
  // an all-in-one machine (a machine with a grinder built in vs a separate grinder).
  let best: { kit: Kit; plan: Plan } | undefined;
  let cheapest: { kit: Kit; plan: Plan } | undefined;
  for (const level of LEVELS) {
    for (const separate of [false, true]) {
      const plan: Plan = { level, separate, extras: [], upgrades: false };
      const kit = await build(plan);
      if (!kit) continue;
      if (!cheapest || kit.total.amount < cheapest.kit.total.amount) cheapest = { kit, plan };
      if (kit.total.amount <= budget && (!best || kit.total.amount > best.kit.total.amount)) best = { kit, plan };
    }
  }
  if (!cheapest) return { budget, kit: null, overBudget: false };

  // 2. Leftover money: optional accessories one at a time, most useful first, then better versions of
  // tools that came in the box. Anything that would push the total over is skipped.
  let chosen = best ?? cheapest;
  if (best) {
    const steps: Array<(p: Plan) => Plan> = [
      ...EXTRA_PRIORITY.map((r) => (p: Plan) => ({ ...p, extras: [...p.extras, r] })),
      (p: Plan) => ({ ...p, upgrades: true }),
    ];
    for (const step of steps) {
      const plan = step(chosen.plan);
      const kit = await build(plan);
      if (kit && kit.total.amount <= budget && kit.items.length > chosen.kit.items.length) chosen = { kit, plan };
    }
  }
  const overBudget = !best;

  // Same shape as the other kits (items, fit checks, works-together, notes), with budget wording.
  const kit: Kit = { ...chosen.kit, notes: [...chosen.kit.notes] };
  const total = kit.total.amount;
  const [base, grinder] = chosen.plan.level;
  const hasGrinder = kit.items.some((i) => i.type === "grinder");
  const accessoriesOnly = kit.items.every((i) => i.type === "accessory");
  kit.id = "custom";
  kit.name = "Your budget";
  kit.tagline = overBudget
    ? `The lowest-priced compatible kit we can build is ${usd(total)}, over your ${usd(budget)} budget.`
    : accessoriesOnly
      ? `The most useful tools for your setup, within ${usd(budget)}.`
      : `${LEVEL_TEXT[base]} gear${hasGrinder && grinder !== base ? ` with a ${LEVEL_TEXT[grinder].toLowerCase()} grinder` : ""}, chosen to fit ${usd(budget)}.`;
  kit.notes.unshift(
    overBudget
      ? `Over budget by ${usd(total - budget)}. Untick items you can do without, or raise your budget.`
      : `${usd(total)} of your ${usd(budget)} budget${budget - total >= 1 ? `, with ${usd(budget - total)} to spare` : ""}.`,
  );
  const body: CustomKitResponse = { budget, kit, overBudget };
  customCache.set(key, { at: Date.now(), body });
  return body;
}
