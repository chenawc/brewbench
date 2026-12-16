import type {
  AccessorySpec,
  AnySpec,
  BrewerSpec,
  GrinderSpec,
  KettleSpec,
  MachineSpec,
  ScaleSpec,
} from "./types.ts";

/**
 * Spec database: well-known models people own, plus every curated pick.
 * Values are approximate, compiled from manufacturer specs and common knowledge. Verify before
 * relying on a specific number, and correct freely. `aliases` are matched against what the user
 * typed (case, spaces and punctuation ignored), so "lelit marax" finds the Mara X.
 */
export interface SpecEntry<S extends AnySpec = AnySpec> {
  id: string;
  brand: string;
  model: string;
  aliases: string[];
  spec: S;
}

const m = (s: Omit<MachineSpec, "kind" | "format" | "alsoBrews"> & Partial<Pick<MachineSpec, "format" | "alsoBrews">>): MachineSpec => ({
  kind: "espresso-machine",
  format: "portafilter",
  alsoBrews: false,
  ...s,
});
/** Bean-to-cup machines: grinder inside, no portafilter, auto milk. Basket fields don't apply. */
const superAuto = (milk: "auto" | "manual" = "auto", cls: MachineSpec["class"] = "entry"): MachineSpec =>
  m({ format: "super-automatic", basketType: "pressurized", basketSize: 58, portafilter: "other", builtInGrinder: true, steamWand: milk, class: cls, flowControl: false, dripTray: "standard", includedTamper: "none" });
const g = (s: Omit<GrinderSpec, "kind">): GrinderSpec => ({ kind: "grinder", ...s });
const sc = (s: Omit<ScaleSpec, "kind">): ScaleSpec => ({ kind: "scale", ...s });
const b = (s: Omit<BrewerSpec, "kind" | "builtInGrinder"> & Partial<Pick<BrewerSpec, "builtInGrinder">>): BrewerSpec => ({
  kind: "brewer",
  builtInGrinder: false,
  ...s,
});
/** Grind-and-brew drip machines. */
const grindBrew = (grinderType: "burr" | "blade" = "burr", maxBrewMl = 1500): BrewerSpec =>
  b({ method: "batch", needsGooseneck: false, maxBrewMl, filter: "basket", builtInGrinder: true, grinderType });
const k = (s: Omit<KettleSpec, "kind">): KettleSpec => ({ kind: "kettle", ...s });
const a = (s: Omit<AccessorySpec, "kind">): AccessorySpec => ({ kind: "accessory", ...s });

