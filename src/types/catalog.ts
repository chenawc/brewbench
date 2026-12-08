/** A real product found in an external catalog, normalised across providers. */
export type CatalogSource = "shopify" | "channel3";

export interface CatalogProduct {
  source: CatalogSource;
  /** Provider's product ID (Shopify GID or Channel3 ID). */
  id: string;
  title: string;
  brand?: string;
  imageUrl?: string;
  /** Price in major units (e.g. 499.95). */
  price?: { amount: number; currency: string };
  /** Product page URL, used exactly as the provider returned it. */
  url?: string;
  seller?: string;
  category?: string;
  /** Extra photos (after imageUrl), for checking it's the right item. */
  images?: string[];
  /** Plain-text product description, trimmed. */
  description?: string;
  /** Short feature bullets from the catalog. */
  features?: string[];
  rating?: { value: number; count: number };
  /** false = out of stock at this seller; absent = unknown. */
  available?: boolean;
  /** Whether the seller ships to the shopper's country (see lib/market.ts); absent = the catalog doesn't say. */
  shipsToBuyer?: boolean;
  /** Cheapest shipping to the shopper's country when the catalog lists it (0 = free). */
  shippingCost?: { amount: number; currency: string };
  /** "Refurbished", "Open box" or "Used" when the listing says so; absent = new. */
  condition?: string;
  /** 0–1 similarity to what the user typed. */
  matchScore: number;
}

export interface CatalogSearchResponse {
  results: CatalogProduct[];
  /** Which providers answered, and why one didn't. */
  providers: Record<CatalogSource, "ok" | "not-configured" | "error">;
}
