# Brewbench — Design Guidelines

> Working name: **Brewbench**, a friendly guide for shopping coffee equipment.
> Rename freely; the name lives in `src/config/site.ts`.

## 1. Principles

1. **Premium, then playful.** We borrow the calm confidence of high-end espresso brands
   (generous whitespace, editorial type, warm neutrals, product as hero) and soften it:
   rounded corners, pill buttons, friendly copy, small moments of delight.
2. **Explain, don't overwhelm.** Every spec gets a plain-language meaning.
   "58 mm portafilter" → "Fits the widest range of baskets and accessories."
3. **Show, then tell.** Prefer a meter, chart or comparison over a paragraph of numbers.
4. **One decision per screen.** Each view helps the shopper make one choice
   (budget → brew style → machine → grinder).
5. **Calm by default.** One accent colour per view. Motion is short and purposeful.

## 2. Colour

Warm, low-contrast neutrals carry the page; espresso brown carries the text; one
warm accent carries actions. All tokens live in `src/styles/tokens.css`.

| Token | Light | Use |
|---|---|---|
| `--color-cream` | `#FAF6F0` | Page background |
| `--color-milk` | `#FFFFFF` | Cards, inputs |
| `--color-oat` | `#F1E9DE` | Subtle fills, hover, section bands |
| `--color-foam` | `#E6DACA` | Borders, dividers |
| `--color-espresso` | `#2B1D14` | Primary text, dark sections |
| `--color-roast` | `#6B5444` | Secondary text |
| `--color-crema` | `#C8743A` | Primary accent: buttons, links, focus |
| `--color-crema-deep` | `#A85C27` | Accent hover/pressed |
| `--color-sage` | `#7F9A7A` | Positive / "good fit" |
| `--color-honey` | `#E2B45A` | Highlights, ratings, "popular" |
| `--color-berry` | `#B5525B` | Warnings, "not a fit" |

**Rules**
- Text on cream/milk is always `espresso` or `roast` (both pass WCAG AA).
- `crema` is for interactive things only. Don't use it for decoration.
- Dark sections (`espresso` background) are allowed once per page, like a feature band.
- Dark mode swaps the neutrals (see `tokens.css`); accents stay the same hue.

### Data-viz palette
Ordered for categorical series; validated to stay distinguishable on cream and espresso:
`crema #C8743A`, `sage #7F9A7A`, `honey #E2B45A`, `plum #8A6A9B`, `sky #6F9FB8`.
Single-series charts use `crema` only. Sequential scales go `oat → crema → espresso`.

## 3. Typography

| Role | Font | Weight | Size / line-height |
|---|---|---|---|
| Display | **Fraunces** (soft, optical serif) | 500 | 56/60 → 40/44 mobile |
| H1 | Fraunces | 500 | 40/46 |
| H2 | Fraunces | 500 | 28/34 |
| H3 | DM Sans | 600 | 20/28 |
| Body | **DM Sans** | 400 | 16/26 |
| Small | DM Sans | 400 | 14/22 |
| Eyebrow | DM Sans | 600, uppercase, +0.12em tracking | 12/16 |
| Numbers | DM Sans, `tabular-nums` | 600 | — |

- Fraunces gives the editorial, heritage feel; its "soft" axis (`SOFT 100`) rounds the
  serifs for warmth. DM Sans keeps UI text crisp and friendly.
- Eyebrows (small uppercase labels above headings) are the main nod to luxury-brand style.
- Sentence case everywhere except eyebrows.

## 4. Shape, space and depth

- **Radius:** `--radius-sm 10px` (chips, inputs) · `--radius-md 16px` (small cards) ·
  `--radius-lg 24px` (cards, images) · `--radius-xl 32px` (hero panels) · `--radius-pill 999px` (buttons, tags).
- **Spacing:** 4px base. Use 4, 8, 12, 16, 24, 32, 48, 64, 96. Sections breathe at 96 desktop / 64 mobile.
- **Layout:** max content width 1200px, 24px gutters (16px on phones), 12-column grid.
- **Shadow:** soft and warm, never grey.
  `--shadow-card: 0 1px 2px rgb(43 29 20 / .04), 0 8px 24px rgb(43 29 20 / .06)`.
  Lift on hover with `--shadow-lift`.
- **Borders:** 1px `foam`. Cards use either a border *or* a shadow, not both.

## 5. Components

| Component | Notes |
|---|---|
| **Button** | Pill. `primary` (crema fill, white text), `secondary` (espresso outline), `ghost`. 44px min height. Press = scale .98. |
| **Card** | Milk background, `radius-lg`, 24px padding. Product cards put the image on an oat tile. |
| **Chip / Filter** | Pill, oat fill; selected = espresso fill, cream text. |
| **Badge** | Small pill for status: `good fit` (sage), `popular` (honey), `heads up` (berry). |
| **Spec meter** | Labelled horizontal bar 0–5 with plain-language caption. |
| **Flavor radar** | Radar chart for taste profile a setup favours (body, sweetness, clarity, acidity, crema). |
| **Price range** | Dual-thumb slider with a histogram of products behind it. |
| **Compare bars** | Side-by-side bars for 2–3 products across shared specs. |
| **Budget donut** | How a total budget splits across machine / grinder / accessories. |

## 6. Visualization rules

1. Every chart answers one question, written as its title ("Which is quieter?").
2. Label data directly; avoid legends when there are ≤ 3 series.
3. No gridline clutter: light `foam` gridlines on one axis at most.
4. Rounded bar ends (`radius 6`), 2px strokes, filled areas at 20% opacity.
5. Tooltips are cards: milk background, radius-md, shadow-card.
6. Always provide the numbers in text too (a caption or table) for accessibility.

## 7. Motion

- Durations: 150ms (hover), 250ms (enter), 400ms (charts draw in).
- Easing: `cubic-bezier(.2, .8, .2, 1)` — quick out, gentle settle.
- Respect `prefers-reduced-motion`: disable chart and card animation.

## 8. Voice

Friendly barista, not a salesperson. Short sentences. Explain jargon the first time.
- ✅ "Dual boiler: brew and steam at the same time. Great if you make lots of lattes."
- ❌ "Featuring advanced dual-boiler thermal architecture."

## 9. Accessibility

- Contrast AA minimum; focus ring `2px crema` with 2px offset, always visible.
- Hit targets ≥ 44px. Charts have an `aria-label` summary and a text fallback.
- Don't rely on colour alone: badges include an icon or word.

## 10. Imagery

Product shots on warm, plain backgrounds (oat or cream), soft natural light,
rounded `radius-lg` crops. Lifestyle shots: hands, steam, morning light. Avoid
cold steel-on-black studio looks.

## 11. Inspiration note

The aesthetic takes cues from premium espresso-machine brands like La Marzocco (whitespace,
editorial serif, warm palette, product-forward layout). We keep our own name, logo,
colours and copy, and don't reuse any brand's assets.
