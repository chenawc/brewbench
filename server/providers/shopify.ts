import type { CatalogProduct } from "../../src/types/catalog.ts";
import { createThrottle, RateLimitError } from "../throttle.ts";

/**
 * Shopify Global Catalog (UCP MCP server). The older REST Catalog API is deprecated.
 * Docs: https://shopify.dev/docs/agents/catalog/global-catalog
 * Search works without a key at low rate limits.
 */
const ENDPOINT = "https://catalog.shopify.com/api/ucp/mcp";
// Your agent's UCP profile URL. Defaults to Shopify's example profile, which is fine for development;
// host your own profile before going to production.
const PROFILE =
  process.env.SHOPIFY_UCP_PROFILE_URL ??
  "https://shopify.dev/ucp/agent-profiles/examples/2026-08-25/valid-with-capabilities.json";

// Keyless access has low rate limits: at most 2 requests in flight, spaced out, retried on 429.
const throttle = createThrottle({ concurrency: 2, minGapMs: 350, retries: 3 });

interface ShopifyProduct {
  id: string;
  title: string;
  description?: { plain?: string };
  rating?: { value?: number; count?: number };
  metadata?: { top_features?: string[] };
  media?: Array<{ type: string; url: string }>;
  price_range?: { min?: { amount: number; currency: string } };
  variants?: Array<{ url?: string; seller?: { name?: string } }>;
}

export function searchShopify(query: string, signal: AbortSignal): Promise<Omit<CatalogProduct, "matchScore">[]> {
  return throttle(() => searchShopifyOnce(query, signal));
}

async function searchShopifyOnce(query: string, signal: AbortSignal): Promise<Omit<CatalogProduct, "matchScore">[]> {
  const res = await fetch(ENDPOINT, {
    method: "POST",
    signal,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "tools/call",
      params: {
        name: "search_catalog",
        arguments: {
          meta: { "ucp-agent": { profile: PROFILE } },
          catalog: { query, context: { address_country: "US" }, pagination: { limit: 10 }, view: "compact" },
        },
      },
    }),
  });
  if (res.status === 429) throw new RateLimitError(Number(res.headers.get("retry-after")) * 1000 || 0);
  if (!res.ok) throw new Error(`Shopify catalog ${res.status}`);
  const json = await res.json();
  if (json.error) throw new Error(`Shopify catalog: ${json.error.message ?? "error"}`);
  const products: ShopifyProduct[] = json.result?.structuredContent?.products ?? [];

  return products.map((p) => {
    const v = p.variants?.[0];
    const min = p.price_range?.min;
    return {
      source: "shopify" as const,
      id: p.id,
      title: p.title,
      imageUrl: p.media?.find((m) => m.type === "image")?.url,
      price: min ? { amount: min.amount / 100, currency: min.currency } : undefined, // minor units → major
      url: v?.url,
      seller: v?.seller?.name,
      images: p.media?.filter((m) => m.type === "image").slice(1, 5).map((m) => m.url),
      description: plainText(p.description?.plain),
      features: p.metadata?.top_features?.slice(0, 5),
      rating: p.rating?.value && p.rating.count ? { value: p.rating.value, count: p.rating.count } : undefined,
    };
  });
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
