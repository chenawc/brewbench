import { sellerName } from "../../src/lib/english.ts";
import type { CatalogProduct, OptionChoice, ProductOption } from "../../src/types/catalog.ts";
import { createThrottle, RateLimitError } from "../throttle.ts";
import { dropShopifyToken, shopifyKeyConfigured, shopifyToken } from "./shopifyAuth.ts";
import { MARKET } from "../../src/lib/market.ts";

/**
 * Shopify Global Catalog (UCP MCP server). The older REST Catalog API is deprecated.
 * Docs: https://shopify.dev/docs/agents/catalog/global-catalog
 * Works without a key at low rate limits; with SHOPIFY_CLIENT_ID / SHOPIFY_CLIENT_SECRET (see
 * shopifyAuth.ts) calls carry an API token and may run faster.
 */
const ENDPOINT = "https://catalog.shopify.com/api/ucp/mcp";
// Brewbench's UCP agent profile (public/ucp-profile.json), which Shopify fetches on each call. Until it's
// reachable (before the first deploy that includes it) calls fall back to Shopify's example profile.
const PROFILE = process.env.SHOPIFY_UCP_PROFILE_URL ?? "https://brewbench-production.up.railway.app/ucp-profile.json";
const EXAMPLE_PROFILE = "https://shopify.dev/ucp/agent-profiles/examples/2026-08-25/valid-with-capabilities.json";
let profile = PROFILE;
let profileRetryAt = 0;

// With an API key the token allows 5 catalog calls a second; keyless limits are lower and unpublished.
const throttle = shopifyKeyConfigured()
  ? createThrottle({ concurrency: 4, minGapMs: 210, retries: 3 })
  : createThrottle({ concurrency: 2, minGapMs: 350, retries: 3 });

interface ShopifyProduct {
  id: string;
  title: string;
  description?: { plain?: string };
  rating?: { value?: number; count?: number };
  metadata?: { top_features?: string[] };
  media?: Array<{ type: string; url: string }>;
  price_range?: { min?: { amount: number; currency: string } };
  /** The product's options and their values (Size: 51mm, 58.5mm…). */
  options?: Array<{ name?: string; values?: Array<{ label?: string }> }>;
  variants?: Array<{
    id?: string;
    url?: string;
    /** This variant's choice for each option. */
    options?: Array<{ name?: string; label?: string }>;
    /** The store: name, its own web address (url) and Shopify's internal one (domain). */
    seller?: { name?: string; url?: string; domain?: string };
    price?: Money;
    availability?: { available?: boolean };
    /** Present when the store publishes delivery options for the buyer's country (search context). */
    fulfillment?: { methods?: Array<{ type?: string; availability?: { available?: boolean }; options?: Array<{ total?: Money }> }> };
  }>;
}

/** Shopify money: amount in minor units (cents). */
interface Money {
  amount: number;
  currency: string;
}

const major = (m: Money) => ({ amount: m.amount / 100, currency: m.currency });

type Variant = NonNullable<ShopifyProduct["variants"]>[number];

function productOptions(p: ShopifyProduct): ProductOption[] | undefined {
  const out = (p.options ?? [])
    .map((o) => ({ name: o.name ?? "", values: (o.values ?? []).map((v) => v.label ?? "").filter(Boolean) }))
    .filter((o) => o.name && o.values.length);
  return out.length ? out : undefined;
}

function variantOptions(v: Variant | undefined): OptionChoice[] | undefined {
  const out = (v?.options ?? []).filter((o) => o.name && o.label).map((o) => ({ name: o.name!, label: o.label! }));
  return out.length ? out : undefined;
}

/** The listing fields that describe one variant: link, price, stock, shipping, options. */
function variantFields(v: Variant | undefined, fallback?: Money) {
  const price = v?.price ?? fallback;
  return {
    price: price ? major(price) : undefined,
    url: v?.url,
    seller: sellerName(v?.seller?.name, v?.url), // "Coffee Stage 咖啡舞台" → "Coffee Stage"
    domain: hostOf(v?.seller?.url) ?? hostOf(v?.url),
    shopDomain: v?.seller?.domain?.toLowerCase(),
    ...(v?.availability?.available === false ? { available: false } : {}),
    ...shipping(v),
    selected: variantOptions(v),
  };
}

/** Whether the store ships to the buyer's country, and the cheapest option, when the catalog says. */
function shipping(v: Variant | undefined): Pick<CatalogProduct, "shipsToBuyer" | "shippingCost"> {
  const methods = v?.fulfillment?.methods;
  if (!Array.isArray(methods)) return {}; // unknown: many big retailers don't publish this
  const ship = methods.filter((m) => m.type === "shipping" && m.availability?.available !== false);
  const cheapest = ship
    .flatMap((m) => m.options ?? [])
    .map((o) => o.total)
    .filter((t): t is Money => !!t && typeof t.amount === "number" && typeof t.currency === "string")
    .sort((a, b) => a.amount - b.amount)[0];
  return { shipsToBuyer: ship.length > 0, ...(cheapest ? { shippingCost: major(cheapest) } : {}) };
}

