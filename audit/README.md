# Catalog & recommendation audit

A repeatable, read-only check of whether our curated catalog covers the market (**recall**) and whether the picks we show are compatible and well regarded (**precision**). It does not change the app, and it doesn't call Shopify or Channel3.

```bash
node audit/run.ts
```

```bash
node audit/run.ts --brands "Rocket,Decent"
```

The first command runs the full audit. The second also traces why specific brands do or don't appear.

The audit writes `audit/reports/audit-<date>.md` and prints a pass/fail summary. It exits with code 1 if any threshold fails, so CI can run it.

## How it works

- **Reference.** [`market-reference.ts`](market-reference.ts) is an editorial list of notable models, built independently of our catalog providers. It gives each model a reputation (★–★★★), a typical price and a few known specs. Update it when the market changes; this is the part that keeps the audit honest.

- **Recall** measures:
  - the share of ★★★ and ★★+ market models we curate
  - the share of expected brands we carry
  - how many options each type × budget × brew-style cell has (choice depth)
  - which market models our spec database recognises
  - which curated picks actually have genuine listings

- **Precision** measures:
  - the reputation of each curated pick, plus its buyer rating from the local catalog cache
  - whether our tier labels match typical prices
  - spec database values that disagree with the reference
  - the top 4 picks we'd show in 11 realistic setups × every shown set × every budget tier, checked with rules written separately from `evaluate.ts`

- **Brand trace** shows, for each named brand:
  - which models exist in the market
  - which models we curate
  - for every setup and budget tier, whether its picks are shown, ranked too low or excluded, and why

## Keeping it in sync

`rankPicks` in `run.ts` mirrors the ranking in `server/picks.ts#getPicks`. If that ranking changes, update `rankPicks` to match. Catalog evidence comes from `server/.cache/catalog.json`; open Explore gear once to refresh it.

Thresholds are at the top of `run.ts`.
