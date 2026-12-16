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
  /**
   * The store's own web address ("clivecoffee.com"), its identity: names can be wrong or shared, the
   * address isn't. From the catalog's store record (Shopify) or the offer (Channel3, whose url is a redirect).
   */
  domain?: string;
  /** Shopify's internal address for the store ("clivecoffee.myshopify.com"); a random one is a weak warning sign. */
  shopDomain?: string;
  /**
   * How much to trust the store, from signals in the listing (see lib/storeTrust.ts):
   * known: as normal; less-known: shown, but never the default or "lowest price"; suspect: hidden.
   */
  trust?: "known" | "less-known" | "suspect";
  /** Why a store isn't "known", in plain words ("no reviews", "store name doesn't match its address"). */
  trustWhy?: string[];
  /** Priced well below what known stores charge: shown, but never the default or "lowest price". */
  priceFlag?: "unusually-low";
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
  /** The store's options for this product, e.g. Size (51mm, 53.3mm, 58.5mm) and Color (Black, White). */
  options?: ProductOption[];
  /** The options of the variant that url, price and stock describe, e.g. Size 58.5mm, Color Black. */
  selected?: OptionChoice[];
  /**
   * What to order, once we've matched the variant to the user's gear (see lib/variants.ts):
   * one entry per option that matters, in the store's own words.
   */
  order?: OrderChoice[];
}

export interface ProductOption {
  name: string;
  values: string[];
}

export interface OptionChoice {
  name: string;
  label: string;
}

export interface OrderChoice extends OptionChoice {
  /**
   * fit: we chose it to fit the user's gear (why says how); set: the only sensible value, e.g. 120 V
   * for the US; cosmetic: colour or finish, theirs to change on the store's page; open: it matters
   * but we can't tell which they need, so they pick on the store's page (values lists the choices).
   */
  kind: "fit" | "set" | "cosmetic" | "open";
  why?: string;
  values?: string[];
}

export interface CatalogSearchResponse {
  results: CatalogProduct[];
  /** Which providers answered, and why one didn't. */
  providers: Record<CatalogSource, "ok" | "not-configured" | "error">;
}
