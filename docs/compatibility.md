# Compatibility rules

How Explore gear checks a pick against what the user owns. Code: `src/lib/compat/`
(`specs.ts` = spec database, `resolve.ts` = owned gear → specs, `evaluate.ts` = rules + summaries).

**Critical** checks must pass for the pick to work; a fail removes it (listed under "Left out").
**Preferences / splurges** only affect ranking and are shown as "Splurge-worthy".
Unknown owned gear falls back to the most demanding assumption and is marked *assumed*.

The baseline tests (`npm run baseline`, see `tests/baseline/README.md`) check every pick against an independent
copy of the critical rules here, across 43 equipment scenarios. When you add or change a rule, add it to
`tests/baseline/rules.ts` too, with a scenario that exercises it.

## Espresso machine → grinder
| Dimension | Type | Rule |
|---|---|---|
| Espresso fineness vs basket | Critical | Single-wall (non-pressurized) baskets need an espresso-capable grinder; filter-only fails, "basic" espresso warns. Pressurized baskets accept any espresso-range grinder. Machines shipping with both: precise/basic pass, pressurized-only warns. |
| Adjustment precision | Critical for single-wall, splurge otherwise | Stepless or micro-step passes; coarse fixed steps warn. |
| Built-in grinder | Info | Machine has one → separate grinder is an upgrade, not essential. |
| Espresso + filter range | Critical when the user brews both | Must cover both and switch without losing the espresso setting. Espresso-only or filter-only grinders warn (a second grinder is needed); so do grinders that lose their setting when switching. Applies with an owned portafilter machine, or with no machine yet when the user brews both. |
| Matched to machine class | Preference | Prosumer/commercial machine + basic grinder ranks lower. |
| Burr geometry | Preference (not compatibility) | No machine requires conical or flat; conical = body/milk drinks, flat = clarity/light roasts. |
| Single-dose & retention | Preference | Easy bean switching. |
| Height under cabinets | Preference | > ~40 cm may not fit under ~45 cm clearance. |
| Motor duty / effort | Preference | Home vs commercial-grade motor; hand grinders = 30–60 s cranking per espresso dose. |

## Grinder → espresso machine
| Dimension | Type | Rule |
|---|---|---|
| What the grinder can feed | Critical | Filter-only grinder → only machines with a built-in grinder; pressurized-only grinder → machines with pressurized baskets (warn) or built-in grinder. |
| Basket type & size | Info | Explains the learning curve and which accessories fit. |
| Owned scale on drip tray | Preference | Compact trays fit ≈ ≤ 110 mm scales. |
| Steam / flow control | Preference | Auto vs manual milk; flow control is a splurge. |

## Espresso machine → scale
| Fits drip tray | Critical (warn) | Compact tray ≈ ≤ 110 mm, standard ≈ ≤ 160 mm. |
|---|---|---|
| Fast response | Critical (warn) | Needed to track a ~30 s shot. |
| Room under the spout | Critical | Machines with little room (`cupRoomMm`: Bambino/Bambino Plus 80, Gaggia Classic Pro 80, Dedica 75, Silvia 85 mm, approximate) minus the scale's thickness (`heightMm`) must leave room for a cup: under 55 mm fails, under 65 mm warns "only a short espresso cup". Shown as a non-critical note when shopping machines with a scale already owned. |
| Timer / auto-start, water resistance, app | Preference | Splurges. |

## Espresso machine → accessories
| Dimension | Type | Rule |
|---|---|---|
| Basket diameter | Critical | Tampers, puck screens, funnels, baskets must match; we name the exact size to order (e.g. 58 mm basket → 58.5 mm tamper, 54 mm Breville → 53.3 mm). |
| Portafilter mount | Critical | Bottomless portafilters must fit the machine's mount, not just its diameter. Mounts: E61, Breville 54 mm, Breville 58 mm, Gaggia, Rancilio, La Marzocco, De'Longhi Dedica (51 mm, 3 ears), De'Longhi La Specialista, Profitec Go / Move, `other` (own mount, nothing third-party fits) and `unknown`. |
| Mount variant to order | Critical | One diameter comes in several mounts, so the store's variant must name the machine's mount ("58mm Fits Gaggia", not "58mm Fits E61"). A variant naming another mount never counts; a listing whose title names only another mount is dropped; a listing naming no mount is kept with "Choose the Gaggia mount on the store's page". Code: `src/lib/compat/mounts.ts`, `planOrder` in `src/lib/variants.ts`. |
| Unknown mount | Critical (warn) | A machine we don't recognise is guessed from its brand (Rocket, ECM, Lelit, Quick Mill, Expobar, Diletta… → E61; Breville → 54/58 by basket; Gaggia, Rancilio, La Marzocco; Profitec Go/Move) and the check warns "we assumed". With no guess, only portafilters sold in many mounts (Normcore, IKAPE) are shown, with a warning and the mount left for the shopper to choose; brand-only ones are left out. The equipment form asks for the mount (optional). |
| Single-wall basket for a bottomless portafilter | Critical | It needs a single-wall basket and an espresso grinder. Pressurized-only machines (Dedica) warn "use a single-wall basket"; an owned grinder that can't grind for single-wall baskets fails. |
| Steam wand | Critical | Milk pitchers need one. |
| Basket depth | Minor (warn/info) | Breville portafilters need the Breville-style version of a precision basket (warns unless the variant we order is it); otherwise a note that 20 g+ baskets can sit low and 18 g fits nearly all. |
| Funnel on the portafilter | Minor (info) | Check it sits inside the basket rim, or it may catch on the portafilter ears. |
| Puck screen headroom | Minor (info) | Adds ~1.7 mm: use about a gram less coffee if it touches the shower screen. |
| Grinder's portafilter holder | Minor (info) | Electric grinders with a non-58 mm machine: check the holder takes the portafilter; a dosing cup works with any. |
| Pressurized vs single-wall | Preference | Tamping/distribution tools matter less with pressurized baskets. |
| What came in the box | Preference | Basic included tamper → upgrade is worthwhile; metal tamper → optional. |

