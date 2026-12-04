# Compatibility rules

How Explore gear checks a pick against what the user owns. Code: `src/lib/compat/`
(`specs.ts` = spec database, `resolve.ts` = owned gear → specs, `evaluate.ts` = rules + summaries).

**Critical** checks must pass for the pick to work; a fail removes it (listed under "Left out").
**Preferences / splurges** only affect ranking and are shown as "Splurge-worthy".
Unknown owned gear falls back to the most demanding assumption and is marked *assumed*.

## Espresso machine → grinder
| Dimension | Type | Rule |
|---|---|---|
| Espresso fineness vs basket | Critical | Single-wall (non-pressurized) baskets need an espresso-capable grinder; filter-only fails, "basic" espresso warns. Pressurized baskets accept any espresso-range grinder. Machines shipping with both: precise/basic pass, pressurized-only warns. |
| Adjustment precision | Critical for single-wall, splurge otherwise | Stepless or micro-step passes; coarse fixed steps warn. |
| Built-in grinder | Info | Machine has one → separate grinder is an upgrade, not essential. |
| Espresso + filter range | Critical when the user also brews filter | Must cover both and switch without losing the espresso setting. |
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
| Timer / auto-start, water resistance, app | Preference | Splurges. |

## Espresso machine → accessories
| Dimension | Type | Rule |
|---|---|---|
| Basket diameter | Critical | Tampers, puck screens, funnels, baskets must match; we name the exact size to order (e.g. 58 mm basket → 58.5 mm tamper, 54 mm Breville → 53.3 mm). |
| Portafilter mount | Critical | Bottomless portafilters must fit the group family (E61, Breville 54, La Marzocco…), not just diameter. |
| Steam wand | Critical | Milk pitchers need one. |
| Pressurized vs single-wall | Preference | Tamping/distribution tools matter less with pressurized baskets. |
| What came in the box | Preference | Basic included tamper → upgrade is worthwhile; metal tamper → optional. |

## Brewer ↔ grinder / kettle / filters
| Dimension | Type | Rule |
|---|---|---|
| Grinder does filter | Critical | Espresso-only grinders fail; non-switch-friendly grinders warn if also used for espresso. |
| Gooseneck spout | Critical for pour-over | Immersion and batch brewers don't need one. |
| Kettle capacity | Critical (warn) | ≥ brew volume + ~100 ml for rinsing the filter. |
| Paper filter fit | Critical | V60 / Kalita 185 / Chemex papers must match the brewer. |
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
