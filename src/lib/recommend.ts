import type { EquipmentItem, EquipmentType } from "@/types/equipment";
import type { BrewFocus, Tier } from "@/types/picks";
import { buildSetup } from "./compat/resolve.ts";
import { isPlausiblePrice } from "./plausible.ts";
import type { Setup } from "./compat/types.ts";
import { cameWith, inTheBox, inTheBoxSentence } from "./compat/included.ts";
import type { CartItem } from "@/types/cart";

/** Types we make picks for (everything except "other"). */
export const RECOMMENDABLE: EquipmentType[] = ["espresso-machine", "grinder", "brewer", "kettle", "scale", "accessory"];

export interface PickSet {
  type: EquipmentType;
  title: string;
  /** Why this set is suggested, in plain language. */
  reason: string;
  /** true = the setup needs it to work well; false = nice to have. */
  essential: boolean;
  /** Cart items of this type (the user may swap them). */
  inCart: CartItem[];
  /** A cart item already fills this need (not used for accessories, which you can have several of). */
  filled: boolean;
  /**
   * The setup to check this set's picks against: owned gear + everything in the cart
   * except cart items of this same type (so alternatives are judged fairly).
   */
  setup: Setup;
}

export interface Recommendation {
  focus: BrewFocus;
  /** What their gear suggests, before any choice of theirs. */
  inferredFocus: BrewFocus;
  tier: Tier;
  sets: PickSet[];
  ownedTypes: EquipmentType[];
  /** Resolved specs of what the user owns, sent to the picks API for compatibility checks. */
  setup: Setup;
  /** Jobs already done by combination equipment the user owns or has in the cart. */
  covered: Covered[];
  /**
   * What came in the box with their gear and what that means for the picks below, e.g. "Your Gaggia
   * Classic Pro came with a plastic tamper, so accessories are optional: a better tamper is an upgrade."
   */
  inBox?: string;
  /** Number of owned items and cart items considered. */
  counts: { owned: number; cart: number };
}

/** Rough price bands (USD) per type: [value/mid boundary, mid/premium boundary]. */
const BANDS: Partial<Record<EquipmentType, [number, number]>> = {
  "espresso-machine": [700, 2000],
  grinder: [250, 700],
  brewer: [100, 300],
  kettle: [80, 170],
  scale: [60, 150],
};

/** Order sets by what matters most for how the user brews. */
const ORDER: Record<BrewFocus, EquipmentType[]> = {
  espresso: ["grinder", "scale", "accessory", "brewer", "kettle", "espresso-machine"],
  filter: ["grinder", "kettle", "scale", "brewer", "accessory", "espresso-machine"],
  both: ["grinder", "espresso-machine", "brewer", "kettle", "scale", "accessory"],
};

const TITLES: Record<EquipmentType, string> = {
  "espresso-machine": "Espresso machines",
  grinder: "Grinders",
  brewer: "Brewers",
  kettle: "Kettles",
  scale: "Scales",
  accessory: "Accessories",
  other: "Other",
};

function reasonFor(type: EquipmentType, focus: BrewFocus, items: EquipmentItem[]): string {
  const machine = items.find((i) => i.type === "espresso-machine");
  const name = machine ? `your ${machine.brand} ${machine.model}` : "";
  switch (type) {
    case "grinder":
      return focus === "espresso" && machine
        ? `A good grinder is the biggest upgrade for ${name}. Espresso needs a fine, even grind.`
        : "Fresh, even grounds matter more than anything else you buy. Start here.";
    case "scale":
      return focus === "espresso"
        ? "Weighing your dose and shot is how you get the same great espresso twice."
        : "Weighing coffee and water makes a good cup easy to repeat.";
    case "kettle":
      return "A gooseneck kettle gives you a slow, steady pour for even extraction.";
    case "brewer":
      return focus === "espresso"
        ? "Fancy a change from espresso? These make clean, easy filter coffee."
        : "Pick your style: pour-over for clarity, or a batch brewer for ease.";
    case "accessory":
      return focus === "espresso"
        ? `Small tools that make ${name || "your espresso"} more consistent and less messy.`
        : "Little things that keep beans fresh and brewing tidy.";
    case "espresso-machine":
      return focus === "filter"
        ? "Curious about espresso and milk drinks? Here's where to start."
        : "The heart of an espresso setup, matched to your budget.";
    default:
      return "";
  }
}

