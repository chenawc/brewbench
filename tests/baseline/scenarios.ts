/**
 * Equipment scenarios: what a shopper owns (and has in the cart), and what we expect the site to do
 * with it. Every scenario runs through the same requests the Explore gear and Kits pages make, and
 * every pick and kit item is checked against rules.ts. `expect` adds scenario-specific checks.
 *
 * Add a scenario whenever a bug is fixed or a new kind of gear is supported.
 */
import type { EquipmentType } from "../../src/types/equipment.ts";
import type { BrewFocus } from "../../src/types/picks.ts";
import type { AccessoryRole } from "../../src/lib/compat/types.ts";

export interface Gear {
  type: EquipmentType;
  brand: string;
  model: string;
  /** Answers to the equipment form's detail questions (see src/data/detailFields.ts). */
  details?: Record<string, string>;
}

export interface Scenario {
  id: string;
  /** Plain words: who this shopper is. */
  name: string;
  owned: Gear[];
  cart?: Gear[];
  /** The "How do you brew?" choice; unset = inferred from their gear, as on the site. */
  focus?: BrewFocus;
  expect?: {
    /** Explore must offer these types. */
    sets?: EquipmentType[];
    /** …and must not offer these. */
    noSets?: EquipmentType[];
    /** Explore must mark these essential. */
    essential?: EquipmentType[];
    /** Accessory types that must (or must not) be offered. */
    roles?: AccessoryRole[];
    noRoles?: AccessoryRole[];
    /** Kits must not include these types (e.g. a grinder when the machine has one built in). */
    kitNoTypes?: EquipmentType[];
    /** Text that must appear in the fit checks of every pick of this accessory role, e.g. filter size. */
    roleCheck?: { role: AccessoryRole; text: RegExp };
  };
}

const m = (brand: string, model: string, details?: Record<string, string>): Gear => ({ type: "espresso-machine", brand, model, details });
const g = (brand: string, model: string, details?: Record<string, string>): Gear => ({ type: "grinder", brand, model, details });
const b = (brand: string, model: string, details?: Record<string, string>): Gear => ({ type: "brewer", brand, model, details });
const k = (brand: string, model: string): Gear => ({ type: "kettle", brand, model });
const s = (brand: string, model: string): Gear => ({ type: "scale", brand, model });