export const machines: SpecEntry<MachineSpec>[] = [
  // Breville / Sage: 54 mm, ship with both pressurized and single-wall baskets.
  { id: "breville-bambino-plus", brand: "Breville", model: "Bambino Plus", aliases: ["bambinoplus", "sagebambinoplus"], spec: m({ basketType: "both", basketSize: 54, portafilter: "breville-54", builtInGrinder: false, steamWand: "auto", class: "entry", flowControl: false, dripTray: "compact", cupRoomMm: 80, includedTamper: "metal", includes: { pitcher: "good" } }) },
  { id: "breville-bambino", brand: "Breville", model: "Bambino", aliases: ["bambino"], spec: m({ basketType: "both", basketSize: 54, portafilter: "breville-54", builtInGrinder: false, steamWand: "manual", class: "entry", flowControl: false, dripTray: "compact", cupRoomMm: 80, includedTamper: "plastic", includes: { pitcher: "good" } }) },
  { id: "breville-barista-express", brand: "Breville", model: "Barista Express", aliases: ["baristaexpress", "bes870", "baristaexpressimpress", "bes876"], spec: m({ basketType: "both", basketSize: 54, portafilter: "breville-54", builtInGrinder: true, steamWand: "manual", class: "entry", flowControl: false, dripTray: "standard", includedTamper: "metal", includes: { pitcher: "good", funnel: "good" } }) },
  { id: "breville-barista-pro", brand: "Breville", model: "Barista Pro", aliases: ["baristapro", "baristamax", "bes878"], spec: m({ basketType: "both", basketSize: 54, portafilter: "breville-54", builtInGrinder: true, steamWand: "manual", class: "entry", flowControl: false, dripTray: "standard", includedTamper: "metal", includes: { pitcher: "good" } }) },
  { id: "breville-barista-touch", brand: "Breville", model: "Barista Touch", aliases: ["baristatouch", "touchimpress", "bes880", "bes881"], spec: m({ basketType: "both", basketSize: 54, portafilter: "breville-54", builtInGrinder: true, steamWand: "auto", class: "entry", flowControl: false, dripTray: "standard", includedTamper: "metal", includes: { pitcher: "good", funnel: "good" } }) },
  { id: "breville-dual-boiler", brand: "Breville", model: "Dual Boiler", aliases: ["dualboiler", "bes920", "bes900"], spec: m({ basketType: "both", basketSize: 58, portafilter: "breville-58", builtInGrinder: false, steamWand: "manual", class: "prosumer", flowControl: false, dripTray: "standard", includedTamper: "metal", includes: { pitcher: "good" } }) },
  { id: "breville-oracle", brand: "Breville", model: "Oracle", aliases: ["oracle", "oracletouch", "oraclejet"], spec: m({ basketType: "non-pressurized", basketSize: 58, portafilter: "breville-58", builtInGrinder: true, steamWand: "auto", class: "prosumer", flowControl: false, dripTray: "standard", includedTamper: "built-in", includes: { pitcher: "good" } }) },
  // Gaggia Classic Pro ships with pressurized and standard baskets.
  { id: "gaggia-classic-pro", brand: "Gaggia", model: "Classic Pro", aliases: ["classicpro", "gaggiaclassic", "classicevo", "e24"], spec: m({ basketType: "both", basketSize: 58, portafilter: "gaggia", builtInGrinder: false, steamWand: "manual", class: "entry", flowControl: false, dripTray: "compact", cupRoomMm: 80, includedTamper: "plastic" }) },
  { id: "rancilio-silvia", brand: "Rancilio", model: "Silvia", aliases: ["silvia", "ranciliosilvia"], spec: m({ basketType: "non-pressurized", basketSize: 58, portafilter: "rancilio", builtInGrinder: false, steamWand: "manual", class: "prosumer", flowControl: false, dripTray: "standard", cupRoomMm: 85, includedTamper: "metal" }) },
  { id: "rancilio-silvia-pro-x", brand: "Rancilio", model: "Silvia Pro X", aliases: ["ranciliosilviaprox", "silviaprox", "silviapro"], spec: m({ basketType: "non-pressurized", basketSize: 58, portafilter: "rancilio", builtInGrinder: false, steamWand: "manual", class: "prosumer", flowControl: false, dripTray: "standard", includedTamper: "metal" }) },
  { id: "profitec-go", brand: "Profitec", model: "Go", aliases: ["profitecgo"], spec: m({ basketType: "non-pressurized", basketSize: 58, portafilter: "profitec-go", builtInGrinder: false, steamWand: "manual", class: "prosumer", flowControl: false, dripTray: "standard", includedTamper: "metal" }) },
  { id: "profitec-pro-600", brand: "Profitec", model: "Pro 600", aliases: ["pro600", "pro700", "pro500"], spec: m({ basketType: "non-pressurized", basketSize: 58, portafilter: "e61", builtInGrinder: false, steamWand: "manual", class: "prosumer", flowControl: false, dripTray: "standard", includedTamper: "metal" }) },
  // Profitec Move: dual boiler (2023). Group-head family unverified, so bottomless portafilters aren't matched to it.
  { id: "profitec-move", brand: "Profitec", model: "Move", aliases: ["profitecmove"], spec: m({ basketType: "non-pressurized", basketSize: 58, portafilter: "profitec-go", builtInGrinder: false, steamWand: "manual", class: "prosumer", flowControl: false, dripTray: "standard", includedTamper: "metal" }) },
  // Lelit Mara X ships with a basic two-piece tamper.
  { id: "lelit-mara-x", brand: "Lelit", model: "Mara X", aliases: ["marax", "mara", "pl62x"], spec: m({ basketType: "non-pressurized", basketSize: 58, portafilter: "e61", builtInGrinder: false, steamWand: "manual", class: "prosumer", flowControl: false, dripTray: "compact", includedTamper: "metal", includes: { basket: "good" } }) },
  { id: "lelit-bianca", brand: "Lelit", model: "Bianca", aliases: ["bianca", "pl162t"], spec: m({ basketType: "non-pressurized", basketSize: 58, portafilter: "e61", builtInGrinder: false, steamWand: "manual", class: "prosumer", flowControl: true, dripTray: "standard", includedTamper: "metal", includes: { portafilter: "good" } }) },
  { id: "lelit-elizabeth", brand: "Lelit", model: "Elizabeth", aliases: ["elizabeth", "pl92t"], spec: m({ basketType: "non-pressurized", basketSize: 58, portafilter: "other", builtInGrinder: false, steamWand: "manual", class: "prosumer", flowControl: false, dripTray: "standard", includedTamper: "plastic" }) },
  { id: "la-marzocco-linea-micra", brand: "La Marzocco", model: "Linea Micra", aliases: ["lineamicra", "micra"], spec: m({ basketType: "non-pressurized", basketSize: 58, portafilter: "lamarzocco", builtInGrinder: false, steamWand: "manual", class: "commercial", flowControl: false, dripTray: "standard", includedTamper: "metal", includes: { pitcher: "good", portafilter: "good" } }) },
  { id: "la-marzocco-linea-mini", brand: "La Marzocco", model: "Linea Mini", aliases: ["lineamini"], spec: m({ basketType: "non-pressurized", basketSize: 58, portafilter: "lamarzocco", builtInGrinder: false, steamWand: "manual", class: "commercial", flowControl: false, dripTray: "standard", includedTamper: "metal", includes: { pitcher: "good", portafilter: "good" } }) },
  { id: "la-marzocco-gs3", brand: "La Marzocco", model: "GS3", aliases: ["gs3"], spec: m({ basketType: "non-pressurized", basketSize: 58, portafilter: "lamarzocco", builtInGrinder: false, steamWand: "manual", class: "commercial", flowControl: false, dripTray: "standard", includedTamper: "metal" }) },
  { id: "rocket-appartamento", brand: "Rocket", model: "Appartamento", aliases: ["appartamento"], spec: m({ basketType: "non-pressurized", basketSize: 58, portafilter: "e61", builtInGrinder: false, steamWand: "manual", class: "prosumer", flowControl: false, dripTray: "compact", includedTamper: "metal" }) },
  { id: "rocket-r58", brand: "Rocket", model: "R58 Cinquantotto", aliases: ["r58", "cinquantotto"], spec: m({ basketType: "non-pressurized", basketSize: 58, portafilter: "e61", builtInGrinder: false, steamWand: "manual", class: "prosumer", flowControl: false, dripTray: "standard", includedTamper: "metal" }) },
  { id: "diletta-bello-plus", brand: "Diletta", model: "Bello+", aliases: ["belloplus", "dilettabello"], spec: m({ basketType: "non-pressurized", basketSize: 58, portafilter: "e61", builtInGrinder: false, steamWand: "manual", class: "prosumer", flowControl: false, dripTray: "standard", includedTamper: "metal", includes: { portafilter: "good" } }) },
  // Manual lever machines: no boiler or steam wand; you control pressure (and so flow) by hand.
  { id: "flair-58", brand: "Flair", model: "58", aliases: ["flair58"], spec: m({ basketType: "non-pressurized", basketSize: 58, portafilter: "other", builtInGrinder: false, steamWand: "none", class: "prosumer", flowControl: true, dripTray: "standard", includedTamper: "metal", includes: { "puck-screen": "good" } }) },
  { id: "cafelat-robot", brand: "Cafelat", model: "Robot", aliases: ["cafelatrobot", "robot"], spec: m({ basketType: "non-pressurized", basketSize: 58, portafilter: "other", builtInGrinder: false, steamWand: "none", class: "prosumer", flowControl: true, dripTray: "standard", includedTamper: "metal", includes: { "puck-screen": "good" } }) },
  { id: "ecm-synchronika", brand: "ECM", model: "Synchronika", aliases: ["synchronika"], spec: m({ basketType: "non-pressurized", basketSize: 58, portafilter: "e61", builtInGrinder: false, steamWand: "manual", class: "prosumer", flowControl: false, dripTray: "standard", includedTamper: "metal" }) },
  { id: "decent-de1", brand: "Decent", model: "DE1", aliases: ["de1", "decentespresso"], spec: m({ basketType: "non-pressurized", basketSize: 58, portafilter: "other", builtInGrinder: false, steamWand: "manual", class: "commercial", flowControl: true, dripTray: "standard", includedTamper: "metal", includes: { portafilter: "good" } }) },

  // ---- Combination machines: portafilter + built-in grinder ----
  // De'Longhi La Specialista range: 51 mm, built-in conical grinder, assisted tamping.
  { id: "delonghi-la-specialista", brand: "De'Longhi", model: "La Specialista Arte", aliases: ["laspecialista", "specialistaarte", "arteevo", "specialistamaestro", "specialistaprestigio", "specialistaopera", "specialistatouch", "ec9155", "ec9255"], spec: m({ basketType: "non-pressurized", basketSize: 51, portafilter: "delonghi-specialista", builtInGrinder: true, steamWand: "manual", class: "entry", flowControl: false, dripTray: "standard", includedTamper: "metal", includes: { pitcher: "good" } }) },
  { id: "kitchenaid-kes6551", brand: "KitchenAid", model: "Semi-Automatic Espresso Machine with Burr Grinder", aliases: ["kes6551", "espressomachinewithburrgrinder", "espressowithgrinder"], spec: m({ basketType: "both", basketSize: 58, portafilter: "other", builtInGrinder: true, steamWand: "manual", class: "entry", flowControl: false, dripTray: "standard", includedTamper: "yes", includes: { pitcher: "good" } }) },
  { id: "smeg-egf03", brand: "Smeg", model: "EGF03", aliases: ["egf03", "espressowithgrinder"], spec: m({ basketType: "both", basketSize: 58, portafilter: "other", builtInGrinder: true, steamWand: "manual", class: "entry", flowControl: false, dripTray: "standard", includedTamper: "metal", includes: { pitcher: "good" } }) },
  { id: "calphalon-temp-iq-grinder", brand: "Calphalon", model: "Temp iQ with Grinder", aliases: ["tempiqwithgrinder", "tempiqgrinder"], spec: m({ basketType: "both", basketSize: 58, portafilter: "other", builtInGrinder: true, steamWand: "manual", class: "entry", flowControl: false, dripTray: "standard", includedTamper: "plastic", includes: { pitcher: "good" } }) },
  // Budget all-in-ones (Gevi, AMZCHEF, Casabrews with grinder): usually pressurized 51 mm baskets.
  { id: "budget-espresso-grinder", brand: "Gevi", model: "Espresso Machine with Grinder", aliases: ["geviespresso", "amzchef", "casabrewsgrinder", "espressomachinewithgrinder"], spec: m({ basketType: "pressurized", basketSize: 51, portafilter: "other", builtInGrinder: true, steamWand: "manual", class: "entry", flowControl: false, dripTray: "standard", includedTamper: "yes", includes: { pitcher: "good" } }) },
  // Three-in-one: espresso + grinder + drip coffee.
  { id: "ninja-luxe-cafe", brand: "Ninja", model: "Luxe Café", aliases: ["luxecafe", "luxecafepremier", "es601", "es701"], spec: m({ basketType: "both", basketSize: 53, portafilter: "other", builtInGrinder: true, alsoBrews: true, steamWand: "auto", class: "entry", flowControl: false, dripTray: "standard", includedTamper: "yes", includes: { pitcher: "good", funnel: "good" } }) },

  // ---- Super-automatic (bean-to-cup): grinder inside, no portafilter ----
  { id: "philips-lattego", brand: "Philips", model: "LatteGo", aliases: ["lattego", "philips2200", "philips3200", "philips4300", "philips5400", "ep2230", "ep3241", "ep5447"], spec: superAuto() },
  { id: "saeco-xelsis", brand: "Saeco", model: "Xelsis", aliases: ["xelsis", "picobaristo", "gransaeco"], spec: superAuto("auto", "prosumer") },
  { id: "delonghi-magnifica", brand: "De'Longhi", model: "Magnifica", aliases: ["magnifica", "magnificaevo", "magnificastart", "magnificaplus", "ecam22"], spec: superAuto("manual") },
  { id: "delonghi-dinamica", brand: "De'Longhi", model: "Dinamica", aliases: ["dinamica", "dinamicaplus", "elettaexplore", "eletta", "rivelia", "primadonna", "ecam35", "ecam45"], spec: superAuto("auto", "prosumer") },
  { id: "jura", brand: "Jura", model: "E8", aliases: ["jurae4", "jurae6", "jurae8", "e8", "ena8", "ena4", "s8", "j8", "z10", "giga", "jura"], spec: superAuto("auto", "prosumer") },
  { id: "gaggia-super-auto", brand: "Gaggia", model: "Magenta", aliases: ["magenta", "cadorna", "anima", "accademia", "velasca", "naviglio", "brera"], spec: superAuto("manual") },
  { id: "miele-cm", brand: "Miele", model: "CM6", aliases: ["cm5", "cm6", "cm7", "cm6350", "cm5310"], spec: superAuto("auto", "prosumer") },
  { id: "siemens-eq", brand: "Siemens", model: "EQ.6", aliases: ["eq6", "eq9", "eq3", "eq700", "eq900"], spec: superAuto("auto", "prosumer") },
  { id: "bosch-verocafe", brand: "Bosch", model: "VeroCafe", aliases: ["verocafe", "verocup", "bosch300", "bosch500", "bosch800"], spec: superAuto() },
  { id: "melitta-barista", brand: "Melitta", model: "Barista", aliases: ["baristats", "baristat", "caffeo", "purista", "latticia", "melittabarista"], spec: superAuto() },
  { id: "kitchenaid-kf", brand: "KitchenAid", model: "KF8", aliases: ["kf6", "kf7", "kf8", "fullyautomatic"], spec: superAuto("auto", "prosumer") },
  { id: "terra-kaffe", brand: "Terra Kaffe", model: "TK-02", aliases: ["tk02", "tk01", "terrakaffe"], spec: superAuto() },
  { id: "smeg-bcc", brand: "Smeg", model: "Bean to Cup", aliases: ["beantocup", "bcc01", "bcc02", "bcc12", "bcc13"], spec: superAuto("manual") },

  { id: "delonghi-dedica", brand: "De'Longhi", model: "Dedica", aliases: ["dedica", "ec685", "ec680"], spec: m({ basketType: "pressurized", basketSize: 51, portafilter: "delonghi-51", builtInGrinder: false, steamWand: "manual", class: "entry", flowControl: false, dripTray: "compact", cupRoomMm: 75, includedTamper: "plastic" }) },
];

