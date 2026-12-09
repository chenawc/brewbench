import type { CatalogProduct, OptionChoice, ProductOption } from "../../src/types/catalog.ts";
import { MARKET } from "../../src/lib/market.ts";
import { plainText } from "./shopify.ts";

/**
 * Channel3 product catalog (v1): big retailers that aren't Shopify stores (Best Buy, Williams Sonoma,
 * brands' own sites…), with every retailer's offer for a product.
 * Docs: https://docs.trychannel3.com/api-reference · skill: .agents/skills/channel3-api
 * Needs CHANNEL3_API_KEY (server only, in .env). Search costs a credit (1,000 free a month, then
 * $0.007 each); product details are free, so catalog.ts caches search answers for a day and
 * refreshes prices, stock and links through product details.
 */
const BASE = "https://api.trychannel3.com/v1";
const LOCALE = { country: MARKET.country, currency: MARKET.currency };

export interface Channel3Product {
  id: string;
  title: string;
  description?: string | null;
  brands?: Array<{ id: string; name: string }>;
  images?: Array<{ url: string; is_main_image?: boolean }>;
  category?: { title?: string } | null;
  key_features?: string[] | null;
  offers?: Channel3Offer[];
  variants?: { options?: Array<{ name: string; values?: Array<{ label: string; exists?: boolean }> }>; selected?: OptionChoice[] } | null;
  /** Buyer ratings combined across the retailers Channel3 has seen. */
  ratings?: { value?: number; count?: number } | null;
}

interface Channel3Offer {
  /** Affiliate-tracked redirect (buy.trychannel3.com); short-lived, so refreshed through product details. */
  url: string;
  /** The retailer, e.g. "bestbuy.com". */
  domain: string;
  price?: { price: number; currency: string; compare_at_price?: number | null };
  availability?: "InStock" | "OutOfStock";
  condition?: "new" | "used" | null;
  shipping_policy?: {
    free_shipping_minimum?: Money | null;
    shipping_cost?: Money | null;
  } | null;
}

interface Money {
  amount: number;
  currency: string;
}

export const channel3Configured = () => Boolean(process.env.CHANNEL3_API_KEY);

async function call<T>(path: string, init: RequestInit, signal: AbortSignal): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    signal,
    headers: { "Content-Type": "application/json", "x-api-key": process.env.CHANNEL3_API_KEY!, ...init.headers },
  });
  if (res.status === 402) throw new Error("Channel3 is out of credits (add a payment method in its dashboard)");
  if (!res.ok) throw new Error(`Channel3 ${res.status}`);
  return res.json() as Promise<T>;
}

/** Text search (1 credit). In-stock, new offers in the shopper's country only (Channel3's defaults). */
export async function searchChannel3(query: string, signal: AbortSignal): Promise<Channel3Product[]> {
  const json = await call<{ products?: Channel3Product[] }>(
    "/search",
    { method: "POST", body: JSON.stringify({ query, limit: 10, config: LOCALE }) },
    signal,
  );
  return json.products ?? [];
}

/**
 * Current details for one product (free): fresh prices, stock and links. With select, the variant
 * with those options (Size 58mm…). Undefined when it has no offer in the shopper's country any more.
 */
export async function getChannel3Product(id: string, signal: AbortSignal, select: OptionChoice[] = []): Promise<Channel3Product | undefined> {
  const params = new URLSearchParams(LOCALE);
  for (const s of select) params.set(`option_${s.name}`, s.label);
  try {
    return await call<Channel3Product>(`/products/${encodeURIComponent(id)}?${params}`, { method: "GET" }, signal);
  } catch (e) {
    if ((e as Error).message === "Channel3 404") return undefined;
    throw e;
  }
}

