import type { EquipmentType } from "../src/types/equipment.ts";
import { isPlausiblePrice } from "../src/lib/plausible.ts";
import type { BrewFocus, Pick, PickRating, PicksResponse, Tier } from "../src/types/picks.ts";
import { verdicts } from "./verdicts.ts";
import type { CatalogProduct } from "../src/types/catalog.ts";
import type { AccessoryRole, AnySpec, Fit, Setup, Want } from "../src/lib/compat/types.ts";
import { accessories, brewers, findSpec, grinders, kettles, machines, scales, type SpecEntry } from "../src/lib/compat/specs.ts";
import { evaluate, isCompatible, summarize } from "../src/lib/compat/evaluate.ts";
import { searchCatalog } from "./catalog.ts";
import { canBuyHere, looksForeign, totalPrice } from "../src/lib/market.ts";
import { listingsFor } from "./listingCheck.ts";
import { defaultable, storeHost } from "../src/lib/storeTrust.ts";
import { failedLookups, withVariants } from "./variants.ts";

/**
 * Curated, well-regarded models per equipment type. Each is looked up live in Shopify / Channel3
 * so photos, prices and links are real; picks with no catalog match are skipped.
 * `focus` = which brew styles it suits. Edit freely — this is the editorial heart of the picks.
 */
export interface Curated {
  brand: string;
  model: string;
  tier: Tier;
  focus: BrewFocus[];
  why: string;
}

const ALL: BrewFocus[] = ["espresso", "filter", "both"];
const ESP: BrewFocus[] = ["espresso", "both"];
const FIL: BrewFocus[] = ["filter", "both"];