export const grinders: SpecEntry<GrinderSpec>[] = [
  { id: "baratza-encore-esp", brand: "Baratza", model: "Encore ESP", aliases: ["encoreesp"], spec: g({ burr: "conical", burrMm: 40, adjustment: "stepped-fine", espresso: "entry", filter: "ok", switchFriendly: true, singleDose: false, retention: "medium", power: "home", heightCm: 35 }) },
  { id: "baratza-encore-esp-pro", brand: "Baratza", model: "Encore ESP Pro", aliases: ["encoreesppro"], spec: g({ burr: "conical", burrMm: 40, adjustment: "stepped-fine", espresso: "precise", filter: "ok", switchFriendly: true, singleDose: false, retention: "medium", power: "home", heightCm: 35 }) },
  { id: "oxo-conical-burr", brand: "OXO", model: "Conical Burr Grinder", aliases: ["oxoconicalburr", "oxobrewconicalburr"], spec: g({ burr: "conical", burrMm: 40, adjustment: "stepped", espresso: "none", filter: "ok", switchFriendly: false, singleDose: false, retention: "medium", power: "home", heightCm: 34 }) },
  { id: "baratza-encore", brand: "Baratza", model: "Encore", aliases: ["encore"], spec: g({ burr: "conical", burrMm: 40, adjustment: "stepped", espresso: "pressurized", filter: "ok", switchFriendly: true, singleDose: false, retention: "medium", power: "home", heightCm: 35 }) },
  { id: "baratza-virtuoso-plus", brand: "Baratza", model: "Virtuoso+", aliases: ["virtuoso"], spec: g({ burr: "conical", burrMm: 40, adjustment: "stepped", espresso: "pressurized", filter: "excellent", switchFriendly: true, singleDose: false, retention: "medium", power: "home", heightCm: 36 }) },
  { id: "baratza-sette-270", brand: "Baratza", model: "Sette 270", aliases: ["sette270", "sette"], spec: g({ burr: "conical", burrMm: 40, adjustment: "stepped-fine", espresso: "precise", filter: "ok", switchFriendly: true, singleDose: false, retention: "low", power: "home", heightCm: 38 }) },
  { id: "breville-smart-grinder-pro", brand: "Breville", model: "Smart Grinder Pro", aliases: ["smartgrinderpro", "smartgrinder", "bcg820"], spec: g({ burr: "conical", burrMm: 40, adjustment: "stepped", espresso: "entry", filter: "ok", switchFriendly: true, singleDose: false, retention: "medium", power: "home", heightCm: 39 }) },
  { id: "timemore-c3", brand: "Timemore", model: "C3", aliases: ["chestnutc3", "c3s", "c3"], spec: g({ burr: "conical", burrMm: 38, adjustment: "stepped", espresso: "pressurized", filter: "ok", switchFriendly: true, singleDose: true, retention: "low", power: "manual", heightCm: 16 }) },
  { id: "1zpresso-j-ultra", brand: "1Zpresso", model: "J-Ultra", aliases: ["jultra"], spec: g({ burr: "conical", burrMm: 48, adjustment: "stepped-fine", espresso: "precise", filter: "ok", switchFriendly: true, singleDose: true, retention: "low", power: "manual", heightCm: 17 }) },
  { id: "1zpresso-jx-pro", brand: "1Zpresso", model: "JX-Pro", aliases: ["jxpro"], spec: g({ burr: "conical", burrMm: 48, adjustment: "stepped-fine", espresso: "precise", filter: "ok", switchFriendly: true, singleDose: true, retention: "low", power: "manual", heightCm: 19 }) },
  { id: "1zpresso-k-ultra", brand: "1Zpresso", model: "K-Ultra", aliases: ["kultra"], spec: g({ burr: "conical", burrMm: 48, adjustment: "stepped-fine", espresso: "entry", filter: "excellent", switchFriendly: true, singleDose: true, retention: "low", power: "manual", heightCm: 20 }) },
  { id: "1zpresso-q-air", brand: "1Zpresso", model: "Q Air", aliases: ["qair"], spec: g({ burr: "conical", burrMm: 38, adjustment: "stepped", espresso: "none", filter: "ok", switchFriendly: false, singleDose: true, retention: "low", power: "manual", heightCm: 16 }) },
  { id: "kingrinder-k6", brand: "Kingrinder", model: "K6", aliases: ["kingrinderk6", "k6"], spec: g({ burr: "conical", burrMm: 48, adjustment: "stepped-fine", espresso: "entry", filter: "ok", switchFriendly: true, singleDose: true, retention: "low", power: "manual", heightCm: 20 }) },
  { id: "comandante-c40", brand: "Comandante", model: "C40", aliases: ["c40"], spec: g({ burr: "conical", burrMm: 39, adjustment: "stepped", espresso: "entry", filter: "excellent", switchFriendly: true, singleDose: true, retention: "low", power: "manual", heightCm: 16 }) },
  { id: "turin-df54", brand: "Turin", model: "DF54", aliases: ["df54"], spec: g({ burr: "flat", burrMm: 54, adjustment: "stepless", espresso: "precise", filter: "ok", switchFriendly: true, singleDose: true, retention: "low", power: "home", heightCm: 30 }) },
  { id: "turin-df64", brand: "Turin", model: "DF64", aliases: ["df64", "df64gen2"], spec: g({ burr: "flat", burrMm: 64, adjustment: "stepless", espresso: "precise", filter: "ok", switchFriendly: true, singleDose: true, retention: "low", power: "home", heightCm: 33 }) },
  { id: "turin-df83v", brand: "Turin", model: "DF83V", aliases: ["df83v", "df83"], spec: g({ burr: "flat", burrMm: 83, adjustment: "stepless", espresso: "precise", filter: "excellent", switchFriendly: true, singleDose: true, retention: "low", power: "home", heightCm: 45 }) },
  { id: "timemore-sculptor-064s", brand: "Timemore", model: "Sculptor 064S", aliases: ["sculptor064", "064s"], spec: g({ burr: "flat", burrMm: 64, adjustment: "stepless", espresso: "precise", filter: "excellent", switchFriendly: true, singleDose: true, retention: "low", power: "home", heightCm: 36 }) },
  { id: "eureka-mignon-silenzio", brand: "Eureka", model: "Mignon Silenzio", aliases: ["silenzio", "mignonsilenzio"], spec: g({ burr: "flat", burrMm: 50, adjustment: "stepless", espresso: "precise", filter: "ok", switchFriendly: false, singleDose: false, retention: "medium", power: "home", heightCm: 35 }) },
  { id: "niche-duo", brand: "Niche", model: "Duo", aliases: ["nicheduo"], spec: g({ burr: "flat", burrMm: 83, adjustment: "stepless", espresso: "precise", filter: "excellent", switchFriendly: true, singleDose: true, retention: "low", power: "home", heightCm: 33 }) },
  { id: "eureka-mignon-specialita", brand: "Eureka", model: "Mignon Specialita", aliases: ["specialita", "mignonspecialita"], spec: g({ burr: "flat", burrMm: 55, adjustment: "stepless", espresso: "precise", filter: "ok", switchFriendly: false, singleDose: false, retention: "low", power: "home", heightCm: 35 }) },
  { id: "niche-zero", brand: "Niche", model: "Zero", aliases: ["nichezero"], spec: g({ burr: "conical", burrMm: 63, adjustment: "stepless", espresso: "precise", filter: "ok", switchFriendly: true, singleDose: true, retention: "low", power: "home", heightCm: 32 }) },
  { id: "fellow-ode-gen-2", brand: "Fellow", model: "Ode Gen 2", aliases: ["ode", "odegen2", "fellowode"], spec: g({ burr: "flat", burrMm: 64, adjustment: "stepped", espresso: "none", filter: "excellent", switchFriendly: true, singleDose: true, retention: "low", power: "home", heightCm: 24 }) },
  { id: "fellow-opus", brand: "Fellow", model: "Opus", aliases: ["opus"], spec: g({ burr: "conical", burrMm: 40, adjustment: "stepped-fine", espresso: "entry", filter: "ok", switchFriendly: true, singleDose: true, retention: "low", power: "home", heightCm: 27 }) },
  // Mahlkönig X54: 54 mm flat burrs, fine steps with espresso/filter presets; ~43 cm tall with hopper.
  { id: "mahlkonig-x54", brand: "Mahlkönig", model: "X54", aliases: ["x54", "mahlkonigx54", "mahlkoenigx54"], spec: g({ burr: "flat", burrMm: 54, adjustment: "stepped-fine", espresso: "precise", filter: "ok", switchFriendly: true, singleDose: false, retention: "low", power: "home", heightCm: 43 }) },
  { id: "mahlkonig-x64-sd", brand: "Mahlkönig", model: "X64 SD", aliases: ["x64sd", "x64"], spec: g({ burr: "flat", burrMm: 64, adjustment: "stepless", espresso: "precise", filter: "excellent", switchFriendly: true, singleDose: true, retention: "low", power: "home", heightCm: 40 }) },
  // EK43: café-grade 98 mm flat burrs; very tall and heavy, the benchmark for filter clarity.
  { id: "mahlkonig-ek43", brand: "Mahlkönig", model: "EK43", aliases: ["ek43", "ekomnia"], spec: g({ burr: "flat", burrMm: 98, adjustment: "stepless", espresso: "precise", filter: "excellent", switchFriendly: true, singleDose: false, retention: "medium", power: "heavy", heightCm: 80 }) },
  { id: "lagom-p100", brand: "Lagom", model: "P100", aliases: ["p100"], spec: g({ burr: "flat", burrMm: 98, adjustment: "stepless", espresso: "precise", filter: "excellent", switchFriendly: true, singleDose: true, retention: "low", power: "heavy", heightCm: 50 }) },
  { id: "weber-eg1", brand: "Weber Workshops", model: "EG-1", aliases: ["eg1"], spec: g({ burr: "flat", burrMm: 80, adjustment: "stepless", espresso: "precise", filter: "excellent", switchFriendly: true, singleDose: true, retention: "low", power: "heavy", heightCm: 50, includes: { distribution: "good" } }) },
  { id: "zerno-z1", brand: "Zerno", model: "Z1", aliases: ["zernoz1", "z1"], spec: g({ burr: "flat", burrMm: 64, adjustment: "stepless", espresso: "precise", filter: "excellent", switchFriendly: true, singleDose: true, retention: "low", power: "home", heightCm: 45 }) },
  { id: "lagom-p64", brand: "Lagom", model: "P64", aliases: ["p64", "optionolagomp64"], spec: g({ burr: "flat", burrMm: 64, adjustment: "stepless", espresso: "precise", filter: "excellent", switchFriendly: true, singleDose: true, retention: "low", power: "heavy", heightCm: 34, includes: { funnel: "good", distribution: "basic" } }) },
  { id: "mazzer-philos", brand: "Mazzer", model: "Philos", aliases: ["philos"], spec: g({ burr: "flat", burrMm: 64, adjustment: "stepless", espresso: "precise", filter: "excellent", switchFriendly: true, singleDose: true, retention: "low", power: "heavy", heightCm: 42 }) },
];

