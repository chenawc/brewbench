# Brewbench

A friendly guide for shopping coffee equipment. React + TypeScript + Vite + Tailwind CSS v4, with Recharts for visualizations.

```bash
npm install
cp .env.example .env   # add CHANNEL3_API_KEY
npm run dev            # web on :5173, API on :8787 (Vite proxies /api)
```

## Product catalogs

When someone adds equipment, `server/` searches **Shopify Global Catalog** (no key needed for development)
and **Channel3** (needs `CHANNEL3_API_KEY`) for brand + model, scores the matches (`server/match.ts`),
and the add form offers them as "Is it one of these?". The chosen product (title, image, price, URL,
source) is saved on the item; otherwise it's saved as a custom entry.

**Explore gear** shows a set of picks for each equipment type the user doesn't own. `src/lib/recommend.ts`
works out their brew focus (espresso / filter / both) and budget tier from what they own; `server/picks.ts`
holds a curated list of well-regarded models, each looked up live in the catalogs for a real photo, price and link.
Lookups are throttled (Shopify's keyless limits are low) and cached for a day in `server/.cache/`.

**Cart** (`src/hooks/useCart.tsx`, saved in the browser): picks can be added from Explore gear. Recommendations treat
cart items like owned gear, so sets, essentials and compatibility update as items are added or removed; a set already
covered by the cart stays visible with "Swap in" alternatives. `src/lib/cartCheck.ts` checks each cart item against
everything else (e.g. a combo machine next to a grinder, a 58 mm basket for a 54 mm machine). The cart icon (top right)
opens a drawer with a setup check, buy links per seller, spend by category and subtotal; checkout happens on each seller's site.

**Recommended kits** (`/kits`, `server/kits.ts`): complete setups at up to five budgets (Starter, Grinder-first,
Sweet spot, Enthusiast, No compromises; an all-in-one when a combo machine covers the grinder), built around the
user's gear for espresso, filter or both. Slots are filled in dependency order (machine → grinder → brewer → kettle →
scale → accessories), each candidate checked against owned gear plus the kit so far, then every item re-checked
against the whole kit. Kits with the same main gear are merged. Add a whole kit or ticked items to the cart; items
replace same-type cart items.

**Compatibility** (`src/lib/compat/`): every pick and kit item is checked against the user's gear: basket and
accessory sizes, portafilter mounts, single-wall baskets, paper filter type and size, grinder fineness, scale fit and
room under the spout, kettles and more. The full rule list is in [docs/compatibility.md](docs/compatibility.md).

**Store trust** (`src/lib/storeTrust.ts`): suspect stores are hidden; less-known stores and unusually low prices are
tagged and never chosen as the default listing.

## Testing

```bash
npm run baseline
```

Run before a launch or major update. It builds the site, starts it locally, and checks the build, the catalog
audit, the API, 43 equipment scenarios (every Explore set, accessory type and kit, checked by compatibility rules
written separately from the app's), and the main pages and flows in headless Chrome. It writes a report to
`tests/baseline/reports/` and exits with an error if anything is blocking. After deploying, test the live site:

```bash
npm run baseline -- --url https://brewbench.coffee
```

Options, suites and how to add scenarios: [tests/baseline/README.md](tests/baseline/README.md). The catalog audit
on its own: `node --env-file-if-exists=.env audit/run.ts`.

## Analytics

Google Analytics is on every page (the tag is in `index.html`). Every event and what it sends is listed in
[docs/analytics.md](docs/analytics.md).

## Deploying

The site is one Railway service; every push to `main` redeploys
[brewbench.coffee](https://brewbench.coffee). Keys (`SHOPIFY_CLIENT_ID`,
`SHOPIFY_CLIENT_SECRET`, `SHOPIFY_UCP_PROFILE_URL`, `CHANNEL3_API_KEY`) are optional and set in Railway, or in `.env`
locally.

- Design rules: [DESIGN.md](DESIGN.md)
- Live style guide: http://localhost:5173/styleguide

## Structure

```
src/
  styles/       tokens.css (all design tokens) · globals.css (Tailwind + base styles)
  config/       site.ts (name, tagline, nav)
  components/
    ui/         Button, Card, Chip, Badge
    viz/        SpecMeter, FlavorRadar, CompareBars, BudgetDonut, PriceRange
    layout/     Header, Footer, Layout
    ProductCard.tsx
  pages/        Landing, MyEquipment, Explore, Kits, Videos, Inventory, Styleguide, NotFound
  data/         products.ts (placeholder catalogue, fictional brands)
  types/        product.ts
  lib/          cn, format, viz helpers
  hooks/        useLocalStorage, useCatalogMatches
  lib/compat/   compatibility specs and rules
server/
  index.ts      API server: /api/catalog/search, /api/picks?type=&focus=&tier=
  picks.ts      curated picks per type, budget and brew style
  catalog.ts    shared search + daily cache
  providers/    shopify.ts, channel3.ts
  match.ts      match scoring + de-duplication
audit/          catalog and recommendation audit
tests/baseline/ baseline tests (npm run baseline)
```