export const curated: Partial<Record<EquipmentType, Curated[]>> = {
  "espresso-machine": [
    { brand: "Breville", model: "Bambino Plus", tier: "value", focus: ALL, why: "Heats up in seconds and steams milk for you. A gentle first step into espresso." },
    { brand: "Gaggia", model: "Classic Pro", tier: "value", focus: ALL, why: "A simple, repairable classic with a commercial-size portafilter." },
    { brand: "Breville", model: "Barista Express", tier: "value", focus: ALL, why: "Grinder built in, so it's one purchase and one spot on the counter." },
    { brand: "Breville", model: "Barista Pro", tier: "mid", focus: ALL, why: "Built-in grinder with finer steps and a 3-second heat-up." },
    { brand: "Breville", model: "Oracle Jet", tier: "premium", focus: ALL, why: "Grinds, doses, tamps and steams for you, with café-size 58 mm baskets." },
    // Combination & bean-to-cup machines: left out automatically when the user already owns an espresso grinder.
    { brand: "De'Longhi", model: "La Specialista Arte", tier: "value", focus: ALL, why: "Grinder, tamping station and steam wand in one compact machine." },
    { brand: "Ninja", model: "Luxe Café", tier: "value", focus: ALL, why: "Espresso, drip and cold brew with a built-in grinder that guides your dose." },
    { brand: "Philips", model: "3200 LatteGo", tier: "value", focus: ALL, why: "Bean-to-cup at a button press, with an easy-clean milk system." },
    { brand: "De'Longhi", model: "Dinamica Plus", tier: "mid", focus: ALL, why: "Bean-to-cup with one-touch lattes and a quiet grinder." },
    { brand: "Jura", model: "E8", tier: "premium", focus: ALL, why: "Premium bean-to-cup: consistent drinks with zero fuss." },
    { brand: "Profitec", model: "Go", tier: "mid", focus: ALL, why: "PID temperature control and solid steam in a compact, well-built body." },
    { brand: "Rancilio", model: "Silvia", tier: "mid", focus: ALL, why: "Built like a café machine and famously long-lasting." },
    { brand: "Breville", model: "Dual Boiler", tier: "mid", focus: ALL, why: "Brew and steam at the same time. Great if you make lots of lattes." },
    { brand: "Lelit", model: "Bianca", tier: "premium", focus: ALL, why: "Dual boiler with flow control, so you can shape every shot." },
    { brand: "La Marzocco", model: "Linea Micra", tier: "premium", focus: ALL, why: "Café-grade espresso and steam, scaled down for home." },
    // Added from the Dec 2026 audit (well-regarded models we were missing).
    { brand: "Breville", model: "Bambino", tier: "value", focus: ALL, why: "The simplest, smallest way to real espresso at home, with a manual steam wand." },
    { brand: "Breville", model: "Barista Express Impress", tier: "mid", focus: ALL, why: "The Barista Express with assisted dosing and tamping, so every shot starts the same." },
    { brand: "Breville", model: "Barista Touch", tier: "mid", focus: ALL, why: "Built-in grinder and touchscreen drinks, with milk steamed to temperature for you." },
    { brand: "De'Longhi", model: "Dedica Duo", tier: "value", focus: ALL, why: "Slim and affordable, with forgiving baskets for an easy start." },
    { brand: "Flair", model: "58", tier: "value", focus: ESP, why: "Manual lever espresso with café-size baskets and full control, no boiler needed." },
    { brand: "Cafelat", model: "Robot", tier: "value", focus: ESP, why: "A beautifully simple lever that pulls excellent shots and will last forever." },
    { brand: "De'Longhi", model: "Magnifica Evo", tier: "mid", focus: ALL, why: "Dependable bean-to-cup espresso with a classic steam wand." },
    { brand: "Philips", model: "5500 LatteGo", tier: "mid", focus: ALL, why: "Bean-to-cup with more drinks and profiles, and the easy-clean LatteGo milk system." },
    { brand: "De'Longhi", model: "Eletta Explore", tier: "premium", focus: ALL, why: "Bean-to-cup with hot and cold milk foam, including cold brew-style drinks." },
    { brand: "Lelit", model: "Mara X", tier: "mid", focus: ALL, why: "A compact heat exchanger with smart temperature control and strong steam." },
    { brand: "Rocket", model: "Appartamento", tier: "mid", focus: ALL, why: "Classic E61 looks and solid steam in a small footprint." },
    { brand: "Diletta", model: "Bello+", tier: "mid", focus: ALL, why: "E61 heat exchanger with PID temperature control for the price of many entry machines." },
    { brand: "Lelit", model: "Elizabeth", tier: "premium", focus: ALL, why: "Compact dual boiler: brew and steam at once with precise temperatures." },
    { brand: "Rancilio", model: "Silvia Pro X", tier: "premium", focus: ALL, why: "The Silvia's build with dual boilers and PID: brew and steam at the same time." },
    { brand: "Profitec", model: "Move", tier: "premium", focus: ALL, why: "Dual boiler with fast heat-up and a quiet pump in a well-built body." },
    { brand: "Profitec", model: "Pro 600", tier: "premium", focus: ALL, why: "Proven E61 dual boiler that's easy to service and built to last." },
    { brand: "Rocket", model: "R58 Cinquantotto", tier: "premium", focus: ALL, why: "Dual boiler E61 with Rocket's finish and steady temperatures." },
    { brand: "ECM", model: "Synchronika", tier: "premium", focus: ALL, why: "German-built dual boiler with superb steam and fit-and-finish." },
    { brand: "Decent", model: "DE1", tier: "premium", focus: ESP, why: "Pressure and flow profiling with live graphs: the tinkerer's dream machine." },
    { brand: "La Marzocco", model: "Linea Mini", tier: "premium", focus: ALL, why: "La Marzocco's café machine shrunk for home: dual boiler and huge steam power." },
    { brand: "La Marzocco", model: "GS3", tier: "premium", focus: ESP, why: "Commercial-grade saturated group and temperature stability for home." },
  ],
  grinder: [
    { brand: "Baratza", model: "Encore ESP", tier: "value", focus: ESP, why: "Fine enough for espresso, still easy to switch to filter." },
    { brand: "Baratza", model: "Encore", tier: "value", focus: FIL, why: "The go-to first grinder for pour-over and drip." },
    { brand: "Timemore", model: "C3", tier: "value", focus: FIL, why: "A hand grinder with great consistency for the price." },
    { brand: "1Zpresso", model: "J-Ultra", tier: "value", focus: ESP, why: "A hand grinder that's genuinely espresso-capable, for much less than an electric." },
    { brand: "Turin", model: "DF54", tier: "value", focus: ESP, why: "Single-dose flat burrs at an entry-level price." },
    { brand: "Eureka", model: "Mignon Specialita", tier: "mid", focus: ESP, why: "Quiet, fast and precise. A favourite espresso upgrade." },
    { brand: "Niche", model: "Zero", tier: "mid", focus: ESP, why: "Single-dose, almost no retention, easy to change beans." },
    { brand: "Fellow", model: "Ode Gen 2", tier: "mid", focus: FIL, why: "Flat burrs tuned for clear, sweet filter coffee." },
    { brand: "Comandante", model: "C40", tier: "mid", focus: FIL, why: "A hand grinder people keep for decades." },
    { brand: "Baratza", model: "Virtuoso+", tier: "mid", focus: FIL, why: "A step up from the Encore with a built-in timer." },
    { brand: "Lagom", model: "P64", tier: "premium", focus: ALL, why: "Swappable burrs for espresso or filter, superb build." },
    { brand: "Mazzer", model: "Philos", tier: "premium", focus: ESP, why: "Big flat burrs for very clear, nuanced espresso." },
    // Added from the Dec 2026 audit.
    { brand: "OXO", model: "Conical Burr Grinder", tier: "value", focus: FIL, why: "Consistent burr grinding for drip and pour-over at an easy price." },
    { brand: "1Zpresso", model: "Q Air", tier: "value", focus: FIL, why: "A tiny hand grinder that beats any blade grinder for travel or a cup a day." },
    { brand: "Kingrinder", model: "K6", tier: "value", focus: ALL, why: "Fine adjustment for espresso or filter at a budget hand-grinder price." },
    { brand: "1Zpresso", model: "JX-Pro", tier: "value", focus: ALL, why: "Hand grinder with fine steps that handles espresso and filter well." },
    { brand: "1Zpresso", model: "K-Ultra", tier: "value", focus: FIL, why: "Exceptionally clear filter coffee from a hand grinder with an easy outside dial." },
    { brand: "Breville", model: "Smart Grinder Pro", tier: "value", focus: ALL, why: "Dose timer and 60 settings: an easy first electric grinder." },
    { brand: "Fellow", model: "Opus", tier: "value", focus: ALL, why: "One compact grinder for espresso through cold brew." },
    { brand: "Baratza", model: "Encore ESP Pro", tier: "mid", focus: ESP, why: "The Encore ESP with finer, steadier espresso adjustment and better build." },
    { brand: "Baratza", model: "Sette 270", tier: "mid", focus: ESP, why: "Fast, low-retention espresso grinding with very fine adjustment." },
    { brand: "Eureka", model: "Mignon Silenzio", tier: "mid", focus: ESP, why: "Quiet, stepless flat-burr espresso grinder for less than the Specialita." },
    { brand: "Turin", model: "DF64", tier: "mid", focus: ALL, why: "64 mm flat burrs and single dosing at a great price." },
    { brand: "Timemore", model: "Sculptor 064S", tier: "mid", focus: ALL, why: "Single-dose 64 mm flat burrs with a premium feel." },
    { brand: "Turin", model: "DF83V", tier: "mid", focus: ALL, why: "Big 83 mm flat burrs with variable speed for espresso or filter." },
    { brand: "Niche", model: "Duo", tier: "mid", focus: ALL, why: "Niche's easy single-dosing with large flat burrs for clarity." },
    { brand: "Mahlkönig", model: "X54", tier: "premium", focus: ALL, why: "Café-brand reliability with espresso and filter presets." },
    { brand: "Mahlkönig", model: "X64 SD", tier: "premium", focus: ALL, why: "Single-dose 64 mm flat burrs from the maker of café grinders." },
    { brand: "Zerno", model: "Z1", tier: "premium", focus: ALL, why: "Design-led single-dose grinder with very low retention." },
    { brand: "Lagom", model: "P100", tier: "premium", focus: ALL, why: "Huge 98 mm flat burrs for the clearest cup, beautifully engineered." },
    { brand: "Weber Workshops", model: "EG-1", tier: "premium", focus: ALL, why: "Precision-machined single-dose grinder built to the tightest tolerances." },
    { brand: "Mahlkönig", model: "EK43", tier: "premium", focus: FIL, why: "The café benchmark for filter clarity, with huge 98 mm burrs." },
  ],
  brewer: [
    { brand: "Hario", model: "V60", tier: "value", focus: ALL, why: "The classic pour-over cone. Bright, clean cups for very little money." },
    { brand: "AeroPress", model: "Original", tier: "value", focus: ALL, why: "Forgiving, fast and nearly unbreakable. Great for travel too." },
    { brand: "Kalita", model: "Wave", tier: "value", focus: ALL, why: "Flat-bottom dripper that's more forgiving than a cone." },
    { brand: "Chemex", model: "Classic", tier: "value", focus: ALL, why: "Makes several cups at once, and looks lovely doing it." },
    { brand: "Cuisinart", model: "Burr Grind & Brew", tier: "value", focus: ALL, why: "Grinds and brews a full pot on a timer: fresh coffee when you wake up." },
    { brand: "Breville", model: "Grind Control", tier: "mid", focus: ALL, why: "Burr grinder built in, with adjustable strength and grind." },
    { brand: "OXO", model: "Brew 9 Cup", tier: "mid", focus: ALL, why: "Push-button batch brew, certified to hit the right temperature." },
    { brand: "Moccamaster", model: "KBGV Select", tier: "premium", focus: ALL, why: "Hand-built drip machine that brews like a skilled barista." },
    { brand: "Fellow", model: "Aiden", tier: "premium", focus: ALL, why: "Programmable brewer for single cups or full batches." },
    // Added from the Dec 2026 audit.
    { brand: "AeroPress", model: "Go", tier: "value", focus: ALL, why: "AeroPress made for travel: it packs into its own mug." },
    { brand: "Origami", model: "Dripper", tier: "value", focus: ALL, why: "Takes cone or flat filters, so you can try both styles." },
    { brand: "Hario", model: "Switch", tier: "value", focus: ALL, why: "Steep, then release: easy, repeatable cups with V60 filters." },
    { brand: "Clever", model: "Dripper", tier: "value", focus: ALL, why: "Immersion brewing that drains through paper: forgiving and clean." },
    { brand: "Fellow", model: "Stagg X", tier: "value", focus: ALL, why: "A double-walled dripper that keeps the brew hot and even." },
    { brand: "Bodum", model: "Chambord", tier: "value", focus: ALL, why: "The classic French press: rich, full-bodied coffee with no papers." },
    { brand: "Espro", model: "P7", tier: "value", focus: ALL, why: "A French press with a double filter for a much cleaner cup." },
    { brand: "Bonavita", model: "8-Cup", tier: "mid", focus: ALL, why: "Simple, certified drip brewing that just works." },
    { brand: "OXO", model: "Brew 8 Cup", tier: "mid", focus: ALL, why: "SCA-certified drip coffee with a small footprint and a single button." },
    { brand: "Breville", model: "Precision Brewer", tier: "mid", focus: ALL, why: "Adjustable temperature and bloom, plus pour-over and cold brew modes." },
    { brand: "Moccamaster", model: "KBT", tier: "premium", focus: ALL, why: "Moccamaster's brewer with a thermal carafe to keep coffee hot." },
    { brand: "Ratio", model: "Six", tier: "premium", focus: ALL, why: "Beautiful, simple and SCA-certified, with a bloom cycle built in." },
    { brand: "Ratio", model: "Eight", tier: "premium", focus: ALL, why: "Design-piece drip brewer that brews like a careful pour-over." },
  ],
  kettle: [
    { brand: "Hario", model: "Buono", tier: "value", focus: ALL, why: "Gooseneck spout for a slow, steady pour." },
    { brand: "Fellow", model: "Stagg EKG", tier: "mid", focus: ALL, why: "Set an exact temperature and pour with control." },
    { brand: "Brewista", model: "Artisan", tier: "mid", focus: ALL, why: "Precise temperature hold at a friendly price." },
    { brand: "Fellow", model: "Stagg EKG Pro", tier: "premium", focus: ALL, why: "Adds scheduling and finer control to a favourite." },
    // Added from the Dec 2026 audit.
    { brand: "Cosori", model: "Gooseneck Kettle", tier: "value", focus: ALL, why: "Temperature control and a gooseneck pour at a value price." },
    { brand: "Bonavita", model: "Variable Temperature Kettle", tier: "value", focus: ALL, why: "Set your temperature and hold it, for less." },
    { brand: "OXO", model: "Adjustable Temperature Kettle", tier: "mid", focus: ALL, why: "Precise temperature with a well-balanced handle and steady pour." },
  ],
  scale: [
    { brand: "Hario", model: "Drip Scale", tier: "value", focus: FIL, why: "Weighs and times your brew. The simplest way to repeat a good cup." },
    { brand: "Timemore", model: "Black Mirror Basic", tier: "value", focus: ALL, why: "Fast, accurate and slim enough for most drip trays." },
    { brand: "Timemore", model: "Black Mirror Nano", tier: "mid", focus: ESP, why: "Tiny enough to fit under the cup on any espresso machine." },
    { brand: "Felicita", model: "Arc", tier: "mid", focus: ESP, why: "Quick response and a built-in timer for dialling in shots." },
    { brand: "Acaia", model: "Pearl", tier: "premium", focus: FIL, why: "Beautifully made with brew-tracking modes." },
    { brand: "Acaia", model: "Lunar", tier: "premium", focus: ESP, why: "The café standard for espresso: waterproof and very responsive." },
    // Added from the Dec 2026 audit.
    { brand: "Fellow", model: "Tally Pro", tier: "mid", focus: FIL, why: "Large platform and brew modes that guide your pour-over." },
    { brand: "Acaia", model: "Pearl S", tier: "premium", focus: FIL, why: "The Pearl with brewing modes, a flow-rate display and a rechargeable battery." },
  ],
  accessory: [
    { brand: "Normcore", model: "Tamper", tier: "value", focus: ESP, why: "A spring-loaded tamper gives even, repeatable pressure." },
    { brand: "Normcore", model: "WDT Tool", tier: "value", focus: ESP, why: "Breaks up clumps for more even shots. Small tool, big difference." },
    // Sold by US stores; the plain Rhino Milk Pitcher only turned up at stores abroad.
    { brand: "Rhino", model: "Pro Milk Pitcher", tier: "value", focus: ESP, why: "A café-standard pitcher with a spout that makes latte art easier." },
    { brand: "Normcore", model: "Milk Pitcher", tier: "mid", focus: ESP, why: "A sharp, precise spout for pouring latte art." },
    { brand: "Fellow", model: "Eddy Steaming Pitcher", tier: "mid", focus: ESP, why: "Comfortable to hold while steaming, with a crisp pouring spout." },
    { brand: "Normcore", model: "Puck Screen", tier: "value", focus: ESP, why: "Spreads water evenly and keeps the group head clean." },
    { brand: "Normcore", model: "Dosing Funnel", tier: "value", focus: ESP, why: "No more grounds on the counter while you distribute." },
    { brand: "VST", model: "Precision Basket", tier: "mid", focus: ESP, why: "Precisely made holes for more even, sweeter shots." },
    { brand: "Normcore", model: "Bottomless Portafilter", tier: "mid", focus: ESP, why: "See your extraction, spot channelling, and learn faster." },
    { brand: "Fellow", model: "Atmos", tier: "mid", focus: ALL, why: "Vacuum canister that keeps beans fresh for longer." },
    { brand: "Airscape", model: "Coffee Canister", tier: "value", focus: ALL, why: "Pushes the air out to keep beans tasting fresh." },
    { brand: "Hario", model: "V60 Paper Filters", tier: "value", focus: FIL, why: "The right filters for a V60 make a real difference." },
    { brand: "Kalita", model: "Wave 185 Filters", tier: "value", focus: FIL, why: "Fluted papers that keep the Wave's flat bed even." },
    { brand: "Chemex", model: "Bonded Filters", tier: "value", focus: FIL, why: "Thick papers for the Chemex's famously clean cup." },
    // Added from the Dec 2026 audit.
    { brand: "IMS", model: "Precision Basket", tier: "mid", focus: ESP, why: "Precise, evenly sized holes for cleaner, more even extraction." },
    // Knock boxes and barista towels (Dec 2026).
    { brand: "Dreamfarm", model: "Grindenstein", tier: "value", focus: ESP, why: "Rubber-lined bin with a non-slip base: knock the puck out cleanly and quietly." },
    { brand: "Joe Frex", model: "Knock Box", tier: "value", focus: ESP, why: "A sturdy knock box with a padded bar, for little money." },
    { brand: "MHW-3Bomber", model: "Knock Box", tier: "value", focus: ESP, why: "Roomy knock box that holds a week of pucks." },
    { brand: "Normcore", model: "Knock Box", tier: "mid", focus: ESP, why: "Heavy steel knock box with a removable rubber bar." },
    { brand: "Normcore", model: "Barista Towel", tier: "value", focus: ESP, why: "Microfiber towels for wiping the steam wand and portafilter." },
    { brand: "Rhino", model: "Barista Cloth", tier: "value", focus: ESP, why: "Café-standard microfiber cloths, colour-coded for wand and bench." },
    { brand: "MHW-3Bomber", model: "Barista Towel", tier: "value", focus: ESP, why: "Absorbent microfiber towel at a low price." },
    // More choice per accessory type (Dec 2026).
    { brand: "Apexstone", model: "Tamper", tier: "value", focus: ESP, why: "Spring-loaded and calibrated, so every tamp is level and even." },
    { brand: "Espro", model: "Calibrated Tamper", tier: "mid", focus: ESP, why: "Clicks at 30 lb so you know you've tamped hard enough." },
    { brand: "MHW-3Bomber", model: "Tamper", tier: "mid", focus: ESP, why: "Constant-pressure tamper that clicks when the tamp is right." },
    { brand: "Force", model: "Tamper", tier: "premium", focus: ESP, why: "Spring-loaded café tamper that's level and identical every time." },
    { brand: "MHW-3Bomber", model: "WDT Tool", tier: "value", focus: ESP, why: "Fine needles break up clumps; sits on its own stand." },
    { brand: "IKAPE", model: "WDT Tool", tier: "value", focus: ESP, why: "Spins on a magnetic base, so stirring the grounds takes seconds." },
    { brand: "Timemore", model: "WDT Tool", tier: "premium", focus: ESP, why: "Turns as you press, for even stirring with no technique to learn." },
    { brand: "IKAPE", model: "Puck Screen", tier: "value", focus: ESP, why: "Thick mesh screen that spreads water evenly over the coffee." },
    { brand: "MHW-3Bomber", model: "Puck Screen", tier: "value", focus: ESP, why: "Keeps the group head clean and the shot even." },
    { brand: "IMS", model: "Puck Screen", tier: "mid", focus: ESP, why: "Made by the precision-basket maker for an even shower of water." },
    { brand: "MHW-3Bomber", model: "Dosing Funnel", tier: "value", focus: ESP, why: "Magnetic funnel that stays put while you grind and stir." },
    { brand: "IKAPE", model: "Dosing Funnel", tier: "value", focus: ESP, why: "Magnetic funnel that stops grounds spilling while you stir." },
    { brand: "Motta", model: "Milk Pitcher", tier: "mid", focus: ESP, why: "Italian café pitcher with a tulip shape for smooth milk." },
    { brand: "WPM", model: "Milk Pitcher", tier: "premium", focus: ESP, why: "Favoured by latte-art competitors for its precise spout." },
    { brand: "Pesado", model: "Precision Basket", tier: "mid", focus: ESP, why: "Precision holes for even extraction, in a range of doses." },
    { brand: "E&B Lab", model: "Basket", tier: "mid", focus: ESP, why: "Precision basket designed for clearer, more even shots." },
    { brand: "IKAPE", model: "Precision Basket", tier: "value", focus: ESP, why: "A precision basket at an entry price." },
    { brand: "IKAPE", model: "Bottomless Portafilter", tier: "value", focus: ESP, why: "See your extraction and spot channelling, for less." },
    { brand: "ECM", model: "Bottomless Portafilter", tier: "mid", focus: ESP, why: "Solid E61 portafilter from a respected machine maker." },
    { brand: "Rocket", model: "Bottomless Portafilter", tier: "mid", focus: ESP, why: "Heavy, well-made E61 portafilter." },
    { brand: "Profitec", model: "Bottomless Portafilter", tier: "premium", focus: ESP, why: "Modular E61 portafilter with a swappable handle." },
    { brand: "Breville", model: "Bottomless Portafilter", tier: "premium", focus: ESP, why: "Breville's own, for its 54 mm and 58 mm machines." },
    { brand: "Rancilio", model: "Bottomless Portafilter", tier: "mid", focus: ESP, why: "Rancilio's own, for the Silvia and Silvia Pro." },
    { brand: "La Marzocco", model: "Bottomless Portafilter", tier: "premium", focus: ESP, why: "La Marzocco's own, for the Linea Micra, Mini and GS3." },
    { brand: "MiiR", model: "Coffee Canister", tier: "mid", focus: ALL, why: "Airlock lid pushes out air to keep beans fresh." },
    { brand: "CAFEC", model: "Abaca V60 Filters", tier: "value", focus: FIL, why: "Abaca-fibre papers that drain fast for a sweet, clean cup." },
    { brand: "Hario", model: "V60 Tabbed Filters", tier: "value", focus: FIL, why: "Tabbed papers that are easy to separate and fold." },
    { brand: "CAFEC", model: "T-90 Filters", tier: "value", focus: FIL, why: "Heat-treated papers that bring out sweetness." },
    { brand: "Chemex", model: "Natural Filters", tier: "value", focus: FIL, why: "Unbleached Chemex papers for the same clean cup." },
    { brand: "AeroPress", model: "Paper Filters", tier: "value", focus: FIL, why: "Paper refills made for your AeroPress." },
  ],
};

