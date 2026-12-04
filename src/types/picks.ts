import type { CatalogProduct } from "./catalog.ts";
import type { EquipmentType } from "./equipment.ts";
import type { Fit, SetSummary } from "../lib/compat/types.ts";

/** How the user brews: inferred from what they own. */
export type BrewFocus = "espresso" | "filter" | "both";
/** Budget level: inferred from the prices of what they own. */
export type Tier = "value" | "mid" | "premium";

export interface Pick {
  brand: string;
  model: string;
  tier: Tier;
  /** One plain-language line on why it's a good pick. */
  why: string;
  /** Our honest one-line take: what it's best at and its main trade-off. */
  verdict?: string;
  /** Every retailer selling it (2+), cheapest first in USD, then other currencies. `product` is one of these. */
  offers?: CatalogProduct[];
  /** Buyer ratings combined across retailers (weighted by each retailer's review count). */
  rating?: PickRating;
  /** The real product found in Shopify / Channel3. */
  product: CatalogProduct;
  /** How well it fits the user's setup, check by check. */
  fit: Fit;
}

export interface PickRating {
  /** Average stars, 1–5. */
  value: number;
  /** Total reviews across retailers. */
  count: number;
  /** How many retailers' ratings went into it. */
  retailers: number;
}

export interface PicksResponse {
  type: EquipmentType;
  focus: BrewFocus;
  tier: Tier;
  picks: Pick[];
  /** What we matched against and which dimensions we accounted for. */
  summary: SetSummary;
}
