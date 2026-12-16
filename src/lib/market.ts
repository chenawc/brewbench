/**
 * Where shoppers are. Every shopper is assumed to be in the US for now: listings must ship there and be
 * priced in US dollars. Change it here (and pass a country per request) when other countries are added.
 * Shared by the browser and the server, so relative imports only.
 */
import { hasForeignScript } from "./english.ts";

export const MARKET = { country: "US", currency: "USD" } as const;

interface Money {
  amount: number;
  currency: string;
}

interface Listing {
  price?: Money;
  available?: boolean;
  shipsToBuyer?: boolean;
  shippingCost?: Money;
}

interface Seller {
  url?: string;
  /** The store's own domain when url is a redirect (Channel3). */
  domain?: string;
  seller?: string;
  title?: string;
}

// Stores based abroad whose domain ends in .com, so the ending doesn't give them away.
const FOREIGN_DOMAINS = new Set(["selfridges.com", "harrods.com", "johnlewis.com", "harveynichols.com", "finnishdesignshop.com", "sageappliances.com"]);

// Domain endings that mean "a store based outside the US". Generic endings (.com, .co, .shop, .io…) say nothing.
const GENERIC_TLDS = new Set(["com", "net", "org", "co", "us", "shop", "store", "coffee", "io", "ai", "me", "app", "club", "biz", "info", "online", "site", "tech", "lol", "xyz"]);
// Country or city names in a store's name or domain ("Hario Canada", "Stean's Beans Netherlands").
const FOREIGN_WORDS =
  /\b(canada|australia|aus|new zealand|nz|uk|united kingdom|england|london|scotland|ireland|europe|eu|netherlands|nederland|germany|deutschland|france|paris|italia|italy|espana|spain|belgium|sweden|norway|denmark|finland|switzerland|austria|singapore|sg|hong kong|japan|kyoto|tokyo|korea|india|uae|dubai|south africa|mexico)\b/;

// Company forms used abroad, in a store's name: "Loewen META trading GmbH", "ROCKET MILANO S.R.L.".
const FOREIGN_COMPANY = /\bgmbh\b|\bs\.r\.l\b|\bs\.p\.a\b|\bb\.v\.|\bpty\.? ltd\b|\b(?:srl|spa|sarl|kft)\.?\s*$/i;

/**
 * Does this store look like it's based outside the US? A country-code domain (.ca, .com.au, .co.uk) or a
 * country in the store's name, or a listing written in Chinese, Japanese and the like. Shopify shows foreign stores in US dollars to US shoppers, so currency alone
 * doesn't tell.
 */
export function looksForeign(p: Seller): boolean {
  if (hasForeignScript(p.seller) || hasForeignScript(p.title)) return true; // e.g. a Hong Kong store's 磨豆機
  let host = p.domain?.toLowerCase() ?? "";
  if (!host) {
    try {
      host = p.url ? new URL(p.url).hostname.toLowerCase() : "";
    } catch {
      /* no usable URL */
    }
  }
  if (FOREIGN_DOMAINS.has(host.replace(/^www\./, ""))) return true;
  if (host.startsWith("us.")) return false; // a brand's US store, e.g. us.home-appliances.philips
  const tld = host.split(".").pop() ?? "";
  if (tld && !GENERIC_TLDS.has(tld)) return true; // .ca, .au, .uk, .be, .paris, .kyoto…
  const words = `${p.seller ?? ""} ${host.replace(/\./g, " ")}`.toLowerCase();
  return FOREIGN_WORDS.test(words) || FOREIGN_COMPANY.test(p.seller ?? "");
}

/**
 * Can a shopper in MARKET actually buy this listing? Priced in the market's currency, not out of stock, and
 * shipping there: confirmed by the store, or (when the store doesn't publish shipping, as many big US
 * retailers don't) a store that doesn't look foreign.
 */
export function canBuyHere(p: Listing & Seller): boolean {
  if (p.price?.currency !== MARKET.currency || p.available === false) return false;
  if (p.shipsToBuyer !== undefined) return p.shipsToBuyer;
  return !looksForeign(p);
}

/** What the shopper pays: price plus shipping when the store lists it (unknown shipping counts as 0). */
export function totalPrice(p: Listing): number {
  const price = p.price?.amount ?? Infinity;
  const ship = p.shippingCost && p.shippingCost.currency === p.price?.currency ? p.shippingCost.amount : 0;
  return price + ship;
}