/**
 * The listing a pick shows by default: the best price a US shopper can actually get (in stock, ships to
 * them, price plus listed shipping). Preference order: new from a US store, then new from a store abroad
 * that ships here (import duties, and electrical gear may be built for 230 V), then refurbished or open box.
 */
export function bestOffer(all: CatalogProduct[], type: EquipmentType): CatalogProduct | undefined {
  const ranked = buyable(all, type).sort((a, b) => totalPrice(a) - totalPrice(b));
  // A less-known store or an unusually low price is never the default while a trusted offer exists.
  return (
    ranked.find((r) => !r.condition && !looksForeign(r) && defaultable(r)) ??
    ranked.find((r) => !r.condition && !looksForeign(r)) ??
    ranked.find((r) => !r.condition) ??
    ranked[0]
  );
}

/** Listings a shopper can buy: sane price, priced in their currency, in stock, ships to them. */
function buyable(all: CatalogProduct[], type: EquipmentType): CatalogProduct[] {
  return all.filter((r) => r.price && isPlausiblePrice(type, r.price) && canBuyHere(r));
}

/**
 * Buyer ratings combined across retailers, weighted by review count, from listings that are
 * clearly this product (not a part or a different model) and pass the price sanity check.
 */
export function combinedRating(all: CatalogProduct[], type: EquipmentType): PickRating | undefined {
  const rated = all.filter((r) => r.rating && r.rating.count > 0 && r.matchScore >= 0.9 && isPlausiblePrice(type, r.price));
  if (!rated.length) return undefined;
  const count = rated.reduce((n, r) => n + r.rating!.count, 0);
  const value = rated.reduce((s, r) => s + r.rating!.value * r.rating!.count, 0) / count;
  return { value: Math.round(value * 10) / 10, count, retailers: rated.length };
}

