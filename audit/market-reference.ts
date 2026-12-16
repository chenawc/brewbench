/**
 * Independent market reference for the catalog audit. Deliberately NOT built from Shopify or
 * Channel3: it's an editorial list of notable home coffee equipment, cross-checked against
 * independent 2026 review roundups (sources below). Update it when the market moves, then rerun
 * `node audit/run.ts`.
 *
 * reputation:
 *   3 = consensus pick: recurs across several independent reviewers / enthusiast canon
 *   2 = well regarded: recommended by at least one credible reviewer or widely respected
 *   1 = mainstream / notable: sells well or is new, but not a consensus recommendation
 * priceUsd: typical new US street price, approximate (used for tier sanity, not shown to users).
 * ref: independently known specs used to cross-check our spec database (only where well known).
 *
 * Sources consulted (Dec 2026): Tom's Guide, TechRadar, Homes & Gardens, NBC Select, BestReviews,
 * Reviewed, Coffeeness, Coffee Bros, Seattle Coffee Gear, Tasting Table, America's Test Kitchen,
 * Gear Patrol, Saveur, CNN Underscored, plus long-standing enthusiast consensus (Home-Barista,
 * CoffeeGeek, James Hoffmann reviews).
 */
import type { EquipmentType } from "../src/types/equipment.ts";

export type Focus = "espresso" | "filter" | "both";

export interface RefModel {
  type: EquipmentType;
  brand: string;
  model: string;
  priceUsd: number;
  reputation: 1 | 2 | 3;
  focus: Focus;
  ref?: {
    basketSize?: number;
    builtInGrinder?: boolean;
    superAutomatic?: boolean;
    alsoBrews?: boolean;
    burr?: "flat" | "conical";
    burrMm?: number;
    /** Can it grind properly for non-pressurized espresso? */
    espresso?: boolean;
  };
  note?: string;
}

const M = (brand: string, model: string, priceUsd: number, reputation: 1 | 2 | 3, ref?: RefModel["ref"], note?: string): RefModel => ({
  type: "espresso-machine", brand, model, priceUsd, reputation, focus: ref?.alsoBrews ? "both" : "espresso", ref, note,
});
const G = (brand: string, model: string, priceUsd: number, reputation: 1 | 2 | 3, focus: Focus, ref?: RefModel["ref"], note?: string): RefModel => ({
  type: "grinder", brand, model, priceUsd, reputation, focus, ref, note,
});
const X = (type: EquipmentType, brand: string, model: string, priceUsd: number, reputation: 1 | 2 | 3, focus: Focus, note?: string): RefModel => ({
  type, brand, model, priceUsd, reputation, focus, note,
});