export const scales: SpecEntry<ScaleSpec>[] = [
  { id: "hario-drip-scale", brand: "Hario", model: "Drip Scale", aliases: ["dripscale", "v60dripscale"], spec: sc({ widthMm: 120, fastResponse: false, timer: true, autoTimer: false, waterResistant: false, bluetooth: false, heightMm: 28, maxG: 2000 }) },
  { id: "timemore-black-mirror-basic", brand: "Timemore", model: "Black Mirror Basic", aliases: ["blackmirrorbasic", "basic2"], spec: sc({ widthMm: 125, fastResponse: true, timer: true, autoTimer: true, waterResistant: false, bluetooth: false, heightMm: 25, maxG: 2000 }) },
  { id: "timemore-black-mirror-nano", brand: "Timemore", model: "Black Mirror Nano", aliases: ["blackmirrornano", "nano"], spec: sc({ widthMm: 92, fastResponse: true, timer: true, autoTimer: true, waterResistant: false, bluetooth: false, heightMm: 21, maxG: 2000 }) },
  { id: "felicita-arc", brand: "Felicita", model: "Arc", aliases: ["felicitaarc"], spec: sc({ widthMm: 100, fastResponse: true, timer: true, autoTimer: true, waterResistant: true, bluetooth: true, heightMm: 15, maxG: 2000 }) },
  { id: "acaia-pearl", brand: "Acaia", model: "Pearl", aliases: ["pearl"], spec: sc({ widthMm: 160, fastResponse: true, timer: true, autoTimer: true, waterResistant: false, bluetooth: true, heightMm: 32, maxG: 2000 }) },
  { id: "fellow-tally-pro", brand: "Fellow", model: "Tally Pro", aliases: ["tallypro", "tally"], spec: sc({ widthMm: 150, fastResponse: false, timer: true, autoTimer: true, waterResistant: false, bluetooth: true, heightMm: 30, maxG: 2500 }) },
  { id: "acaia-lunar", brand: "Acaia", model: "Lunar", aliases: ["lunar"], spec: sc({ widthMm: 105, fastResponse: true, timer: true, autoTimer: true, waterResistant: true, bluetooth: true, heightMm: 15, maxG: 2000 }) },
];