/**
 * The retailers a shopper can buy this exact product from, one listing per retailer and condition,
 * cheapest delivered price first. Text fields are dropped to keep responses small.
 */
export function offersFor(all: CatalogProduct[], type: EquipmentType): CatalogProduct[] {
  const best = new Map<string, CatalogProduct>();
  for (const r of buyable(all, type)) {
    const key = `${storeHost(r)}|${r.condition ?? "new"}`;
    const prev = best.get(key);
    if (!prev || totalPrice(r) < totalPrice(prev)) best.set(key, r);
  }
  return [...best.values()]
    .map(({ description: _d, features: _f, images: _i, ...lean }) => lean)
    .sort((a, b) => totalPrice(a) - totalPrice(b));
}

const tierOrder: Tier[] = ["value", "mid", "premium"];
const PER_SET = 4;
const CACHE_MS = 6 * 60 * 60 * 1000;
const cache = new Map<string, { at: number; body: PicksResponse }>();

const specTables: Partial<Record<EquipmentType, SpecEntry[]>> = {
  "espresso-machine": machines,
  grinder: grinders,
  scale: scales,
  brewer: brewers,
  kettle: kettles,
  accessory: accessories,
};

/** The spec for a curated pick (every curated pick should have one in specs.ts). */
export function specFor(type: EquipmentType, c: Curated): AnySpec | undefined {
  const table = specTables[type];
  const spec = table ? findSpec(table, c.brand, c.model)?.spec : undefined;
  if (!spec) console.warn(`[picks] no spec for ${c.brand} ${c.model}; add it to src/lib/compat/specs.ts`);
  return spec;
}