/**
 * One catalog tool call: with the API token when there is one (a new one once if Shopify says it
 * expired), and with our agent profile, or the example one if Shopify can't fetch ours.
 */
async function callCatalog(name: string, catalog: Record<string, unknown>, signal: AbortSignal, what: string) {
  if (profile !== PROFILE && Date.now() > profileRetryAt) profile = PROFILE; // try ours again now and then
  for (let attempt = 0; ; attempt++) {
    const token = await shopifyToken();
    const res = await fetch(ENDPOINT, {
      method: "POST",
      signal,
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "tools/call",
        params: { name, arguments: { meta: { "ucp-agent": { profile } }, catalog } },
      }),
    });
    if (res.status === 429) throw new RateLimitError(Number(res.headers.get("retry-after")) * 1000 || 0);
    if (res.status === 401 && token && attempt === 0) {
      dropShopifyToken();
      continue;
    }
    if (res.status === 422 && profile !== EXAMPLE_PROFILE && attempt < 2) {
      const text = await res.text();
      if (/UCP discovery failed/i.test(text)) {
        console.warn(`[shopify] couldn't load our agent profile (${profile}); using Shopify's example profile for an hour`);
        profile = EXAMPLE_PROFILE;
        profileRetryAt = Date.now() + 60 * 60 * 1000;
        continue;
      }
      throw new Error(`Shopify ${what} 422`);
    }
    if (!res.ok) throw new Error(`Shopify ${what} ${res.status}`);
    const json = await res.json();
    if (json.error) throw new Error(`Shopify ${what}: ${json.error.message ?? "error"}`);
    return json;
  }
}

export function searchShopify(query: string, signal: AbortSignal): Promise<Omit<CatalogProduct, "matchScore">[]> {
  return throttle(() => searchShopifyOnce(query, signal));
}

async function searchShopifyOnce(query: string, signal: AbortSignal): Promise<Omit<CatalogProduct, "matchScore">[]> {
  const json = await callCatalog(
    "search_catalog",
    { query, context: { address_country: MARKET.country }, pagination: { limit: 10 }, view: "compact" },
    signal,
    "catalog",
  );
  const products: ShopifyProduct[] = json.result?.structuredContent?.products ?? [];

  return products.map((p) => {
    const v = p.variants?.[0];
    return {
      source: "shopify" as const,
      id: p.id,
      title: p.title,
      imageUrl: p.media?.find((m) => m.type === "image")?.url,
      // The variant's own price matches its URL; the product's range is the fallback.
      ...variantFields(v, p.price_range?.min),
      options: productOptions(p),
      images: p.media?.filter((m) => m.type === "image").slice(1, 5).map((m) => m.url),
      description: plainText(p.description?.plain),
      features: p.metadata?.top_features?.slice(0, 5),
      rating: p.rating?.value && p.rating.count ? { value: p.rating.value, count: p.rating.count } : undefined,
    };
  });
}

/** One variant of a product, as the listing fields that change with it. */
export type VariantFields = ReturnType<typeof variantFields>;

/**
 * The variant with these options (Size 53.3mm…), from the store that sells this product: its own
 * link, price, stock and shipping. Undefined when the store has no such variant. The timeout starts
 * when the request does, so waiting in the rate-limit queue behind other lookups can't use it up.
 */
export function getShopifyVariant(productId: string, select: OptionChoice[], timeoutMs: number): Promise<VariantFields | undefined> {
  return throttle(() => getVariantOnce(productId, select, AbortSignal.timeout(timeoutMs)));
}

async function getVariantOnce(productId: string, select: OptionChoice[], signal: AbortSignal): Promise<VariantFields | undefined> {
  const json = await callCatalog("get_product", { id: productId, selected: select, context: { address_country: MARKET.country } }, signal, "product");
  const variants: Variant[] = json.result?.structuredContent?.product?.variants ?? [];
  // Only a variant that really carries every chosen option counts.
  const v = variants.find((v) => select.every((s) => v.options?.some((o) => o.name === s.name && o.label === s.label)));
  return v ? variantFields(v) : undefined;
}

/** "https://www.clivecoffee.com/x" → "clivecoffee.com". */
function hostOf(url?: string): string | undefined {
  try {
    return url ? new URL(url).hostname.toLowerCase().replace(/^www\./, "") : undefined;
  } catch {
    return undefined;
  }
}

/** Catalog descriptions arrive as HTML; keep readable text, capped so stored items stay small. */
export function plainText(html?: string, max = 700): string | undefined {
  if (!html) return undefined;
  const text = html
    .replace(/<(br|\/p|\/li|\/h\d)[^>]*>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&rsquo;/g, "’")
    .replace(/[ \t]+/g, " ")
    .replace(/\s*\n\s*/g, "\n")
    .trim();
  if (!text) return undefined;
  return text.length > max ? `${text.slice(0, max).replace(/\s+\S*$/, "")}…` : text;
}