export const market: RefModel[] = [
  // ---------- Espresso machines: portafilter ----------
  M("Breville", "Bambino Plus", 500, 3, { basketSize: 54, builtInGrinder: false }),
  M("Breville", "Bambino", 300, 2, { basketSize: 54, builtInGrinder: false }),
  M("Breville", "Barista Express", 700, 3, { basketSize: 54, builtInGrinder: true }),
  M("Breville", "Barista Express Impress", 900, 2, { basketSize: 54, builtInGrinder: true }),
  M("Breville", "Barista Pro", 850, 2, { basketSize: 54, builtInGrinder: true }),
  M("Breville", "Barista Touch", 1000, 2, { basketSize: 54, builtInGrinder: true }),
  M("Breville", "Oracle Jet", 2000, 2, { basketSize: 58, builtInGrinder: true }),
  M("Breville", "Dual Boiler", 1600, 2, { basketSize: 58, builtInGrinder: false }),
  M("Gaggia", "Classic Pro", 500, 3, { basketSize: 58, builtInGrinder: false }),
  M("Rancilio", "Silvia", 1000, 3, { basketSize: 58, builtInGrinder: false }),
  M("Rancilio", "Silvia Pro X", 2000, 2, { basketSize: 58, builtInGrinder: false }),
  M("Profitec", "Go", 1200, 2, { basketSize: 58, builtInGrinder: false }),
  M("Profitec", "Move", 2200, 2, { basketSize: 58, builtInGrinder: false }),
  M("Profitec", "Pro 600", 2700, 2, { basketSize: 58, builtInGrinder: false }),
  M("Lelit", "Mara X", 1800, 3, { basketSize: 58, builtInGrinder: false }),
  M("Lelit", "Elizabeth", 2000, 2, { basketSize: 58, builtInGrinder: false }),
  M("Lelit", "Bianca", 3000, 3, { basketSize: 58, builtInGrinder: false }),
  M("La Marzocco", "Linea Micra", 4000, 3, { basketSize: 58, builtInGrinder: false }),
  M("La Marzocco", "Linea Mini", 6000, 3, { basketSize: 58, builtInGrinder: false }),
  M("La Marzocco", "GS3", 9000, 2, { basketSize: 58, builtInGrinder: false }),
  M("Rocket", "Appartamento", 1900, 2, { basketSize: 58, builtInGrinder: false }),
  M("Rocket", "R58 Cinquantotto", 3200, 2, { basketSize: 58, builtInGrinder: false }),
  M("ECM", "Synchronika", 3500, 2, { basketSize: 58, builtInGrinder: false }),
  M("Decent", "DE1", 3500, 2, { basketSize: 58, builtInGrinder: false }),
  M("Diletta", "Bello+", 1500, 2, { basketSize: 58, builtInGrinder: false }, "TechRadar/Technobezz high-end pick 2026"),
  M("Ascaso", "Steel Duo PID", 1500, 2, { basketSize: 58, builtInGrinder: false }),
  M("Meraki", "Espresso Machine", 1600, 1, { builtInGrinder: true }, "New 2025–26; reviewed well by TechRadar"),
  M("Flair", "58", 600, 2, { basketSize: 58, builtInGrinder: false }, "Manual lever"),
  M("Cafelat", "Robot", 400, 2, { builtInGrinder: false }, "Manual lever"),
  M("De'Longhi", "La Specialista Arte", 600, 2, { basketSize: 51, builtInGrinder: true }),
  M("De'Longhi", "La Specialista Opera", 900, 2, { builtInGrinder: true }, "Technobezz beginner pick 2026"),
  M("De'Longhi", "Dedica Duo", 250, 2, { basketSize: 51, builtInGrinder: false }, "Tom's Guide budget pick 2026"),
  M("Casabrews", "Ultra", 300, 1, { builtInGrinder: false }, "Homes & Gardens budget pick 2026"),
  M("Ninja", "Luxe Café", 500, 3, { builtInGrinder: true, alsoBrews: true }, "BestReviews top pick 2026"),

  // ---------- Espresso machines: bean-to-cup ----------
  M("Philips", "3200 LatteGo", 700, 2, { superAutomatic: true, builtInGrinder: true }),
  M("Philips", "5500 LatteGo", 1000, 2, { superAutomatic: true, builtInGrinder: true }),
  M("Philips", "Café Aromis", 900, 1, { superAutomatic: true, builtInGrinder: true }, "TechRadar 5/5 in 2026"),
  M("De'Longhi", "Magnifica Evo", 800, 2, { superAutomatic: true, builtInGrinder: true }),
  M("De'Longhi", "Dinamica Plus", 1300, 2, { superAutomatic: true, builtInGrinder: true }),
  M("De'Longhi", "Eletta Explore", 1600, 2, { superAutomatic: true, builtInGrinder: true }),
  M("Jura", "E8", 2000, 2, { superAutomatic: true, builtInGrinder: true }),
  M("Jura", "ENA 8", 1500, 1, { superAutomatic: true, builtInGrinder: true }),
  M("Miele", "CM6", 1800, 1, { superAutomatic: true, builtInGrinder: true }),

  // ---------- Grinders ----------
  G("Baratza", "Encore", 150, 3, "filter", { burr: "conical", burrMm: 40, espresso: false }),
  G("Baratza", "Encore ESP", 200, 3, "both", { burr: "conical", burrMm: 40, espresso: true }),
  G("Baratza", "Encore ESP Pro", 300, 2, "both", { burr: "conical", burrMm: 40, espresso: true }),
  G("Baratza", "Virtuoso+", 250, 3, "filter", { burr: "conical", burrMm: 40, espresso: false }),
  G("Baratza", "Sette 270", 400, 2, "espresso", { burr: "conical", burrMm: 40, espresso: true }),
  G("Breville", "Smart Grinder Pro", 200, 2, "both", { burr: "conical", espresso: true }),
  G("OXO", "Conical Burr Grinder", 100, 2, "filter", { burr: "conical", espresso: false }),
  G("Fellow", "Ode Gen 2", 350, 3, "filter", { burr: "flat", burrMm: 64, espresso: false }),
  G("Fellow", "Opus", 200, 2, "both", { burr: "conical", burrMm: 40, espresso: true }),
  G("Timemore", "C3", 90, 2, "filter", { burr: "conical", espresso: false }),
  G("1Zpresso", "J-Ultra", 200, 2, "espresso", { burr: "conical", burrMm: 48, espresso: true }),
  G("1Zpresso", "JX-Pro", 180, 2, "both", { burr: "conical", burrMm: 48, espresso: true }),
  G("1Zpresso", "K-Ultra", 220, 2, "filter", { burr: "conical", burrMm: 48, espresso: true }),
  G("1Zpresso", "Q Air", 80, 2, "filter", { burr: "conical", espresso: false }),
  G("Comandante", "C40", 260, 3, "filter", { burr: "conical", burrMm: 39, espresso: true }),
  G("Kingrinder", "K6", 100, 2, "both", { burr: "conical", burrMm: 48, espresso: true }),
  G("Eureka", "Mignon Specialita", 550, 3, "espresso", { burr: "flat", burrMm: 55, espresso: true }),
  G("Eureka", "Mignon Silenzio", 400, 2, "espresso", { burr: "flat", burrMm: 50, espresso: true }),
  G("Niche", "Zero", 700, 3, "both", { burr: "conical", burrMm: 63, espresso: true }),
  G("Niche", "Duo", 900, 2, "both", { burr: "flat", burrMm: 83, espresso: true }),
  G("Turin", "DF54", 250, 2, "both", { burr: "flat", burrMm: 54, espresso: true }),
  G("Turin", "DF64", 400, 2, "both", { burr: "flat", burrMm: 64, espresso: true }),
  G("Turin", "DF83V", 800, 2, "both", { burr: "flat", burrMm: 83, espresso: true }),
  G("Timemore", "Sculptor 064S", 700, 2, "both", { burr: "flat", burrMm: 64, espresso: true }),
  G("Lagom", "Mini", 500, 2, "both", { burr: "conical", espresso: true }),
  G("Lagom", "P64", 1700, 3, "both", { burr: "flat", burrMm: 64, espresso: true }),
  G("Lagom", "P100", 3000, 2, "both", { burr: "flat", burrMm: 98, espresso: true }),
  G("Mahlkönig", "X54", 1000, 2, "both", { burr: "flat", burrMm: 54, espresso: true }),
  G("Mahlkönig", "X64 SD", 600, 2, "both", { burr: "flat", burrMm: 64, espresso: true }),
  G("Mahlkönig", "EK43", 3500, 3, "filter", { burr: "flat", burrMm: 98, espresso: true }, "Commercial; enthusiast filter benchmark"),
  G("Mazzer", "Philos", 1600, 3, "both", { burr: "flat", burrMm: 64, espresso: true }),
  G("Weber Workshops", "EG-1", 3500, 2, "both", { burr: "flat", burrMm: 80, espresso: true }),
  G("Zerno", "Z1", 2000, 2, "both", { burr: "flat", espresso: true }),
  G("Varia", "VS3", 300, 1, "both", { burr: "conical", espresso: true }),

  // ---------- Scales ----------
  X("scale", "Acaia", "Pearl", 150, 3, "filter"),
  X("scale", "Acaia", "Pearl S", 220, 2, "both"),
  X("scale", "Acaia", "Lunar", 250, 3, "espresso"),
  X("scale", "Timemore", "Black Mirror Basic", 50, 3, "both"),
  X("scale", "Timemore", "Black Mirror Nano", 100, 2, "espresso"),
  X("scale", "Hario", "Drip Scale", 60, 2, "filter"),
  X("scale", "Felicita", "Arc", 170, 2, "espresso"),
  X("scale", "Fellow", "Tally Pro", 200, 2, "both"),
  X("scale", "Bookoo", "Themis", 100, 2, "both"),
  X("scale", "Renpho", "Espresso Scale", 30, 2, "both", "Most-mentioned budget pick 2026"),
  X("scale", "Varia", "AKU Mini", 90, 1, "espresso"),

  // ---------- Brewers ----------
  X("brewer", "Hario", "V60", 25, 3, "filter"),
  X("brewer", "Kalita", "Wave", 35, 3, "filter"),
  X("brewer", "Chemex", "Classic", 50, 3, "filter"),
  X("brewer", "AeroPress", "Original", 40, 3, "filter"),
  X("brewer", "AeroPress", "Go", 40, 2, "filter"),
  X("brewer", "Origami", "Dripper", 35, 2, "filter"),
  X("brewer", "Hario", "Switch", 45, 2, "filter"),
  X("brewer", "Clever", "Dripper", 25, 2, "filter"),
  X("brewer", "Fellow", "Stagg X", 40, 2, "filter"),
  X("brewer", "Espro", "P7", 100, 2, "filter"),
  X("brewer", "Bodum", "Chambord", 40, 2, "filter"),
  X("brewer", "Bialetti", "Moka Express", 35, 2, "filter"),
  X("brewer", "Moccamaster", "KBGV Select", 360, 3, "filter"),
  X("brewer", "Moccamaster", "KBT", 330, 2, "filter", "America's Test Kitchen favourite"),
  X("brewer", "OXO", "Brew 8 Cup", 200, 3, "filter", "SCA certified; Tom's Guide budget pick"),
  X("brewer", "OXO", "Brew 9 Cup", 250, 2, "filter"),
  X("brewer", "Fellow", "Aiden", 365, 2, "filter"),
  X("brewer", "Ratio", "Six", 350, 2, "filter", "SCA certified"),
  X("brewer", "Ratio", "Eight", 600, 2, "filter"),
  X("brewer", "Breville", "Precision Brewer", 300, 2, "filter"),
  X("brewer", "Bonavita", "8-Cup", 150, 2, "filter"),
  X("brewer", "GE Café", "Specialty Drip", 200, 1, "filter", "SCA certified"),
  X("brewer", "Brazen", "Plus 4.0", 220, 1, "filter", "Released June 2026"),
  X("brewer", "Breville", "Grind Control", 300, 1, "filter"),
  X("brewer", "Cuisinart", "Burr Grind & Brew", 200, 1, "filter"),

  // ---------- Kettles ----------
  X("kettle", "Fellow", "Stagg EKG Pro", 200, 3, "filter"),
  X("kettle", "Fellow", "Stagg EKG", 165, 2, "filter", "Largely replaced by the Pro"),
  X("kettle", "Fellow", "Corvo EKG", 150, 1, "filter"),
  X("kettle", "Hario", "Buono", 60, 2, "filter", "Main stovetop pick"),
  X("kettle", "Brewista", "Artisan", 130, 2, "filter"),
  X("kettle", "Bonavita", "Variable Temperature Kettle", 80, 2, "filter", "Gear Patrol budget pick"),
  X("kettle", "Cosori", "Gooseneck Kettle", 70, 2, "filter", "Common value pick 2026"),
  X("kettle", "OXO", "Adjustable Temperature Kettle", 100, 2, "filter"),
  X("kettle", "Bodum", "Bistro Gooseneck", 40, 1, "filter"),
  X("kettle", "Timemore", "Fish Smart", 110, 1, "filter"),
  X("kettle", "Balmuda", "The Pot", 150, 1, "filter"),

  // ---------- Accessories (main ones only; this category is long-tail) ----------
  X("accessory", "Normcore", "Tamper", 50, 2, "espresso"),
  X("accessory", "Normcore", "WDT Tool", 25, 2, "espresso"),
  X("accessory", "Normcore", "Puck Screen", 20, 2, "espresso"),
  X("accessory", "Normcore", "Dosing Funnel", 30, 2, "espresso"),
  X("accessory", "Normcore", "Bottomless Portafilter", 70, 2, "espresso"),
  X("accessory", "VST", "Precision Basket", 30, 3, "espresso"),
  X("accessory", "IMS", "Precision Basket", 30, 2, "espresso"),
  X("accessory", "Rhino", "Milk Pitcher", 20, 2, "espresso"),
  X("accessory", "Fellow", "Atmos", 35, 2, "both"),
  X("accessory", "Airscape", "Coffee Canister", 35, 2, "both"),
  X("accessory", "Hario", "V60 Paper Filters", 10, 3, "filter"),
  X("accessory", "Kalita", "Wave 185 Filters", 13, 2, "filter"),
  X("accessory", "Chemex", "Bonded Filters", 11, 2, "filter"),
  X("accessory", "Weber Workshops", "Blind Shaker", 60, 1, "espresso"),
  // Knock boxes and barista towels (Dec 2026).
  X("accessory", "Dreamfarm", "Grindenstein", 17, 2, "espresso"),
  X("accessory", "Joe Frex", "Knock Box", 30, 2, "espresso"),
  X("accessory", "MHW-3Bomber", "Knock Box", 28, 2, "espresso"),
  X("accessory", "Normcore", "Knock Box", 70, 2, "espresso"),
  X("accessory", "Normcore", "Barista Towel", 19, 2, "espresso"),
  X("accessory", "Rhino", "Barista Cloth", 20, 2, "espresso"),
  X("accessory", "MHW-3Bomber", "Barista Towel", 14, 2, "espresso"),
  // Added with the wider accessory picks (Dec 2026); reputation from community recommendations and store ratings.
  X("accessory", "Espro", "Calibrated Tamper", 45, 2, "espresso"),
  X("accessory", "Apexstone", "Tamper", 30, 2, "espresso"),
  X("accessory", "MHW-3Bomber", "Tamper", 55, 2, "espresso"),
  X("accessory", "Force", "Tamper", 199, 3, "espresso"),
  X("accessory", "MHW-3Bomber", "WDT Tool", 26, 2, "espresso"),
  X("accessory", "IKAPE", "WDT Tool", 30, 2, "espresso"),
  X("accessory", "Timemore", "WDT Tool", 69, 2, "espresso"),
  X("accessory", "IKAPE", "Puck Screen", 16, 2, "espresso"),
  X("accessory", "MHW-3Bomber", "Puck Screen", 16, 2, "espresso"),
  X("accessory", "IMS", "Puck Screen", 28, 2, "espresso"),
  X("accessory", "MHW-3Bomber", "Dosing Funnel", 19, 2, "espresso"),
  X("accessory", "IKAPE", "Dosing Funnel", 15, 2, "espresso"),
  X("accessory", "Rhino", "Pro Milk Pitcher", 20, 2, "espresso"),
  X("accessory", "Normcore", "Milk Pitcher", 33, 2, "espresso"),
  X("accessory", "Fellow", "Eddy Steaming Pitcher", 40, 2, "espresso"),
  X("accessory", "Motta", "Milk Pitcher", 28, 2, "espresso"),
  X("accessory", "WPM", "Milk Pitcher", 44, 3, "espresso"),
  X("accessory", "Pesado", "Precision Basket", 25, 2, "espresso"),
  X("accessory", "E&B Lab", "Basket", 30, 2, "espresso"),
  X("accessory", "IKAPE", "Precision Basket", 31, 2, "espresso"),
  X("accessory", "IKAPE", "Bottomless Portafilter", 45, 2, "espresso"),
  X("accessory", "ECM", "Bottomless Portafilter", 60, 2, "espresso"),
  X("accessory", "Rocket", "Bottomless Portafilter", 60, 2, "espresso"),
  X("accessory", "Profitec", "Bottomless Portafilter", 80, 2, "espresso"),
  X("accessory", "Breville", "Bottomless Portafilter", 100, 2, "espresso"),
  X("accessory", "Rancilio", "Bottomless Portafilter", 75, 2, "espresso"),
  X("accessory", "La Marzocco", "Bottomless Portafilter", 165, 2, "espresso"),
  X("accessory", "MiiR", "Coffee Canister", 39, 2, "both"),
  X("accessory", "CAFEC", "Abaca V60 Filters", 11, 3, "filter"),
  X("accessory", "Hario", "V60 Tabbed Filters", 5, 2, "filter"),
  X("accessory", "CAFEC", "T-90 Filters", 11, 2, "filter"),
  X("accessory", "Chemex", "Natural Filters", 11, 2, "filter"),
  X("accessory", "AeroPress", "Paper Filters", 10, 3, "filter"),
];

/** Brands an enthusiast would expect to see somewhere in a premium coffee shop. */
export const expectedBrands = [
  "La Marzocco", "Lelit", "Rocket", "ECM", "Profitec", "Rancilio", "Gaggia", "Breville", "De'Longhi", "Jura", "Decent",
  "Mahlkönig", "Eureka", "Niche", "Baratza", "Fellow", "Comandante", "1Zpresso", "Mazzer", "Lagom", "Weber Workshops", "Timemore",
  "Acaia", "Hario", "Moccamaster", "Kalita", "Chemex", "AeroPress",
];
