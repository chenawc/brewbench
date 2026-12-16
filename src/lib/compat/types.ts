/**
 * Equipment specs and compatibility results. Shared by the app and the API server,
 * so this folder only uses relative imports with .ts extensions and erasable TypeScript.
 */

/* ---------- Specs ---------- */

/** Pressurized (dual-wall) baskets build pressure themselves and forgive a coarse or uneven grind. */
export type BasketType = "pressurized" | "non-pressurized" | "both";
/** Nominal basket / portafilter diameter in mm. */
export type BasketSize = 49 | 51 | 53 | 54 | 58;
/** Portafilter mount family: bottomless portafilters must match it, not just the diameter. */
export type PortafilterFamily =
  | "e61"
  | "lamarzocco"
  | "rancilio"
  | "gaggia"
  | "breville-54"
  | "breville-58"
  /** De'Longhi Dedica and other 51 mm three-ear De'Longhi machines (not the La Specialista). */
  | "delonghi-51"
  /** De'Longhi La Specialista (EC9xxx): 51 mm, its own three-ear mount. */
  | "delonghi-specialista"
  /** Profitec Go and Move: take Profitec's own portafilters, not third-party E61 ones. */
  | "profitec-go"
  /** A mount we know, with no third-party portafilters we can recommend. */
  | "other"
  /** We weren't told and couldn't tell: check before ordering, don't rule it out. */
  | "unknown";

export interface MachineSpec {
  kind: "espresso-machine";
  /**
   * portafilter = you grind, dose and tamp (semi-automatic);
   * super-automatic = bean-to-cup: grinds, doses and brews internally, no portafilter.
   */
  format: "portafilter" | "super-automatic";
  /** Combination machines that also make drip/filter coffee (e.g. Ninja Luxe Café). */
  alsoBrews: boolean;
  basketType: BasketType;
  basketSize: BasketSize;
  portafilter: PortafilterFamily;
  builtInGrinder: boolean;
  steamWand: "none" | "auto" | "manual";
  /** entry = home appliance; prosumer = café-style; commercial = café-grade at home. */
  class: "entry" | "prosumer" | "commercial";
  flowControl: boolean;
  /** compact trays need a small scale (≈ ≤ 110 mm wide). */
  dripTray: "compact" | "standard";
  /**
   * Room from the drip tray to the spout, in mm, when it's tight (≈ under 90 mm): a scale plus a cup
   * must fit under it. Unset = enough room for a scale and an espresso cup.
   */
  cupRoomMm?: number;
  /**
   * The tamper in the box: plastic or metal when we know, "yes" when one comes but its material isn't
   * confirmed, "built-in" when the machine tamps for you (Breville Oracle). See compat/included.ts.
   */
  includedTamper: "none" | "plastic" | "metal" | "yes" | "built-in";
  /** Other accessories in the box, beyond the tamper (see Included). */
  includes?: Included;
}

/** How fine and precise a grinder can go for espresso. */
export type EspressoCapability = "none" | "pressurized" | "entry" | "precise";

export interface GrinderSpec {
  kind: "grinder";
  burr: "conical" | "flat";
  burrMm: number;
  adjustment: "stepless" | "stepped-fine" | "stepped";
  espresso: EspressoCapability;
  filter: "none" | "ok" | "excellent";
  /** Can you move between espresso and filter settings quickly without losing your place? */
  switchFriendly: boolean;
  singleDose: boolean;
  retention: "low" | "medium" | "high";
  power: "manual" | "home" | "heavy";
  heightCm: number;
  includes?: Included;
}

export interface ScaleSpec {
  kind: "scale";
  widthMm: number;
  /** Fast response (≈ ≤ 200 ms) matters for espresso shots. */
  fastResponse: boolean;
  timer: boolean;
  autoTimer: boolean;
  waterResistant: boolean;
  bluetooth: boolean;
  /** Approximate thickness: it eats into the room under an espresso machine's spout. */
  heightMm?: number;
  /** Most it can weigh, in grams. */
  maxG?: number;
}

/** Which paper filter a brewer takes. "none" = no paper (metal or built-in); "unknown" = not sure. */
export type FilterFit = "v60" | "kalita-185" | "chemex" | "aeropress" | "basket" | "none" | "unknown";
/**
 * The paper size within a filter type: V60 "01" | "02" | "03"; Kalita Wave "155" | "185" (FilterFit
 * "kalita-185" means any Kalita Wave); Chemex "6-cup" (6 cups and larger) | "3-cup"; drip machines
 * "basket" (8–12 cup flat-bottom) | "cone-4". See compat/filters.ts.
 */
export type FilterSize = "01" | "02" | "03" | "155" | "185" | "6-cup" | "3-cup" | "basket" | "cone-4";

