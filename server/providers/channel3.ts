import type { CatalogProduct } from "../../src/types/catalog.ts";

/**
 * Channel3 product search API (v1).
 * Docs: https://docs.trychannel3.com/api-reference/v1/search
 * Needs CHANNEL3_API_KEY (get one at trychannel3.com).
 */
const ENDPOINT = "https://api.trychannel3.com/v1/search";

interface Channel3Product {
  id: string;
  title: string;
  brands?: Array<{ id: string; name: string }>;
  images?: Array<{ url: string; is_main_image?: boolean }>;
  category?: { title?: string } | null;
  offers?: Array<{
    url?: string;
    domain?: string;
    // Docs show an object; SDK samples hint at a bare number. Handle both.
    price?: number | { price?: number; currency?: string };
  }>;
}

export const channel3Configured = () => Boolean(process.env.CHANNEL3_API_KEY);

export async function searchChannel3(query: string, signal: AbortSignal): Promise<Omit<CatalogProduct, "matchScore">[]> {
  const res = await fetch(ENDPOINT, {
    method: "POST",
    signal,
    headers: { "Content-Type": "application/json", "x-api-key": process.env.CHANNEL3_API_KEY! },
    body: JSON.stringify({ query, limit: 10 }),
  });
  if (!res.ok) throw new Error(`Channel3 ${res.status}`);
  const json = await res.json();
  const products: Channel3Product[] = json.products ?? [];

  return products.map((p) => {
    const offer = p.offers?.[0];
    const raw = offer?.price;
    const price =
      typeof raw === "number"
        ? { amount: raw, currency: "USD" }
        : raw?.price != null
          ? { amount: raw.price, currency: raw.currency ?? "USD" }
          : undefined;
    return {
      source: "channel3" as const,
      id: p.id,
      title: p.title,
      brand: p.brands?.[0]?.name,
      imageUrl: (p.images?.find((i) => i.is_main_image) ?? p.images?.[0])?.url,
      price,
      url: offer?.url,
      seller: offer?.domain,
      category: p.category?.title,
      images: p.images?.filter((i) => !i.is_main_image).slice(0, 4).map((i) => i.url),
    };
  });
}