/** Something a combination machine the user owns already takes care of. */
export interface Covered {
  type: EquipmentType;
  /** The owned item doing the job, e.g. "Breville Barista Express". */
  by: string;
  /** Plain-language note, e.g. "has a grinder built in". */
  note: string;
  /** Hide the set entirely (nothing standalone would help), vs. keep it as an optional upgrade. */
  hidden: boolean;
  /** The covering item is in the cart rather than owned. */
  fromCart?: boolean;
}

/**
 * What the user's combination equipment already covers:
 * - espresso machine with a built-in grinder → grinder (an upgrade is still possible, except on
 *   bean-to-cup machines, which can't use an external grinder for espresso)
 * - machine that also brews drip (Ninja Luxe Café) → brewer, and the grinder for filter too
 * - grind-and-brew drip machine → grinder for filter
 * - batch brewer → kettle (it heats its own water)
 */
function coverage(setup: Setup, filterGear: boolean): Covered[] {
  const out: Covered[] = [];
  const m = setup.machine;
  const b = setup.brewer;
  if (m?.spec.builtInGrinder) {
    const sa = m.spec.format === "super-automatic";
    out.push({
      type: "grinder",
      by: m.name,
      note: sa ? "grinds its own beans" : "has a grinder built in",
      // Bean-to-cup + no filter gear: a standalone grinder has nothing to feed.
      hidden: sa && !filterGear && !m.spec.alsoBrews,
    });
  }
  if (m?.spec.alsoBrews) out.push({ type: "brewer", by: m.name, note: "also brews drip coffee", hidden: false });
  if (b?.spec.builtInGrinder && !out.some((c) => c.type === "grinder")) {
    out.push({ type: "grinder", by: b.name, note: "grinds its own beans", hidden: false });
  }
  if (b?.spec.method === "batch") out.push({ type: "kettle", by: b.name, note: "heats its own water", hidden: false });
  return out;
}

/**
 * Types the user's setup needs, using the specs of what they own (combination machines included):
 * - grinder: essential unless every way they brew already has one built in
 * - scale: essential for portafilter espresso and pour-over; optional for bean-to-cup and batch
 * - accessories: essential for single-wall portafilter espresso when the machine came without a tamper
 *   (anything that came in the box, a tamper or a milk jug, makes a better one optional)
 * - brewer: essential if they have filter gear but nothing to brew in (a drip-capable machine counts)
 * - kettle: essential for pour-over, optional when the brewer heats its own water
 * With nothing to brew with yet, only a grinder is essential until they choose a style.
 */
function essentials(setup: Setup, espresso: boolean, filter: boolean, owned: Set<EquipmentType>) {
  const need = new Set<EquipmentType>();
  const m = setup.machine?.spec;
  const b = setup.brewer?.spec;
  const portafilter = m?.format === "portafilter";
  const espressoGrinderCovered = !m || m.builtInGrinder;
  const filterGrinderCovered = !!b?.builtInGrinder || !!(m?.alsoBrews && m.builtInGrinder);
  const drip = !!b || !!m?.alsoBrews;

  if (!espresso && !filter) need.add("grinder");
  if ((espresso && !espressoGrinderCovered) || (filter && !filterGrinderCovered)) need.add("grinder");
  if (espresso && portafilter) {
    need.add("scale");
    if (m.basketType !== "pressurized" && m.includedTamper === "none") need.add("accessory");
  }
  if (filter) {
    if (!drip) need.add("brewer");
    if (!drip || b?.method === "pour-over") (need.add("kettle"), need.add("scale"));
  }
  owned.forEach((t) => need.delete(t));
  return need;
}

/** The "in the box" line: why accessories are essential or optional, given what came with their gear. */
function inBoxNote(setup: Setup, sets: PickSet[]): string | undefined {
  const acc = sets.find((s) => s.type === "accessory");
  const box = Object.values(inTheBox(setup));
  if (!box.length) {
    const m = setup.machine;
    return acc?.essential && m?.spec.includedTamper === "none"
      ? `${cameWithout(m.name)}, so accessories are essential: start with a tamper.`
      : undefined;
  }
  if (box.every((i) => i.role === "filters")) return `${cameWith(box)}, so you won't need more filters for a while.`;
  const better = box.length > 1 ? "better ones are upgrades, not musts" : `a better ${box[0].noun.replace(/^(plastic|metal) /, "")} is an upgrade, not a must`;
  return acc && !acc.essential ? `${cameWith(box)}, so accessories are optional: ${better}.` : `${cameWith(box)}, so ${better}.`;
}