export const scenarios: Scenario[] = [
  /* ---------- Starting from nothing ---------- */
  { id: "empty-espresso", name: "Nothing yet, wants espresso", owned: [], focus: "espresso", expect: { sets: ["espresso-machine", "grinder", "scale"], noRoles: ["filters"] } },
  { id: "empty-filter", name: "Nothing yet, wants filter", owned: [], focus: "filter", expect: { sets: ["brewer", "grinder", "kettle"], noRoles: ["tamper", "portafilter"] } },
  { id: "empty-both", name: "Nothing yet, wants both", owned: [], focus: "both" },

  /* ---------- Entry espresso ---------- */
  { id: "bambino-plus", name: "Breville Bambino Plus only", owned: [m("Breville", "Bambino Plus")], expect: { essential: ["grinder"], roles: ["tamper", "pitcher"], noRoles: ["filters"], roleCheck: { role: "tamper", text: /53\.3|53 mm|54 mm/ } } },
  { id: "barista-express", name: "Breville Barista Express (built-in grinder)", owned: [m("Breville", "Barista Express")], expect: { kitNoTypes: ["espresso-machine"] } },
  { id: "barista-pro-encore", name: "Barista Pro plus a filter grinder", owned: [m("Breville", "Barista Pro"), g("Baratza", "Encore")] },
  { id: "gaggia", name: "Gaggia Classic Pro, no grinder", owned: [m("Gaggia", "Classic Pro")], expect: { essential: ["grinder"], roleCheck: { role: "portafilter", text: /Gaggia/ } } },
  { id: "gaggia-encore", name: "Gaggia Classic Pro + Baratza Encore (pressurized-only grinder)", owned: [m("Gaggia", "Classic Pro"), g("Baratza", "Encore")] },
  { id: "dedica", name: "De'Longhi Dedica (pressurized baskets only)", owned: [m("De'Longhi", "Dedica")], expect: { roleCheck: { role: "portafilter", text: /single-wall/i } } },
  { id: "dedica-encore", name: "Dedica + Baratza Encore", owned: [m("De'Longhi", "Dedica"), g("Baratza", "Encore")], expect: { noRoles: ["portafilter"] } },
  { id: "specialista", name: "De'Longhi La Specialista Arte", owned: [m("De'Longhi", "La Specialista Arte")] },

  /* ---------- Prosumer and café-grade ---------- */
  { id: "silvia-niche", name: "Rancilio Silvia + Niche Zero", owned: [m("Rancilio", "Silvia"), g("Niche", "Zero")], expect: { noSets: ["grinder"] } },
  { id: "marax-df64-lunar", name: "Lelit Mara X + DF64 + Acaia Lunar", owned: [m("Lelit", "Mara X"), g("Turin", "DF64"), s("Acaia", "Lunar")], expect: { noSets: ["grinder", "scale"], roleCheck: { role: "portafilter", text: /E61/ } } },
  { id: "linea-micra", name: "La Marzocco Linea Micra + Mahlkönig X54", owned: [m("La Marzocco", "Linea Micra"), g("Mahlkönig", "X54")] },
  { id: "profitec-go", name: "Profitec Go", owned: [m("Profitec", "Go")] },
  { id: "dual-boiler", name: "Breville Dual Boiler (58 mm Breville)", owned: [m("Breville", "Dual Boiler")], expect: { roleCheck: { role: "tamper", text: /58/ } } },
  { id: "flair", name: "Flair 58 lever (no steam wand)", owned: [m("Flair", "58")], expect: { noRoles: ["pitcher"] } },

  /* ---------- Bean-to-cup and combination machines ---------- */
  { id: "super-auto", name: "Philips LatteGo (bean-to-cup)", owned: [m("Philips", "LatteGo")], expect: { noSets: ["grinder"], noRoles: ["tamper", "portafilter", "basket", "puck-screen", "funnel", "distribution"] } },
  { id: "super-auto-v60", name: "Jura E8 + V60 02", owned: [m("Jura", "E8"), b("Hario", "V60 02")] },
  { id: "ninja", name: "Ninja Luxe Café (espresso + drip)", owned: [m("Ninja", "Luxe Café")] },

  /* ---------- Gear we don't recognise ---------- */
  { id: "rocket-guess", name: "Rocket Giotto (mount guessed: E61)", owned: [m("Rocket", "Giotto")] },
  { id: "unknown-58", name: "Unknown machine, told us 58 mm single-wall", owned: [m("Acme", "Barista 3000", { basketType: "non-pressurized", basketSize: "58" })] },
  { id: "unknown-blank", name: "Unknown machine, no details", owned: [m("Acme", "Barista 3000")] },
  { id: "unknown-brewer", name: "Unknown brewer, told us V60 size 01", owned: [b("Generic", "Ceramic Dripper", { method: "pour-over", filter: "v60", filterSize: "01" })], expect: { roleCheck: { role: "filters", text: /01/ } } },

  /* ---------- Filter ---------- */
  { id: "v60-plain", name: "Hario V60 (size unknown)", owned: [b("Hario", "V60")], expect: { roles: ["filters"], noRoles: ["tamper"], roleCheck: { role: "filters", text: /size|V60/i } } },
  { id: "v60-02-c40", name: "V60 02 + Comandante C40", owned: [b("Hario", "V60 02"), g("Comandante", "C40")], expect: { roleCheck: { role: "filters", text: /02/ } } },
  { id: "v60-01-ekg", name: "V60 01 + Fellow Stagg EKG", owned: [b("Hario", "V60 01"), k("Fellow", "Stagg EKG")], expect: { noSets: ["kettle"], roleCheck: { role: "filters", text: /01/ } } },
  { id: "chemex-3", name: "Chemex 3-Cup", owned: [b("Chemex", "3-Cup")], expect: { roleCheck: { role: "filters", text: /3-cup/ } } },
  { id: "kalita-155", name: "Kalita Wave 155 (no 155 papers in our range)", owned: [b("Kalita", "Wave 155")] },
  { id: "aeropress", name: "AeroPress + Timemore C3", owned: [b("AeroPress", "Original"), g("Timemore", "C3")] },
  { id: "moccamaster", name: "Moccamaster KBGV Select", owned: [b("Moccamaster", "KBGV Select")] },
  { id: "french-press-encore", name: "French press + Baratza Encore", owned: [b("Bodum", "French Press"), g("Baratza", "Encore")], expect: { noSets: ["grinder"] } },
  { id: "grind-brew", name: "Breville Grind Control (grind-and-brew)", owned: [b("Breville", "Grind Control")] },

  /* ---------- Both ---------- */
  { id: "marax-v60-niche", name: "Mara X + V60 02 + Niche Zero", owned: [m("Lelit", "Mara X"), b("Hario", "V60 02"), g("Niche", "Zero")] },
  { id: "bambino-chemex-c3", name: "Bambino Plus + Chemex + Timemore C3", owned: [m("Breville", "Bambino Plus"), b("Chemex", "Classic"), g("Timemore", "C3")] },

  /* ---------- Owned grinder decides what else fits ---------- */
  { id: "ode-espresso", name: "Fellow Ode Gen 2 (filter only), wants espresso", owned: [g("Fellow", "Ode Gen 2")], focus: "espresso", expect: { sets: ["espresso-machine"] } },
  { id: "encore-espresso", name: "Baratza Encore (pressurized only), wants espresso", owned: [g("Baratza", "Encore")], focus: "espresso", expect: { sets: ["espresso-machine"] } },
  { id: "encore-filter", name: "Baratza Encore, wants a filter brewer", owned: [g("Baratza", "Encore")], focus: "filter", expect: { sets: ["brewer", "kettle"] } },
  { id: "bambino-v60", name: "Bambino Plus + V60 02, needs one grinder for both", owned: [m("Breville", "Bambino Plus"), b("Hario", "V60 02")], expect: { sets: ["grinder"] } },
  { id: "chemex-only", name: "Chemex Classic (900 ml), needs a kettle", owned: [b("Chemex", "Classic")], expect: { sets: ["kettle"] } },
  { id: "v60-03-only", name: "V60 03 (750 ml), needs a kettle", owned: [b("Hario", "V60 03")], expect: { sets: ["kettle"] } },

  /* ---------- Cart counts as planned gear ---------- */
  { id: "cart-machine", name: "Nothing owned, Bambino Plus in the cart", owned: [], cart: [m("Breville", "Bambino Plus")], focus: "espresso" },
  { id: "cart-grinder", name: "Gaggia owned, DF64 in the cart", owned: [m("Gaggia", "Classic Pro")], cart: [g("Turin", "DF64")] },
];