/**
 * Picks for one equipment type, matched to the user's setup:
 * 1. evaluate every curated candidate against what they own (specs.ts + evaluate.ts),
 * 2. drop anything that fails a critical check,
 * 3. rank by fit, preferring their budget tier (one step up or down allowed),
 * 4. look the best ones up in Shopify / Channel3 for real photos, prices and links.
 */
export async function getPicks(type: EquipmentType, focus: BrewFocus, tier: Tier, setup: Setup = {}, role?: AccessoryRole): Promise<PicksResponse> {
  const key = JSON.stringify([type, focus, tier, setup, role]);
  // One accessory type: show up to five, so there is real choice.
  const perSet = role ? 5 : PER_SET;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.body;

  const t = tierOrder.indexOf(tier);
  const tierPenalty = (c: Curated) => {
    const d = tierOrder.indexOf(c.tier) - t;
    // One accessory type has only a few picks: show them all, nudged toward the budget.
    if (role) return Math.abs(d) * 5;
    return d === 0 ? 0 : d === 1 ? 12 : d === -1 ? 18 : Infinity; // never jump two budget levels
  };

  const excluded: Array<{ name: string; reason: string }> = [];
  const candidates: Array<{ c: Curated; fit: Fit; rank: number }> = [];
  for (const c of (curated[type] ?? []).filter((c) => c.focus.includes(focus))) {
    const spec = specFor(type, c);
    if (!spec) continue;
    if (role && (spec.kind !== "accessory" || spec.role !== role)) continue;
    const fit = evaluate(spec, setup, focus);
    if (!isCompatible(fit)) {
      const why = fit.checks.find((x) => x.critical && x.status === "fail");
      excluded.push({ name: `${c.brand} ${c.model}`, reason: why?.text ?? "Not compatible." });
      continue;
    }
    const penalty = tierPenalty(c);
    if (penalty === Infinity) continue;
    candidates.push({ c, fit, rank: fit.score - penalty });
  }
  candidates.sort((a, b) => b.rank - a.rank);

  // Look up a few more than we need, since some may not be in the catalogs.
  let incomplete = false;
  const failedBefore = failedLookups();
  const found = await Promise.all(
    candidates.slice(0, perSet + 2).map(async ({ c, fit }) => {
      const { results: raw, providers } = await searchCatalog(c.brand, c.model, undefined, 8);
      if (Object.values(providers).includes("error")) incomplete = true;
      // Only listings that really are this product (not parts, sibling models or rentals).
      // Each pointed at the variant to order (the size that fits), dropping stores without it.
      const results = await withVariants(listingsFor(c.brand, c.model, type, raw), fit.want);
      const best = bestOffer(results, type);
      if (!best) return null; // nobody it can be bought from
      // Listings are all verified as this model, so borrow a photo if the cheapest one has none.
      const imageUrl = best.imageUrl ?? results.find((r) => r.imageUrl)?.imageUrl;
      const verdict = verdicts[`${c.brand} ${c.model}`];
      if (!verdict) console.warn(`[picks] no verdict for ${c.brand} ${c.model}; add one to server/verdicts.ts`);
      const rating = combinedRating(results, type);
      const offers = offersFor(results, type);
      const lean = offers.find((o) => o.id === best.id && o.source === best.source && o.url === best.url) ?? best;
      const product = imageUrl && !lean.imageUrl ? { ...lean, imageUrl } : lean;
      const pick: Pick = { brand: c.brand, model: c.model, tier: c.tier, why: c.why, product, fit };
      if (offers.length > 1) pick.offers = offers;
      if (verdict) pick.verdict = verdict;
      if (rating) pick.rating = rating;
      return pick;
    }),
  );

  if (failedLookups() !== failedBefore) incomplete = true;

  const picks = found.filter((p): p is Pick => p !== null).slice(0, perSet);
  const body: PicksResponse = { type, focus, tier, picks, summary: { ...summarize(type, setup, focus), excluded } };
  // Nothing to show only because the stores couldn't be reached: an error (with "Try again"), not "no picks".
  if (!picks.length && incomplete) throw new Error(`no ${role ?? type} picks: catalog lookups failed`);
  if (picks.length && !incomplete) cache.set(key, { at: Date.now(), body });
  return body;
}

/**
 * The listing to order for one model, pointed at the variant that fits (want): from the same seller
 * when it sells that variant, else the best offer. Used by the cart to fix sizes when the user's gear
 * changes, or for items added before sizes were tracked. Undefined when nobody sells that variant.
 */
export async function orderFor(type: EquipmentType, brand: string, model: string, want: Want | undefined, seller?: string): Promise<CatalogProduct | undefined> {
  const { results } = await searchCatalog(brand, model, undefined, 8);
  const listings = await withVariants(listingsFor(brand, model, type, results), want);
  const offers = offersFor(listings, type);
  const same = seller ? offers.find((o) => o.seller === seller && !o.condition) : undefined;
  const pick = same ?? bestOffer(listings, type);
  if (!pick) return undefined;
  return offers.find((o) => o.id === pick.id && o.url === pick.url) ?? pick;
}