export const brewers: SpecEntry<BrewerSpec>[] = [
  // Plain "V60": the dripper is sold in 01, 02 and 03, so the size stays unknown until the user says.
  { id: "hario-v60", brand: "Hario", model: "V60", aliases: ["v60"], spec: b({ method: "pour-over", needsGooseneck: true, maxBrewMl: 500, filter: "v60" }) },
  { id: "hario-v60-01", brand: "Hario", model: "V60 01", aliases: ["v6001", "v60size01", "v601cup"], spec: b({ method: "pour-over", needsGooseneck: true, maxBrewMl: 300, filter: "v60", filterSize: "01" }) },
  { id: "hario-v60-02", brand: "Hario", model: "V60 02", aliases: ["v6002", "v60size02"], spec: b({ method: "pour-over", needsGooseneck: true, maxBrewMl: 500, filter: "v60", filterSize: "02" }) },
  { id: "hario-v60-03", brand: "Hario", model: "V60 03", aliases: ["v6003", "v60size03"], spec: b({ method: "pour-over", needsGooseneck: true, maxBrewMl: 750, filter: "v60", filterSize: "03" }) },
  { id: "kalita-wave", brand: "Kalita", model: "Wave", aliases: ["kalitawave", "wave185", "wave"], spec: b({ method: "pour-over", needsGooseneck: true, maxBrewMl: 500, filter: "kalita-185", filterSize: "185" }) },
  { id: "kalita-wave-155", brand: "Kalita", model: "Wave 155", aliases: ["wave155", "kalitawave155"], spec: b({ method: "pour-over", needsGooseneck: true, maxBrewMl: 300, filter: "kalita-185", filterSize: "155" }) },
  { id: "chemex-classic", brand: "Chemex", model: "Classic", aliases: ["chemex", "chemex6cup", "chemex8cup", "chemex10cup"], spec: b({ method: "pour-over", needsGooseneck: true, maxBrewMl: 900, filter: "chemex", filterSize: "6-cup" }) },
  { id: "chemex-3-cup", brand: "Chemex", model: "3-Cup", aliases: ["chemex3cup", "chemex3", "chemexthreecup"], spec: b({ method: "pour-over", needsGooseneck: true, maxBrewMl: 450, filter: "chemex", filterSize: "3-cup" }) },
  { id: "aeropress-original", brand: "AeroPress", model: "Original", aliases: ["aeropress"], spec: b({ method: "immersion", needsGooseneck: false, maxBrewMl: 250, filter: "aeropress", includes: { filters: "good" } }) },
  { id: "aeropress-go", brand: "AeroPress", model: "Go", aliases: ["aeropressgo"], spec: b({ method: "immersion", needsGooseneck: false, maxBrewMl: 240, filter: "aeropress", includes: { filters: "good" } }) },
  { id: "origami-dripper", brand: "Origami", model: "Dripper", aliases: ["origami"], spec: b({ method: "pour-over", needsGooseneck: true, maxBrewMl: 500, filter: "v60", filterSize: "02" }) },
  { id: "hario-switch", brand: "Hario", model: "Switch", aliases: ["switch", "v60switch", "immersionswitch"], spec: b({ method: "immersion", needsGooseneck: false, maxBrewMl: 500, filter: "v60", filterSize: "02", includes: { filters: "basic" } }) },
  { id: "clever-dripper", brand: "Clever", model: "Dripper", aliases: ["cleverdripper", "clevercoffeedripper"], spec: b({ method: "immersion", needsGooseneck: false, maxBrewMl: 500, filter: "unknown" }) },
  { id: "fellow-stagg-x", brand: "Fellow", model: "Stagg X", aliases: ["staggx", "staggxf"], spec: b({ method: "pour-over", needsGooseneck: true, maxBrewMl: 350, filter: "unknown" }) },
  { id: "espro-p7", brand: "Espro", model: "P7", aliases: ["esprop7", "p7"], spec: b({ method: "immersion", needsGooseneck: false, maxBrewMl: 1000, filter: "none" }) },
  { id: "oxo-brew-9-cup", brand: "OXO", model: "Brew 9 Cup", aliases: ["brew9cup", "oxo9cup", "oxobrew"], spec: b({ method: "batch", needsGooseneck: false, maxBrewMl: 1300, filter: "basket", filterSize: "basket" }) },
  { id: "oxo-brew-8-cup", brand: "OXO", model: "Brew 8 Cup", aliases: ["oxobrew8cup", "brew8cup", "oxo8cup"], spec: b({ method: "batch", needsGooseneck: false, maxBrewMl: 1200, filter: "basket", filterSize: "basket" }) },
  { id: "ratio-six", brand: "Ratio", model: "Six", aliases: ["ratiosix", "ratio6"], spec: b({ method: "batch", needsGooseneck: false, maxBrewMl: 1250, filter: "basket" }) },
  { id: "ratio-eight", brand: "Ratio", model: "Eight", aliases: ["ratioeight", "ratio8"], spec: b({ method: "batch", needsGooseneck: false, maxBrewMl: 1250, filter: "basket" }) },
  { id: "breville-precision-brewer", brand: "Breville", model: "Precision Brewer", aliases: ["precisionbrewer", "bdc450"], spec: b({ method: "batch", needsGooseneck: false, maxBrewMl: 1800, filter: "basket", filterSize: "basket" }) },
  { id: "bonavita-8-cup", brand: "Bonavita", model: "8-Cup", aliases: ["bonavita8cup"], spec: b({ method: "batch", needsGooseneck: false, maxBrewMl: 1200, filter: "basket", filterSize: "basket" }) },
  { id: "moccamaster-kbgv-select", brand: "Moccamaster", model: "KBGV Select", aliases: ["moccamaster", "kbgv", "technivorm"], spec: b({ method: "batch", needsGooseneck: false, maxBrewMl: 1250, filter: "basket", filterSize: "cone-4" }) },
  { id: "moccamaster-kbt", brand: "Moccamaster", model: "KBT", aliases: ["moccamasterkbt", "technivormmoccamasterkbt", "kbt"], spec: b({ method: "batch", needsGooseneck: false, maxBrewMl: 1250, filter: "basket", filterSize: "cone-4" }) },
  { id: "fellow-aiden", brand: "Fellow", model: "Aiden", aliases: ["aiden"], spec: b({ method: "batch", needsGooseneck: false, maxBrewMl: 1500, filter: "basket" }) },

  // ---- Grind-and-brew combination drip machines ----
  { id: "breville-grind-control", brand: "Breville", model: "Grind Control", aliases: ["grindcontrol", "bdc650"], spec: grindBrew("burr", 1800) },
  { id: "cuisinart-grind-brew", brand: "Cuisinart", model: "Burr Grind & Brew", aliases: ["grindbrew", "grindandbrew", "dgb450", "dgb550", "dgb650", "dgb700", "dgb800", "dgb900"], spec: grindBrew("burr", 1800) },
  { id: "gevi-grind-brew", brand: "Gevi", model: "10-Cup Grind & Brew", aliases: ["gevigrind", "10cupgrind"], spec: grindBrew("burr", 1500) },
  { id: "delonghi-truebrew", brand: "De'Longhi", model: "TrueBrew", aliases: ["truebrew", "cam51025"], spec: grindBrew("burr", 700) },
  { id: "melitta-aroma-fresh", brand: "Melitta", model: "Aroma Fresh", aliases: ["aromafresh"], spec: grindBrew("blade", 1500) },
  { id: "philips-grind-brew", brand: "Philips", model: "Grind & Brew", aliases: ["hd7769", "hd7767", "philipsgrind"], spec: grindBrew("blade", 1200) },
  { id: "capresso-coffeeteam", brand: "Capresso", model: "CoffeeTeam", aliases: ["coffeeteam"], spec: grindBrew("burr", 1500) },
  { id: "black-decker-mill-brew", brand: "Black+Decker", model: "Mill and Brew", aliases: ["millandbrew", "millbrew", "cm5000"], spec: grindBrew("blade", 1800) },

  { id: "french-press", brand: "Bodum", model: "French Press", aliases: ["frenchpress", "chambord", "bodum"], spec: b({ method: "immersion", needsGooseneck: false, maxBrewMl: 1000, filter: "none" }) },
];