export interface BrewerSpec {
  kind: "brewer";
  /** Grind-and-brew combination machines. */
  builtInGrinder: boolean;
  /** Blade grinders chop unevenly; burr grinders are the real thing. */
  grinderType?: "burr" | "blade";
  method: "pour-over" | "immersion" | "batch";
  /** Gooseneck kettle needed for a controlled pour. */
  needsGooseneck: boolean;
  maxBrewMl: number;
  filter: FilterFit;
  /** Which size of that paper. Unset = we don't know: the shopper checks. */
  filterSize?: FilterSize;
  includes?: Included;
}

export interface KettleSpec {
  kind: "kettle";
  gooseneck: boolean;
  tempControl: boolean;
  capacityMl: number;
  electric: boolean;
  includes?: Included;
}

export interface AccessorySpec {
  kind: "accessory";
  role: "tamper" | "distribution" | "puck-screen" | "funnel" | "basket" | "portafilter" | "pitcher" | "knock-box" | "towel" | "storage" | "filters";
  /** Basket diameters it's made for (sold as size variants). Empty = universal. */
  sizes?: BasketSize[];
  /** Exact variant to order per basket size, e.g. { 58: "58.5 mm" }. */
  variantBySize?: Partial<Record<BasketSize, string>>;
  /** Portafilter mounts it fits (bottomless portafilters). */
  families?: PortafilterFamily[];
  /** Exact variant to order per mount, e.g. { gaggia: "58 mm Gaggia" }: one diameter comes in several mounts. */
  variantByFamily?: Partial<Record<PortafilterFamily, string>>;
  /** Filter papers: which brewer they fit. */
  filterFit?: FilterFit;
  /** Filter papers: the sizes sold (as store variants or separate packs). Unset = one size fits all. */
  filterSizes?: FilterSize[];
}

export type AccessoryRole = AccessorySpec["role"];

/**
 * Accessories that come in the box with a product, by role. "basic" = it does the job, and a better
 * one is a real upgrade (a stock tamper vs a calibrated one); "good" = as good as most add-ons
 * (a stainless milk jug, a year of filter papers). Either way, buying one is optional.
 */
export type Included = Partial<Record<AccessoryRole, "basic" | "good">>;

export type AnySpec = MachineSpec | GrinderSpec | ScaleSpec | BrewerSpec | KettleSpec | AccessorySpec;

/* ---------- The user's setup ---------- */

export interface Owned<S> {
  /** What the user calls it, e.g. "Lelit Mara X". */
  name: string;
  spec: S;
  /** Fields we guessed because the model isn't in our spec database and the user didn't say. */
  assumed: string[];
  /** Where the spec came from. */
  source: "database" | "user" | "assumed";
}

export interface Setup {
  machine?: Owned<MachineSpec>;
  grinder?: Owned<GrinderSpec>;
  scale?: Owned<ScaleSpec>;
  brewer?: Owned<BrewerSpec>;
  kettle?: Owned<KettleSpec>;
}

/* ---------- Results ---------- */

export type CheckStatus = "pass" | "warn" | "fail" | "info";

export interface Check {
  /** Dimension id, e.g. "basket-precision". */
  id: string;
  /** Short label, e.g. "Espresso precision". */
  label: string;
  /** Critical = must pass to work; otherwise it's a preference or a splurge. */
  critical: boolean;
  status: CheckStatus;
  /** One plain-language sentence. */
  text: string;
}

export interface Fit {
  /** 0–100. Critical checks weigh most; preferences nudge. */
  score: number;
  verdict: "great" | "good" | "caution";
  checks: Check[];
  /** e.g. "Order the 58.5 mm size". */
  variant?: string;
  /** The same, for picking the store's variant: which size to choose and why (see lib/variants.ts). */
  want?: Want;
  /** Non-critical extras this pick brings, e.g. "Stepless adjustment". */
  splurges: string[];
}

/** Which of a product's store variants fits: the numbers its name must carry, by unit. */
export interface Want {
  /** e.g. { mm: 53.3 } for a tamper, { mm: 58, g: 18 } for a basket, { oz: 12 } for a pitcher. */
  units: Partial<Record<"mm" | "g" | "oz", number>>;
  /** How we say it: "53.3 mm". */
  label: string;
  /** Why this one: "fits your 54 mm basket". */
  why: string;
  /** Portafilters: the mount the store's variant (or title) must name. "unknown" = we can't check it. */
  mount?: PortafilterFamily;
  /**
   * Sizes with no unit (filter papers "02", "185", "6-cup"): regex sources (case-insensitive) that name
   * this size, and ones that name another. Strings, so a Want survives JSON.
   */
  named?: { match: string[]; other: string[] };
}

export interface Dimension {
  id: string;
  label: string;
  critical: boolean;
  /** What we read from the user's setup and what it implies. */
  explanation: string;
  /** True if it rests on an assumed spec. */
  assumed?: boolean;
}

export interface SetSummary {
  /** One-line headline for the set. */
  headline: string;
  /** What the picks were matched against, e.g. ["Lelit Mara X"]. */
  matchedAgainst: string[];
  dimensions: Dimension[];
  /** Picks we left out and why. */
  excluded: Array<{ name: string; reason: string }>;
}
