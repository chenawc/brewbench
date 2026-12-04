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
  pages/        Home, Styleguide
  data/         products.ts (placeholder catalogue, fictional brands)
  types/        product.ts
  lib/          cn, format, viz helpers
  hooks/        useLocalStorage, useCatalogMatches
server/
  index.ts      API server: /api/catalog/search, /api/picks?type=&focus=&tier=
  picks.ts      curated picks per type, budget and brew style
  catalog.ts    shared search + daily cache
  providers/    shopify.ts, channel3.ts
  match.ts      match scoring + de-duplication
```