export const kettles: SpecEntry<KettleSpec>[] = [
  { id: "hario-buono", brand: "Hario", model: "Buono", aliases: ["buono"], spec: k({ gooseneck: true, tempControl: false, capacityMl: 1200, electric: false }) },
  { id: "fellow-stagg-ekg", brand: "Fellow", model: "Stagg EKG", aliases: ["staggekg", "ekg"], spec: k({ gooseneck: true, tempControl: true, capacityMl: 900, electric: true }) },
  { id: "fellow-stagg-ekg-pro", brand: "Fellow", model: "Stagg EKG Pro", aliases: ["staggekgpro", "ekgpro"], spec: k({ gooseneck: true, tempControl: true, capacityMl: 900, electric: true }) },
  { id: "brewista-artisan", brand: "Brewista", model: "Artisan", aliases: ["artisan"], spec: k({ gooseneck: true, tempControl: true, capacityMl: 1000, electric: true }) },
  { id: "bonavita-gooseneck", brand: "Bonavita", model: "Gooseneck Kettle", aliases: ["bonavita"], spec: k({ gooseneck: true, tempControl: true, capacityMl: 1000, electric: true }) },
  { id: "cosori-gooseneck", brand: "Cosori", model: "Gooseneck Kettle", aliases: ["cosorigooseneck", "cosori"], spec: k({ gooseneck: true, tempControl: true, capacityMl: 800, electric: true }) },
  { id: "oxo-adjustable-kettle", brand: "OXO", model: "Adjustable Temperature Kettle", aliases: ["adjustabletemperature", "oxoadjustable"], spec: k({ gooseneck: true, tempControl: true, capacityMl: 1000, electric: true }) },
];