/** One listing per retailer offering this product, in the same shape as Shopify listings. */
export function channel3Listings(p: Channel3Product): Omit<CatalogProduct, "matchScore">[] {
  const main = p.images?.find((i) => i.is_main_image) ?? p.images?.[0];
  const options: ProductOption[] = (p.variants?.options ?? [])
    .map((o) => ({ name: o.name, values: (o.values ?? []).filter((v) => v.exists !== false).map((v) => v.label) }))
    .filter((o) => o.name && o.values.length);
  const rating = p.ratings?.value && p.ratings.count ? { value: Math.round(p.ratings.value * 10) / 10, count: p.ratings.count } : undefined;
  const shared = {
    source: "channel3" as const,
    id: p.id,
    title: p.title,
    brand: p.brands?.[0]?.name,
    imageUrl: main?.url,
    images: p.images?.filter((i) => i !== main).slice(0, 4).map((i) => i.url),
    category: p.category?.title,
    description: plainText(p.description ?? undefined),
    features: p.key_features?.slice(0, 5),
    options: options.length ? options : undefined,
    selected: p.variants?.selected?.length ? p.variants.selected : undefined,
  };
  return (p.offers ?? [])
    .filter((o) => o.url && o.domain && o.price)
    .map((o, i) => ({
      ...shared,
      price: { amount: o.price!.price, currency: o.price!.currency },
      url: o.url,
      domain: o.domain.toLowerCase().replace(/^www\./, ""),
      seller: storeName(o.domain),
      ...(o.availability === "OutOfStock" ? { available: false } : {}),
      ...(o.condition === "used" ? { condition: "Used" } : {}),
      ...shippingCost(o),
      // The rating is the product's, across retailers: carried once so it isn't counted per offer.
      ...(i === 0 && rating ? { rating } : {}),
    }));
}

/** Shipping to the shopper, when the retailer's policy says: free over a minimum, or a flat cost. */
function shippingCost(o: Channel3Offer): Pick<CatalogProduct, "shippingCost"> {
  const policy = o.shipping_policy;
  const price = o.price!;
  const min = policy?.free_shipping_minimum;
  if (min && min.currency === price.currency && price.price >= min.amount) return { shippingCost: { amount: 0, currency: price.currency } };
  if (policy?.shipping_cost) return { shippingCost: policy.shipping_cost };
  return {};
}

// Retailers whose domain doesn't read as their name.
const STORE_NAMES: Record<string, string> = {
  "bestbuy.com": "Best Buy",
  "walmart.com": "Walmart",
  "target.com": "Target",
  "homedepot.com": "The Home Depot",
  "lowes.com": "Lowe's",
  "williams-sonoma.com": "Williams Sonoma",
  "crateandbarrel.com": "Crate & Barrel",
  "bloomingdales.com": "Bloomingdale's",
  "macys.com": "Macy's",
  "kohls.com": "Kohl's",
  "bedbathandbeyond.com": "Bed Bath & Beyond",
  "wayfair.com": "Wayfair",
  "surlatable.com": "Sur La Table",
  // Sur La Table's storefront ("slt" on Salesforce Commerce Cloud) as Channel3 reports it.
  "slt-sfcc-react-production.mobify-storefront.com": "Sur La Table",
  "seattlecoffeegear.com": "Seattle Coffee Gear",
  "wholelattelove.com": "Whole Latte Love",
  "prima-coffee.com": "Prima Coffee",
  "clivecoffee.com": "Clive Coffee",
  "breville.com": "Breville",
  "sharkninja.com": "SharkNinja",
  "samsclub.com": "Sam's Club",
  "costco.com": "Costco",
  "rcwilley.com": "RC Willey",
  "pcrichard.com": "P.C. Richard & Son",
  "abt.com": "Abt",
  "cookswarehouse.com": "Cook's Warehouse",
  "worldmarket.com": "World Market",
  "wirecutterstore.com": "Wirecutter Store",
  "fellowproducts.com": "Fellow",
  "saksfifthavenue.com": "Saks Fifth Avenue",
  "containerstore.com": "The Container Store",
  "allmodern.com": "AllModern",
  "birchlane.com": "Birch Lane",
  "jossandmain.com": "Joss & Main",
  "urbanoutfitters.com": "Urban Outfitters",
  "wconcept.com": "W Concept",
  "finnishdesignshop.com": "Finnish Design Shop",
  "delonghi.com": "De'Longhi",
};

/** "bestbuy.com" → "Best Buy"; unknown stores as their domain name, e.g. "Normcorewares". */
export function storeName(domain: string): string {
  const d = domain.toLowerCase().replace(/^www\./, "");
  if (STORE_NAMES[d]) return STORE_NAMES[d];
  // "shop.example.com" → "example"
  const parts = d.split(".");
  const label = (["shop", "store", "us", "www"].includes(parts[0]) && parts.length > 2 ? parts[1] : parts[0]) ?? d;
  return label.split("-").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
}
