/**
 * Which stores to trust. Some Shopify stores copy a brand-name product's title onto an unrelated listing
 * (a "Fellow Tally Pro" whose photo is a gift card), usually at 25–45% off. The catalog matches them
 * perfectly on title, so we look at the store instead, using what the catalog already tells us:
 *
 *   1. Identity is the store's web address, not its name: names can be wrong ("KNIFE" is roguewavecoffee.ca)
 *      or shared by one store under two names ("RELALWEAR" and "Readpv" are readpv.com).
 *   2. Warning signs, each weak on its own: an unnamed Shopify store (agjb8u-zb.myshopify.com, the default
 *      address a store gets when nobody names it) with no reviews, a description that only repeats the
 *      title, a name that doesn't match the address, a price well under what known stores charge.
 *      An unnamed address or missing reviews alone mean little: many small roasters have both.
 *      The brand's own store is always trusted.
 *      Claiming to be another retailer (a Shopify store whose address is lakeland.co.uk) is impersonation.
 *   3. Tiers: suspect (impersonation, a random address with a mismatched name, or three signs) is hidden;
 *      less-known (two signs) is shown under "Compare stores" but is never the default or "lowest price";
 *      everything else is known.
 *
 * Shared by the server and the browser. Relative imports only.
 */
import type { CatalogProduct } from "../types/catalog.ts";
import { looksForeign } from "./market.ts";

type Listing = Pick<CatalogProduct, "source" | "seller" | "domain" | "shopDomain" | "url" | "title" | "description" | "rating" | "trust" | "priceFlag">;

/** The store's web address, its identity ("clivecoffee.com"). */
export function storeHost(p: Pick<CatalogProduct, "domain" | "url" | "seller" | "id">): string {
  if (p.domain) return p.domain.toLowerCase().replace(/^www\./, "");
  try {
    if (p.url) return new URL(p.url).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    /* fall through */
  }
  return (p.seller ?? p.id).toLowerCase();
}

const compact = (s: string) => s.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]/g, "");

/** Does the store's name match its address? "Chris' Coffee" ↔ chriscoffee.com yes; "KNIFE" ↔ roguewavecoffee.ca no. */
export function nameMatchesHost(name: string | undefined, host: string): boolean {
  if (!name) return true; // nothing to contradict
  const label = compact(host.replace(/\.(?:com?|co\.uk|com\.au|[a-z]{2,6})$/, "").split(".").pop() ?? host);
  const n = compact(name.replace(/\.(?:com|net|co|shop|store)\b/i, ""));
  if (!label || !n) return true;
  if (label.includes(n) || n.includes(label)) return true;
  // Any longer word of the name in the address: "Seattle Coffee Gear" ↔ seattlecoffeegear.
  return name
    .split(/[^\p{L}\p{N}]+/u)
    .map(compact)
    .some((w) => w.length >= 4 && !/^(coffee|espresso|cafe|caffe|store|shop|company|supply|roasters|gear|home|kitchen|the)$/.test(w) && label.includes(w));
}

/** Shopify's default address for a store nobody named: six letters/digits, a dash, two more. */
const RANDOM_SHOP = /^[a-z0-9]{6}-[a-z0-9]{2}\.myshopify\.com$/;

/** Big retailers that don't sell through a small Shopify store: a Shopify listing claiming their address is fake. */
const BIG_RETAILERS = /(^|\.)(lakeland\.co\.uk|amazon\.[a-z.]+|walmart\.com|target\.com|bestbuy\.com|williams-sonoma\.com|crateandbarrel\.com|surlatable\.com|wayfair\.com|kohls\.com|macys\.com|costco\.com|homedepot\.com|lowes\.com|johnlewis\.com|argos\.co\.uk|currys\.co\.uk|bedbathandbeyond\.com|bloomingdales\.com|nordstrom\.com)$/;

export interface TrustSigns {
  /** Plain-words warning signs, for the tag's tooltip and the audit. */
  signs: string[];
  impersonation: boolean;
  randomShop: boolean;
  nameMismatch: boolean;
}

/** Is this the brand's own store ("Niche Coffee" for a Niche Zero, zerno.co for a Zerno Z1)? */
export function brandStore(p: Pick<CatalogProduct, "seller" | "domain" | "url" | "id">, brand?: string): boolean {
  const b = brand ? compact(brand) : "";
  return b.length >= 3 && (compact(storeHost(p as CatalogProduct)).includes(b) || compact(p.seller ?? "").startsWith(b));
}