const cameWithout = (name: string) =>
  name.endsWith(" (in your cart)") ? `The ${name.replace(/ \(in your cart\)$/, "")} in your cart comes without a tamper` : `Your ${name} came without a tamper`;

/** Cart items as equipment, so the spec resolver treats them like owned gear. */
const asItem = (c: CartItem): EquipmentItem => ({
  id: c.id,
  type: c.type,
  brand: c.brand,
  model: c.model,
  product: c.product,
  addedAt: c.addedAt,
  planned: true,
});

/**
 * Work out brew focus, budget tier and which pick sets to show from what the user owns
 * plus what's in their cart (the setup they're planning).
 */
export function recommend(ownedItems: EquipmentItem[], cart: CartItem[] = [], focusOverride?: BrewFocus): Recommendation {
  const cartItems = cart.map(asItem);
  const items = [...ownedItems, ...cartItems];
  const ownedTypes = new Set(ownedItems.map((i) => i.type));
  const planned = new Set(items.map((i) => i.type)); // owned or in cart
  const setup = buildSetup(items);
  const espresso = planned.has("espresso-machine");
  // A machine that also brews drip (e.g. Ninja Luxe Café) counts as filter gear too.
  const filter = planned.has("brewer") || planned.has("kettle") || !!setup.machine?.spec.alsoBrews;
  const inferred: BrewFocus = espresso && !filter ? "espresso" : filter && !espresso ? "filter" : "both";
  // The user can say how they brew (e.g. with nothing added yet); otherwise we infer it from their gear.
  const focus: BrewFocus = focusOverride ?? inferred;

  // Tier: average of where each owned, priced product sits in its type's price band.
  const levels = ownedItems.flatMap((i) => {
    const band = BANDS[i.type];
    const price = i.product?.price?.amount;
    // A matched listing priced like a part or bad data says nothing about their budget.
    if (!band || price == null || !isPlausiblePrice(i.type, i.product?.price)) return [];
    return [price < band[0] ? 0 : price < band[1] ? 1 : 2];
  });
  const avg = levels.length ? levels.reduce((a, b) => a + b, 0) / levels.length : 1;
  const tier: Tier = avg < 0.67 ? "value" : avg < 1.5 ? "mid" : "premium";

  const covered = coverage(setup, planned.has("brewer") || planned.has("kettle"))
    .filter((c) => !planned.has(c.type))
    .map((c) => ({ ...c, fromCart: c.by.endsWith("(in your cart)") }));
  const hidden = new Set(covered.filter((c) => c.hidden).map((c) => c.type));
  const need = essentials(setup, espresso, filter, ownedTypes);

  const sets = ORDER[focus]
    .filter((t) => !ownedTypes.has(t) && !hidden.has(t))
    .map((type) => {
      const inCart = cart.filter((c) => c.type === type);
      const cov = covered.find((c) => c.type === type);
      const box = type === "accessory" ? inTheBoxSentence(Object.values(inTheBox(setup))) : undefined;
      const reason = cov
        ? `Your ${cov.by} ${cov.note}, so this is an optional upgrade.`
        : [reasonFor(type, focus, items), box].filter(Boolean).join(" ");
      return {
        type,
        title: TITLES[type],
        reason,
        essential: need.has(type),
        inCart,
        filled: type !== "accessory" && inCart.length > 0,
        setup: inCart.length ? buildSetup([...ownedItems, ...cartItems.filter((i) => i.type !== type)]) : setup,
      };
    })
    .sort((a, b) => Number(b.essential) - Number(a.essential)); // essentials first, otherwise keep ORDER

  return { focus, inferredFocus: inferred, tier, sets, ownedTypes: [...ownedTypes], setup, covered, inBox: inBoxNote(setup, sets), counts: { owned: ownedItems.length, cart: cart.length } };
}
