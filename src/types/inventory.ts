import type { CatalogSource, ProductOption } from "./catalog.ts";
import type { EquipmentType } from "./equipment.ts";
import type { BrewFocus, PickRating, Tier } from "./picks.ts";
import type { AnySpec } from "../lib/compat/types.ts";

type Money = { amount: number; currency: string };

/** One store listing, as the inventory debug page shows it. */
export interface InventoryListing {
  title: string;
  seller?: string;
  source: CatalogSource;
  url?: string;
  price?: Money;
  shippingCost?: Money;
  /** Price plus listed shipping, in the listing's currency. */
  total?: number;
  rating?: { value: number; count: number };
  available?: boolean;
  shipsToBuyer?: boolean;
  condition?: string;
  /** Looks like a store abroad. */
  foreign: boolean;
  /** A US shopper can buy it (in stock, ships here, has a price). */
  buyable: boolean;
  options?: ProductOption[];
  matchScore: number;
}

export interface InventoryItem {
  brand: string;
  model: string;
  /** In the picks we recommend; false = known gear (has a spec) we don't recommend. */
  curated: boolean;
  tier?: Tier;
  focus?: BrewFocus[];
  why?: string;
  verdict?: string;
  specId?: string;
  aliases?: string[];
  spec?: AnySpec;
  /** The audit's market reference entry: typical price and reputation (1–3 stars). */
  reference?: { priceUsd: number; reputation: 1 | 2 | 3; note?: string };
  imageUrl?: string;
  description?: string;
  features?: string[];
  rating?: PickRating;
  /** The listing a shopper is sent to by default. */
  best?: InventoryListing;
  /** How many retailers a shopper can buy it from. */
  offers: number;
  /** Every listing confirmed to be this product. */
  listings: InventoryListing[];
  /** Search results that weren't this product (parts, other models…). */
  rejected: string[];
  /** Raw search results. */
  found: number;
  providers: Record<string, string>;
}

export interface InventoryResponse {
  type: EquipmentType;
  generatedAt: string;
  items: InventoryItem[];
}