/** Warning signs in one listing, not counting price (that needs the other stores; see assessTrust). */
export function trustSigns(p: Listing, brand?: string): TrustSigns {
  const none = { signs: [], impersonation: false, randomShop: false, nameMismatch: false };
  // Only Shopify gives us the store's own record; Channel3's stores are names it keeps for each address.
  if (p.source !== "shopify" || brandStore(p as CatalogProduct, brand)) return none;
  const host = storeHost(p as CatalogProduct);
  const shopify = true;
  const randomShop = !!p.shopDomain && RANDOM_SHOP.test(p.shopDomain);
  const nameMismatch = !nameMatchesHost(p.seller, host);
  const impersonation = shopify && BIG_RETAILERS.test(host);
  const desc = (p.description ?? "").trim().toLowerCase();
  const stub = shopify && (desc.length < 60 || desc === p.title.trim().toLowerCase());
  const signs = [
    ...(impersonation ? [`claims to be ${host}`] : []),
    ...(randomShop && !p.rating ? ["unnamed store with no reviews"] : []),
    ...(nameMismatch ? [`name doesn't match its address (${host})`] : []),
    ...(stub ? ["no real description"] : []),
  ];
  return { signs, impersonation, randomShop, nameMismatch };
}

/** Below this share of what known stores charge, a price is "unusually low". */
export const LOW_PRICE_SHARE = 0.75;
/** Below this typical price, the low-price check is skipped (same as the price band in server/listingCheck.ts). */
export const LOW_PRICE_MIN = 100;

/**
 * Trust tier for each listing of one product, and the "unusually low price" flag. The price yardstick is
 * the median price at stores with no warning signs (or the market reference, or all stores, when too few).
 */
export function assessTrust<P extends CatalogProduct>(listings: P[], price: (p: P) => number, reference?: number, brand?: string): P[] {
  const signs = listings.map((p) => trustSigns(p, brand));
  // US stores only: stores abroad often charge more, which would make a normal US price look low.
  const home = (p: P) => !p.condition && !looksForeign(p);
  const clean = listings.filter((p, i) => signs[i].signs.length <= 1 && home(p)).map(price).filter(Number.isFinite).sort((a, b) => a - b);
  const all = listings.filter(home).map(price).filter(Number.isFinite).sort((a, b) => a - b);
  const median = (a: number[]) => a[Math.floor(a.length / 2)];
  // What stores with no warning signs charge; else the market reference; else every store.
  const yardstick = clean.length >= 2 ? median(clean) : reference ?? (all.length >= 3 ? median(all) : undefined);
  // The store's real name, where another of its listings gives one that matches its address.
  const named = new Map<string, string>();
  listings.forEach((p, i) => !signs[i].nameMismatch && p.seller && named.set(storeHost(p), p.seller));
  return listings.map((p, i) => {
    const s = signs[i];
    // Channel3's stores are major retailers whose low prices are real (Costco's member pricing).
    // Cheap items vary too much by size and pack (a 12 vs 20 oz pitcher) for price to mean much.
    const low = p.source === "shopify" && !p.condition && !brandStore(p, brand) && yardstick !== undefined && yardstick >= LOW_PRICE_MIN && price(p) < yardstick * LOW_PRICE_SHARE;
    const why = [...s.signs, ...(low ? ["unusually low price"] : [])];
    const trust: CatalogProduct["trust"] =
      s.impersonation || (s.randomShop && s.nameMismatch) || why.length >= 3 ? "suspect" : why.length >= 2 ? "less-known" : "known";
    return {
      ...p,
      trust,
      ...(why.length ? { trustWhy: why } : {}),
      ...(low ? { priceFlag: "unusually-low" as const } : {}),
      // A store whose name doesn't match its address goes by its real name, or else its address.
      ...(s.nameMismatch ? { seller: named.get(storeHost(p)) ?? storeHost(p) } : {}),
    };
  });
}

/** Plain-words caution for a listing, if any: "less-known store" or "unusually low price". */
export function trustCaution(p: Pick<CatalogProduct, "trust" | "priceFlag">): string | undefined {
  return p.trust === "less-known" ? "less-known store" : p.priceFlag ? "unusually low price" : undefined;
}

/** Can this listing be the default pick or "lowest price"? Not from a less-known store, nor unusually cheap. */
export function defaultable(p: Pick<CatalogProduct, "trust" | "priceFlag">): boolean {
  return p.trust !== "less-known" && p.trust !== "suspect" && !p.priceFlag;
}
