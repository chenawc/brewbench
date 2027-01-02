# Baseline tests

Run these before a launch or any big update. They check that the site works and that its
recommendations are right for a wide range of shoppers, and they flag anything that looks wrong.

```bash
npm run baseline
```

That builds the site, starts it locally (port 8790), runs every suite, stops it, and writes a report
to `tests/baseline/reports/baseline-<date-time>.md` (plus a `.json` copy). It exits with code 1 if
anything **blocking** was found, so it can gate a deploy.

Test the deployed site instead (no build, no local server; skips the build, audit and sizes suites):

```bash
npm run baseline -- --url https://brewbench.coffee
```

Other options:

```bash
npm run baseline -- --only scenarios --scenarios gaggia,dedica
```

```bash
npm run baseline -- --no-browser
```

`--only` takes any of `build, audit, sizes, api, scenarios, kits, browser`. `--port` changes the local port.

## What it checks

| Suite | What |
|---|---|
| build | Type checks and the production build (`npm run build`). |
| audit | The catalog audit (`audit/run.ts`): coverage of the market and quality of picks. |
| sizes | With the network replaced by a stand-in: when a store's catalog can't be reached, tampers, puck screens, funnels, baskets, portafilters, pitchers and grinder voltages never link to the wrong version. |
| api | Health, error handling (bad input gives 400, never 500), catalog search, the cart's variant lookup, the built site (every page, deep links, scripts) and that no file outside the site can be read. |
| scenarios | 43 equipment setups (`scenarios.ts`): from nothing, entry and prosumer espresso, bean-to-cup and combination machines, unrecognised gear, every kind of filter brewer, both, an owned grinder deciding what else fits, and gear in the cart. For each, the exact requests Explore gear makes: every set and accessory type, plus the other budgets for the main item. |
| kits | For each scenario, the kits the Kits page asks for, and a kit to a budget. |
| browser | In headless Chrome, with a throwaway profile: every page renders without script errors or failed requests; adding equipment through the form; Explore picks load on every tab and "Add to cart" works; the cart opens; kits load and "Add whole kit" works; no sideways scrolling at phone width. |

Each pick and kit item is checked by `rules.ts`, written separately from the app's own
compatibility code so a bug there can't hide itself:

- **Fit:** basket size, the size the link opens, portafilter mount, single-wall baskets, paper
  filter type and size, grinder fineness, scale width and room under the spout, gooseneck kettles,
  bean-to-cup machines, steam wands, no second grinder, nothing the shopper already owns or has in
  the cart.
- **Against the shopper's grinder:** espresso machines it can't feed (filter-only, or
  pressurized-only with single-wall baskets), grind-and-brew machines when it already grinds for
  filter, brewers it can't grind for.
- **Warnings that must be shown:** a kettle too small for a full brew, a grinder that can't do both
  espresso and filter (or loses its setting switching) for someone who brews both, and a scale too
  slow for espresso. A slow scale ranked above faster ones is notable.
- **Listing:** https link, a USD price, ships to the US, available, not a suspect store, never a
  less-known store, unusually low price, used item or store abroad by default when a better option
  exists, and prices far from the usual street price.
- **Sets and kits:** no empty or duplicate sets, kits add up, are in price order, aren't repeated,
  and a budget kit stays in budget. Slow responses are flagged too.

## Reading the report

- **Blocking:** wrong or broken for shoppers. Fix before launch.
- **Notable:** worth a look: thin choice, a caution pick ranked first, odd prices, slow pages,
  sideways scrolling.
- **Info:** context, such as Shopify running without an API key.

"Since the last run" lists new and fixed findings compared with the previous report, so
unexpected changes stand out.

## Keeping it useful

- Add a scenario to `scenarios.ts` whenever you fix a bug or support new gear; `expect` adds checks
  for that scenario.
- The scenarios call the real store catalogs. The first run after a cold start is slow; later runs use
  the server's cache. With Channel3 on, uncached searches use credits.
- Reports are local files and aren't committed (`tests/baseline/reports/` is in `.gitignore`). Keep the
  ones you want as a record of each launch.