export const accessories: SpecEntry<AccessorySpec>[] = [
  { id: "normcore-tamper", brand: "Normcore", model: "Tamper", aliases: ["normcoretamper"], spec: a({ role: "tamper", sizes: [51, 54, 58], variantBySize: { 51: "51 mm", 54: "53.3 mm", 58: "58.5 mm" } }) },
  { id: "normcore-wdt", brand: "Normcore", model: "WDT Tool", aliases: ["wdt"], spec: a({ role: "distribution" }) },
  { id: "normcore-puck-screen", brand: "Normcore", model: "Puck Screen", aliases: ["puckscreen"], spec: a({ role: "puck-screen", sizes: [51, 54, 58], variantBySize: { 51: "51 mm", 54: "53.3 mm", 58: "58.5 mm" } }) },
  { id: "normcore-dosing-funnel", brand: "Normcore", model: "Dosing Funnel", aliases: ["dosingfunnel"], spec: a({ role: "funnel", sizes: [54, 58], variantBySize: { 54: "54 mm", 58: "58 mm" } }) },
  { id: "vst-precision-basket", brand: "VST", model: "Precision Basket", aliases: ["vst"], spec: a({ role: "basket", sizes: [58], variantBySize: { 58: "18 g, 58 mm" } }) },
  { id: "ims-precision-basket", brand: "IMS", model: "Precision Basket", aliases: ["imsprecision", "imsbasket", "ims"], spec: a({ role: "basket", sizes: [54, 58], variantBySize: { 54: "54 mm (Breville)", 58: "18 g, 58 mm" } }) },
  { id: "normcore-bottomless-portafilter", brand: "Normcore", model: "Bottomless Portafilter", aliases: ["bottomlessportafilter", "nakedportafilter"], spec: a({ role: "portafilter", sizes: [51, 54, 58], families: ["breville-54", "breville-58", "e61", "gaggia", "lamarzocco", "delonghi-51"], variantByFamily: { "breville-54": "54 mm Breville", "breville-58": "58 mm Breville", e61: "58 mm E61", gaggia: "58 mm Gaggia", lamarzocco: "58 mm La Marzocco", "delonghi-51": "51 mm De'Longhi Dedica (3 ears)" } }) },
  { id: "rhino-milk-pitcher", brand: "Rhino", model: "Milk Pitcher", aliases: ["rhinopitcher"], spec: a({ role: "pitcher" }) },
  { id: "rhino-pro-milk-pitcher", brand: "Rhino", model: "Pro Milk Pitcher", aliases: ["rhinopro", "rhinopropitcher"], spec: a({ role: "pitcher" }) },
  { id: "fellow-eddy", brand: "Fellow", model: "Eddy Steaming Pitcher", aliases: ["eddy", "felloweddy"], spec: a({ role: "pitcher" }) },
  { id: "normcore-milk-pitcher", brand: "Normcore", model: "Milk Pitcher", aliases: ["normcorepitcher"], spec: a({ role: "pitcher" }) },
  { id: "fellow-atmos", brand: "Fellow", model: "Atmos", aliases: ["atmos"], spec: a({ role: "storage" }) },
  { id: "airscape-canister", brand: "Airscape", model: "Coffee Canister", aliases: ["airscape"], spec: a({ role: "storage" }) },
  { id: "hario-v60-filters", brand: "Hario", model: "V60 Paper Filters", aliases: ["v60filters"], spec: a({ role: "filters", filterFit: "v60", filterSizes: ["01", "02", "03"] }) },
  { id: "kalita-wave-filters", brand: "Kalita", model: "Wave 185 Filters", aliases: ["wave185filters"], spec: a({ role: "filters", filterFit: "kalita-185", filterSizes: ["185"] }) },
  // More choice per type (Dec 2026); each checked for a US store in the 58 mm size where sized.
  { id: "apexstone-tamper", brand: "Apexstone", model: "Tamper", aliases: ["apexstonetamper"], spec: a({ role: "tamper", sizes: [54, 58], variantBySize: { 54: "53 mm", 58: "58 mm" } }) },
  { id: "espro-calibrated-tamper", brand: "Espro", model: "Calibrated Tamper", aliases: ["esprotamper", "esprocalibrated"], spec: a({ role: "tamper", sizes: [54, 58], variantBySize: { 54: "53 mm", 58: "58 mm" } }) },
  { id: "mhw-flash-tamper", brand: "MHW-3Bomber", model: "Tamper", aliases: ["mhwtamper", "flashtamper"], spec: a({ role: "tamper", sizes: [58], variantBySize: { 58: "58.35 mm" } }) },
  { id: "force-tamper", brand: "Force", model: "Tamper", aliases: ["forcetamper"], spec: a({ role: "tamper", sizes: [58], variantBySize: { 58: "58.5 mm" } }) },
  { id: "mhw-wdt", brand: "MHW-3Bomber", model: "WDT Tool", aliases: ["mhwwdt", "lightningwdt"], spec: a({ role: "distribution" }) },
  { id: "ikape-wdt", brand: "IKAPE", model: "WDT Tool", aliases: ["ikapewdt", "flyingsaucer"], spec: a({ role: "distribution" }) },
  { id: "apexstone-wdt", brand: "Apexstone", model: "WDT Tool", aliases: ["apexstonewdt"], spec: a({ role: "distribution" }) },
  { id: "timemore-autospin-wdt", brand: "Timemore", model: "WDT Tool", aliases: ["timemorewdt", "autospin"], spec: a({ role: "distribution" }) },
  { id: "ikape-puck-screen", brand: "IKAPE", model: "Puck Screen", aliases: ["ikapepuckscreen"], spec: a({ role: "puck-screen", sizes: [54, 58], variantBySize: { 54: "53.3 mm", 58: "58.5 mm" } }) },
  { id: "mhw-puck-screen", brand: "MHW-3Bomber", model: "Puck Screen", aliases: ["mhwpuckscreen"], spec: a({ role: "puck-screen", sizes: [54, 58], variantBySize: { 54: "53 mm", 58: "58.5 mm" } }) },
  { id: "ims-puck-screen", brand: "IMS", model: "Puck Screen", aliases: ["imspuckscreen", "ds58"], spec: a({ role: "puck-screen", sizes: [58], variantBySize: { 58: "58.5 mm" } }) },
  { id: "mhw-dosing-funnel", brand: "MHW-3Bomber", model: "Dosing Funnel", aliases: ["mhwfunnel"], spec: a({ role: "funnel", sizes: [54, 58], variantBySize: { 54: "54 mm", 58: "58 mm" } }) },
  { id: "ikape-dosing-funnel", brand: "IKAPE", model: "Dosing Funnel", aliases: ["ikapefunnel"], spec: a({ role: "funnel", sizes: [54, 58], variantBySize: { 54: "54 mm", 58: "58 mm" } }) },
  { id: "pesado-dosing-funnel", brand: "Pesado", model: "Dosing Funnel", aliases: ["pesadofunnel", "pesadodosingring"], spec: a({ role: "funnel", sizes: [58], variantBySize: { 58: "58 mm" } }) },
  { id: "motta-milk-pitcher", brand: "Motta", model: "Milk Pitcher", aliases: ["motta", "mottapitcher"], spec: a({ role: "pitcher" }) },
  { id: "wpm-milk-pitcher", brand: "WPM", model: "Milk Pitcher", aliases: ["wpm", "wpmpitcher"], spec: a({ role: "pitcher" }) },
  { id: "pesado-precision-basket", brand: "Pesado", model: "Precision Basket", aliases: ["pesadobasket"], spec: a({ role: "basket", sizes: [58], variantBySize: { 58: "58 mm" } }) },
  { id: "eb-lab-basket", brand: "E&B Lab", model: "Basket", aliases: ["eblab", "eandblab"], spec: a({ role: "basket", sizes: [58], variantBySize: { 58: "58 mm" } }) },
  { id: "ikape-precision-basket", brand: "IKAPE", model: "Precision Basket", aliases: ["ikapebasket"], spec: a({ role: "basket", sizes: [54, 58], variantBySize: { 54: "54 mm", 58: "58 mm" } }) },
  { id: "ikape-bottomless-portafilter", brand: "IKAPE", model: "Bottomless Portafilter", aliases: ["ikapeportafilter"], spec: a({ role: "portafilter", sizes: [51, 54, 58], families: ["breville-54", "e61", "gaggia", "lamarzocco", "delonghi-51", "delonghi-specialista"], variantByFamily: { "breville-54": "54 mm Breville", e61: "58 mm E61", gaggia: "58 mm Gaggia", lamarzocco: "58 mm La Marzocco", "delonghi-51": "51 mm De'Longhi Dedica (3 ears)", "delonghi-specialista": "51 mm De'Longhi La Specialista" } }) },
  { id: "ecm-bottomless-portafilter", brand: "ECM", model: "Bottomless Portafilter", aliases: ["ecmportafilter"], spec: a({ role: "portafilter", sizes: [58], families: ["e61"] }) },
  { id: "rocket-bottomless-portafilter", brand: "Rocket", model: "Bottomless Portafilter", aliases: ["rocketportafilter"], spec: a({ role: "portafilter", sizes: [58], families: ["e61"] }) },
  { id: "profitec-bottomless-portafilter", brand: "Profitec", model: "Bottomless Portafilter", aliases: ["profitecportafilter"], spec: a({ role: "portafilter", sizes: [58], families: ["e61", "profitec-go"] }) },
  { id: "rancilio-bottomless-portafilter", brand: "Rancilio", model: "Bottomless Portafilter", aliases: ["ranciliobottomless", "rancilioportafilter"], spec: a({ role: "portafilter", sizes: [58], families: ["rancilio"] }) },
  { id: "la-marzocco-bottomless-portafilter", brand: "La Marzocco", model: "Bottomless Portafilter", aliases: ["lamarzoccobottomless", "lamarzoccoportafilter"], spec: a({ role: "portafilter", sizes: [58], families: ["lamarzocco"] }) },
  { id: "breville-bottomless-portafilter", brand: "Breville", model: "Bottomless Portafilter", aliases: ["brevillebottomless", "brevilleportafilter"], spec: a({ role: "portafilter", sizes: [54, 58], families: ["breville-54", "breville-58"], variantByFamily: { "breville-54": "54 mm", "breville-58": "58 mm" } }) },
  { id: "coffee-gator-canister", brand: "Coffee Gator", model: "Canister", aliases: ["coffeegator"], spec: a({ role: "storage" }) },
  { id: "miir-coffee-canister", brand: "MiiR", model: "Coffee Canister", aliases: ["miir", "miircanister"], spec: a({ role: "storage" }) },
  { id: "veken-coffee-canister", brand: "Veken", model: "Coffee Canister", aliases: ["veken"], spec: a({ role: "storage" }) },
  { id: "cafec-abaca-v60", brand: "CAFEC", model: "Abaca V60 Filters", aliases: ["cafecabaca", "abaca"], spec: a({ role: "filters", filterFit: "v60", filterSizes: ["01", "02"] }) },
  { id: "hario-v60-tabbed", brand: "Hario", model: "V60 Tabbed Filters", aliases: ["v60tabbed"], spec: a({ role: "filters", filterFit: "v60", filterSizes: ["01", "02"] }) },
  { id: "cafec-t90", brand: "CAFEC", model: "T-90 Filters", aliases: ["cafect90", "t90"], spec: a({ role: "filters", filterFit: "v60", filterSizes: ["01", "02"] }) },
  { id: "chemex-natural", brand: "Chemex", model: "Natural Filters", aliases: ["chemexnatural"], spec: a({ role: "filters", filterFit: "chemex", filterSizes: ["6-cup", "3-cup"] }) },
  { id: "aeropress-filters", brand: "AeroPress", model: "Paper Filters", aliases: ["aeropressfilters", "microfilters"], spec: a({ role: "filters", filterFit: "aeropress" }) },
  // Knock boxes and barista towels (Dec 2026), each checked for a US store.
  { id: "dreamfarm-grindenstein", brand: "Dreamfarm", model: "Grindenstein", aliases: ["grindenstein"], spec: a({ role: "knock-box" }) },
  { id: "joe-frex-knock-box", brand: "Joe Frex", model: "Knock Box", aliases: ["joefrex", "joefrexknockbox"], spec: a({ role: "knock-box" }) },
  { id: "mhw-knock-box", brand: "MHW-3Bomber", model: "Knock Box", aliases: ["mhwknockbox"], spec: a({ role: "knock-box" }) },
  { id: "normcore-knock-box", brand: "Normcore", model: "Knock Box", aliases: ["normcoreknockbox"], spec: a({ role: "knock-box" }) },
  { id: "normcore-barista-towel", brand: "Normcore", model: "Barista Towel", aliases: ["normcoretowel"], spec: a({ role: "towel" }) },
  { id: "rhino-barista-cloth", brand: "Rhino", model: "Barista Cloth", aliases: ["rhinocloth", "rhinotowel"], spec: a({ role: "towel" }) },
  { id: "mhw-barista-towel", brand: "MHW-3Bomber", model: "Barista Towel", aliases: ["mhwtowel"], spec: a({ role: "towel" }) },
  { id: "chemex-bonded-filters", brand: "Chemex", model: "Bonded Filters", aliases: ["chemexfilters"], spec: a({ role: "filters", filterFit: "chemex", filterSizes: ["6-cup", "3-cup"] }) },
];

export const allSpecs: SpecEntry[] = [...machines, ...grinders, ...scales, ...brewers, ...kettles, ...accessories];
export const specById = new Map(allSpecs.map((e) => [e.id, e]));

const compact = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]/g, "");

/**
 * Find the spec entry for something the user owns. Brand must match when we know it;
 * the longest matching alias wins ("bambinoplus" beats "bambino").
 */
export function findSpec<S extends AnySpec>(entries: SpecEntry<S>[], brand: string, model: string, extra = ""): SpecEntry<S> | undefined {
  const text = compact(`${brand} ${model} ${extra}`);
  const brandC = compact(brand);
  let best: { e: SpecEntry<S>; len: number } | undefined;
  for (const e of entries) {
    const brandOk = !brandC || compact(e.brand).includes(brandC) || brandC.includes(compact(e.brand)) || text.includes(compact(e.brand));
    if (!brandOk) continue;
    for (const alias of [compact(e.model), ...e.aliases.map(compact)]) {
      if (alias && text.includes(alias) && (!best || alias.length > best.len)) best = { e, len: alias.length };
    }
  }
  return best?.e;
}
