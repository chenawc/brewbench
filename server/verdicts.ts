/**
 * Our one-line take on each curated pick: what it does best, then its main trade-off.
 * Keyed by "Brand Model" exactly as in picks.ts. Keep each under ~110 characters, keep the
 * trade-off honest, and update when a model changes.
 */
export const verdicts: Record<string, string> = {
  // Espresso machines
  "Breville Bambino Plus": "The easiest way into milk drinks, but its 54 mm baskets and small tank limit how far you can grow.",
  "Gaggia Classic Pro": "Simple, repairable and endlessly moddable, but no temperature control out of the box.",
  "Breville Barista Express": "Everything in one box at a fair price; the built-in grinder is the weak link once you get serious.",
  "Breville Barista Pro": "Quicker and more precise than the Express, but you're still tied to its built-in grinder.",
  "Breville Oracle Jet": "Automates the fiddly steps with café-size baskets; expensive, and a lot of machine to maintain.",
  "De'Longhi La Specialista Arte": "Guided all-in-one with a tamping lever; less fine grind control than a separate grinder.",
  "Ninja Luxe Café": "Remarkably versatile for the price; a jack of all trades, so espresso purists may outgrow it.",
  "Philips 3200 LatteGo": "Push-button lattes and an easy-clean milk jug; good coffee, not café-level.",
  "De'Longhi Dinamica Plus": "Polished one-touch drinks with app control; pricier than simpler bean-to-cup machines.",
  "Jura E8": "Reliable, hands-off and consistent; you pay a premium and give up control over the shot.",
  "Profitec Go": "Excellent temperature stability in a compact body; single boiler, so you wait between shot and steam.",
  "Rancilio Silvia": "Built like a tank with strong steam; no temperature control, so good shots take technique.",
  "Breville Dual Boiler": "Brew and steam at once with precise temperature; heavy, and fewer shops repair it.",
  "Lelit Bianca": "Flow control lets you shape every shot; big, complex, with a real learning curve.",
  "La Marzocco Linea Micra": "Café-grade steam and stability; expensive, and overkill unless you make lots of milk drinks.",

  // Grinders
  "Baratza Encore ESP": "The most affordable real espresso grinder; less precise than step-up grinders as you improve.",
  "Baratza Encore": "Dependable and easy to repair; can't grind fine enough for espresso.",
  "Timemore C3": "Great filter grind for the money; hand grinding gets tiring for several cups a day.",
  "1Zpresso J-Ultra": "Espresso precision for much less than an electric; each dose takes about a minute by hand.",
  "Turin DF54": "Single-dose flat burrs at a low price; build and finish feel budget.",
  "Eureka Mignon Specialita": "Quiet, quick and precise; holds a little coffee between doses, so best with one bean at a time.",
  "Niche Zero": "Near-zero retention and easy bean swaps; conical burrs give a richer, less clear cup than flat.",
  "Fellow Ode Gen 2": "Clean, sweet filter coffee and a quiet motor; not designed for espresso.",
  "Comandante C40": "Superb filter grind and built to last decades; slow going for espresso by hand.",
  "Baratza Virtuoso+": "Faster and more consistent than the Encore; still a filter-first grinder.",
  "Lagom P64": "Exceptional build with swappable burrs; premium price, and you pick burrs for your style.",
  "Mazzer Philos": "Very clear, nuanced espresso from big flat burrs; large, heavy and expensive.",

  // Brewers
  "Hario V60": "Clean, bright cups for very little money; takes practice to pour consistently.",
  "AeroPress Original": "Forgiving, fast and almost unbreakable; makes one cup at a time.",
  "Kalita Wave": "More forgiving than a cone; needs its own wave filters.",
  "Chemex Classic": "Several clean cups at once; the filters cost more and the glass needs care.",
  "Cuisinart Burr Grind & Brew": "A fresh-ground pot on a timer; the built-in grinder is basic and needs regular cleaning.",
  "Breville Grind Control": "Adjustable grind and strength in one machine; bulky, and the grinder needs cleaning.",
  "OXO Brew 9 Cup": "Certified batch brew at a fair price; mostly plastic, with a large footprint.",
  "Moccamaster KBGV Select": "Hand-built, repairable and long-lasting; few programmable features.",
  "Fellow Aiden": "Precise, programmable brewing from one cup to a batch; premium price for a drip machine.",

  // Kettles
  "Hario Buono": "Classic pouring control; no temperature setting, so precision needs a thermometer.",
  "Fellow Stagg EKG": "Exact temperature and a beautiful pour; its 0.9 L capacity is small for big batches.",
  "Brewista Artisan": "Precise temperature hold for less; feels less premium than the Fellow.",
  "Fellow Stagg EKG Pro": "Adds scheduling and finer control; most people won't use the extras.",

  // Scales
  "Hario Drip Scale": "Weighs and times reliably for pour-over; too slow and big for espresso.",
  "Timemore Black Mirror Basic": "Fast, accurate and slim for the price; no-frills, without brew-tracking features.",
  "Timemore Black Mirror Nano": "Fits under the cup on any drip tray; its small platform is awkward for pour-over.",
  "Felicita Arc": "Quick and compact for dialling in shots; less suited to large pour-over brewers.",
  "Acaia Pearl": "Beautifully made with brew-tracking modes; expensive for a scale.",
  "Acaia Lunar": "The café standard: water-resistant and very responsive, at a premium price.",

  // Accessories
  "Normcore Tamper": "Spring-loaded for the same pressure every time; be sure to pick your basket size.",
  "Normcore WDT Tool": "Cheap, and makes a real difference to even shots; adds a step to every shot.",
  "Rhino Milk Pitcher": "A good spout makes latte art easier; size it to your usual drink.",
  "Normcore Puck Screen": "More even water and a cleaner group head; one more piece to rinse.",
  "Normcore Dosing Funnel": "No more grounds on the counter; must match your basket size.",
  "VST Precision Basket": "Precisely made holes for sweeter, more even shots; less forgiving than stock baskets.",
  "Normcore Bottomless Portafilter": "Shows exactly what's going wrong; messy until your technique improves.",
  "Fellow Atmos": "Vacuum seal keeps beans fresh longer; needs a few twists every time you close it.",
  "Airscape Coffee Canister": "Simple, effective freshness; takes a moment to press the lid down each time.",
  "Hario V60 Paper Filters": "The right fit for a V60; paper choice changes the taste, so stick with one.",
  "Kalita Wave 185 Filters": "Needed for the Wave 185; less widely stocked than V60 papers.",
  "Chemex Bonded Filters": "Give the Chemex its clean cup; pricier than standard papers.",

  // ---- Added from the Dec 2026 audit ----
  // Espresso machines
  "Breville Bambino": "Tiny, quick and affordable; manual steaming takes practice and the 54 mm baskets limit upgrades.",
  "Breville Barista Express Impress": "Takes the guesswork out of dosing and tamping; costs more than the Express for the same grinder.",
  "Breville Barista Touch": "Touchscreen drinks and auto-textured milk; the built-in grinder limits you as you improve.",
  "De'Longhi Dedica Duo": "Slim, cheap and forgiving; pressurized baskets cap how good shots can get.",
  "Flair 58": "Café-quality shots and total control for little money; no steam, and every shot is hands-on.",
  "Cafelat Robot": "Simple, near-indestructible lever that pulls great shots; no steam wand, and it's manual work.",
  "De'Longhi Magnifica Evo": "Reliable push-button espresso; you froth milk yourself, and flavour isn't café-level.",
  "Philips 5500 LatteGo": "More drinks and user profiles with easy milk cleaning; pricier than the 3200 for similar coffee.",
  "De'Longhi Eletta Explore": "Hot and cold milk drinks at a touch; expensive, and still not as good as a skilled barista.",
  "Lelit Mara X": "Compact, smart and fast to heat; a heat exchanger, so you can't fine-tune brew temperature.",
  "Rocket Appartamento": "Gorgeous E61 machine in a small footprint; no temperature control and a small drip tray.",
  "Diletta Bello+": "PID and E61 for less than rivals; plainer finish and smaller tank than pricier machines.",
  "Lelit Elizabeth": "Dual boiler in a compact body; plastic-heavy build and a non-standard group head.",
  "Rancilio Silvia Pro X": "Dual boilers and PID in the Silvia's tough body; plain looks and slower warm-up than some.",
  "Profitec Move": "Quick-heating dual boiler with a quiet pump; a newer model with less long-term track record.",
  "Profitec Pro 600": "Proven, serviceable E61 dual boiler; slow to heat up like most E61 machines.",
  "Rocket R58 Cinquantotto": "Dual boiler E61 with lovely finish; you pay for the Rocket name.",
  "ECM Synchronika": "Superb build and steam; big, heavy and slow to heat up.",
  "Decent DE1": "Unmatched shot control and data; tablet-driven and more lab than kitchen appliance.",
  "La Marzocco Linea Mini": "Café power and reliability at home; very expensive and large.",
  "La Marzocco GS3": "Commercial temperature stability for perfectionists; one of the priciest home machines you can buy.",

  // Grinders
  "OXO Conical Burr Grinder": "A real burr grinder for drip at a low price; can't grind for espresso.",
  "1Zpresso Q Air": "Small, cheap and much better than blade grinders; slow and tiring for big batches.",
  "Kingrinder K6": "Fine adjustment for espresso or filter on a budget; hand grinding each dose takes effort.",
  "1Zpresso JX-Pro": "Handles espresso and filter by hand; slower than an electric for daily shots.",
  "1Zpresso K-Ultra": "Superb clarity for filter by hand; espresso is possible but hard work.",
  "Breville Smart Grinder Pro": "Easy and affordable with a dose timer; less consistent than dedicated espresso grinders.",
  "Fellow Opus": "Versatile and compact from espresso to cold brew; espresso adjustment is coarser than step-up grinders.",
  "Baratza Encore ESP Pro": "A steadier, finer Encore ESP for espresso; still an entry-level conical grinder.",
  "Baratza Sette 270": "Fast and fine for espresso with almost no retention; loud, and not great for filter.",
  "Eureka Mignon Silenzio": "Quiet, stepless espresso grinding for less; holds more coffee than single-dose designs.",
  "Turin DF64": "Single-dose 64 mm flat burrs at a bargain price; quality control varies between units.",
  "Timemore Sculptor 064S": "Premium-feeling single-doser with clear results; less widely sold and serviced.",
  "Turin DF83V": "Big flat burrs and variable speed for the money; tall, heavy and needs tinkering.",
  "Niche Duo": "Easy single dosing with large flat burrs; pricier than the Zero and less forgiving for espresso.",
  "Mahlkönig X54": "Café-brand build with handy presets; costs more than similar grinders.",
  "Mahlkönig X64 SD": "Single-dose 64 mm flat burrs with commercial build; premium price for home use.",
  "Zerno Z1": "Very low retention and lovely design; premium price and long waits for some versions.",
  "Lagom P100": "Huge burrs for exceptional clarity; very expensive and large.",
  "Weber Workshops EG-1": "Exceptionally precise and well made; costs as much as a high-end espresso machine.",
  "Mahlkönig EK43": "The filter benchmark used in cafés; huge, loud and overkill for most homes.",

  // Brewers
  "AeroPress Go": "Everything for travel packed in one mug; slightly smaller capacity than the Original.",
  "Origami Dripper": "Flexible with cone or flat filters; ceramic versions are fragile.",
  "Hario Switch": "Easy, repeatable immersion cups; less bright than a skilled V60 pour.",
  "Clever Dripper": "Forgiving immersion with a clean finish; plastic body, and it needs its own size of filter.",
  "Fellow Stagg X": "Keeps the brew hot and even; needs its own filter papers.",
  "Bodum Chambord": "Rich, full-bodied coffee with no papers; leaves sediment in the cup.",
  "Espro P7": "Much cleaner than a standard French press; costs several times as much.",
  "Bonavita 8-Cup": "Simple, certified drip brewing; few features and no programming.",
  "OXO Brew 8 Cup": "Certified drip in a small footprint; limited settings.",
  "Breville Precision Brewer": "Highly adjustable drip with pour-over and cold-brew modes; big and complicated for simple drip.",
  "Moccamaster KBT": "Moccamaster quality with a thermal carafe; pricey, and no programmable timer.",
  "Ratio Six": "Beautiful and certified, with a built-in bloom; expensive for a basic feature set.",
  "Ratio Eight": "Pour-over quality from a design-piece brewer; very expensive for drip.",

  // Kettles
  "Cosori Gooseneck Kettle": "Temperature control on a budget; build and pour aren't as refined as pricier kettles.",
  "Bonavita Variable Temperature Kettle": "Set and hold temperature for less; plain design and a less precise spout.",
  "OXO Adjustable Temperature Kettle": "Accurate temperature with a comfortable pour; bulkier base than some.",

  // Scales
  "Fellow Tally Pro": "Big platform and guided pour-over modes; too large and slow for espresso.",
  "Acaia Pearl S": "Premium build with espresso and pour-over modes; expensive, and not water-resistant.",

  // Accessories
  "IMS Precision Basket": "More even extraction than stock baskets; needs a finer grind and a matching basket size.",
};