## Brewer ↔ grinder / kettle / filters
| Dimension | Type | Rule |
|---|---|---|
| Grinder does filter | Critical | Espresso-only grinders fail; non-switch-friendly grinders warn if also used for espresso. |
| Gooseneck spout | Critical for pour-over | Immersion and batch brewers don't need one. |
| Kettle capacity | Critical (warn) | ≥ brew volume + ~100 ml for rinsing the filter. |
| Paper filter fit | Critical | V60 / Kalita Wave / Chemex papers must match the brewer. |
| Paper filter size | Critical | Within a type the size must match too: V60 01/02/03, Kalita Wave 155/185, Chemex 3-cup vs 6-cup and larger, drip machines 8–12 cup basket vs #4 cone. The store's variant (or title) must name it ("02", "VCF-02", "1-4 cups", CAFEC "Cup4"); a listing naming only another size is dropped. Unknown size (a plain "V60") warns and leaves the size to the shopper; the equipment form asks "Filter size". Code: `src/lib/compat/filters.ts`. |
| Hand grinder load | Minor (warn) | Holds ~35 g: a brew needing more (Chemex, big batches) takes two loads. |
| Scale capacity | Minor (warn) | Brewer + carafe + water (brew volume + ~600 g) over the scale's maximum. |
| Temperature control, electric vs stovetop | Preference | Splurge / info. |

## Combination machines
Spec database (`specs.ts`) marks every combination: `builtInGrinder`, `format: "super-automatic"` (bean-to-cup, no portafilter),
`alsoBrews` (espresso + drip, e.g. Ninja Luxe Café) and grind-and-brew drip machines (`BrewerSpec.builtInGrinder`, burr or blade).

Covered: portafilter machines with grinder (Breville Barista Express/Impress/Pro/Touch/Touch Impress, Oracle/Touch/Jet/Dual Boiler;
De'Longhi La Specialista Arte/Arte Evo/Maestro/Prestigio/Opera/Touch; KitchenAid KES6551; Smeg EGF03; Calphalon Temp iQ with grinder;
budget Gevi/AMZCHEF/Casabrews), three-in-one Ninja Luxe Café / Premier, bean-to-cup (Philips/Saeco, De'Longhi Magnifica/Dinamica/
Eletta/Rivelia/PrimaDonna, Jura, Gaggia Magenta/Cadorna/Anima/Accademia/Velasca, Miele CM, Siemens EQ, Bosch VeroCafe, Melitta,
KitchenAid KF, Terra Kaffe, Smeg BCC) and grind-and-brew (Breville Grind Control, Cuisinart Grind & Brew, Gevi, De'Longhi TrueBrew,
Melitta Aroma Fresh, Philips Grind & Brew, Capresso CoffeeTeam, Black+Decker Mill & Brew).

| Situation | Rule |
|---|---|
| Owns an espresso-capable grinder → espresso machines | Combination and bean-to-cup machines **left out** (critical "No doubling up"). |
| Owns a pressurized-only or filter-only grinder → espresso machines | Combination machines kept (the built-in grinder fills a real gap). |
| Owns a grinder that does filter → brewers | Grind-and-brew machines **left out**. |
| Owns a drip-capable combo (Ninja Luxe) → brewers | Other drip machines **left out**; pour-over/immersion kept. Brewer set is optional. |
| Owns a portafilter combo → grinders | Grinder set optional ("upgrade over the built-in grinder"). |
| Owns bean-to-cup → grinders | Set hidden (can't feed it); shown for filter only if they have filter gear. |
| Owns bean-to-cup → accessories | Portafilter tools left out; milk and storage only. Scale optional. |
| Owns grind-and-brew → grinders | Optional upgrade (blade-grinder models flagged as a big step up). Kettle covered (heats own water). |

Explore shows an "Already covered" line naming which owned machine does which job.

## Essentials (Explore tabs)
Grinder (unless the machine has one built in and the user doesn't brew filter) · scale for espresso and pour-over ·
accessories for single-wall espresso when only a basic tamper was included · kettle for pour-over · brewer if they have filter gear but nothing to brew in.

Spec values are approximate; correct them in `specs.ts`.

## Later
- Makers' own portafilters that are often out of stock (Lelit for the Elizabeth, Profitec spares): show them when a trusted US store has them. Until then the Lelit Elizabeth (Lelit 58 mm mount), Flair 58, Cafelat Robot, Decent DE1 and the combination machines get no bottomless portafilter.
