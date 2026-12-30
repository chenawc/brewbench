import type { CartItem } from "@/types/cart";
import type { CatalogProduct } from "@/types/catalog";
import type { EquipmentType } from "@/types/equipment";
import { lookupEntry } from "./compat/resolve";

/**
 * Google Analytics events. The tag itself is in index.html; every event the site sends is listed in
 * docs/analytics.md, so update that file when adding or renaming one.
 * Never send free text a visitor typed (notes, unrecognised brands or models).
 */
type Value = string | number | boolean | undefined;
type Params = Record<string, Value | Array<Record<string, Value>>>;

declare global {
  interface Window {
    gtag?: (command: "event", name: string, params?: Params) => void;
  }
}

/** Local runs are marked as debug traffic, so they show in DebugView and can be filtered out of reports. */
const isLocal = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(window.location.hostname);

/** Send one event. Does nothing if the tag is blocked or missing, and never throws into the UI. */
export function track(name: string, params: Params = {}) {
  try {
    window.gtag?.("event", name, isLocal ? { ...params, debug_mode: true } : params);
  } catch {
    /* analytics must never break the page */
  }
}

/** Public pages. The style guide and inventory pages are internal, so they aren't here. */
const PAGES: Record<string, string> = {
  "/": "home",
  "/my-equipment": "my_equipment",
  "/explore": "explore",
  "/kits": "kits",
  "/videos": "videos",
};
const INTERNAL = ["/styleguide", "/inventory"];

/** Short name for a path; undefined for internal pages. */
export function pageName(path = window.location.pathname): string | undefined {
  const p = path.replace(/\/+$/, "") || "/";
  return INTERNAL.includes(p) ? undefined : PAGES[p] ?? "not_found";
}

interface Product {
  type: EquipmentType;
  brand: string;
  model: string;
  product: CatalogProduct;
}

/** One product in Google's ecommerce format. */
const gaItem = (i: Product) => ({
  item_id: `${i.type}:${i.brand} ${i.model}`,
  item_name: `${i.brand} ${i.model}`,
  item_brand: i.brand,
  item_category: i.type,
  price: i.product.price?.amount,
  quantity: 1,
  affiliation: i.product.seller,
});

/** Value and currency for a group of products. Only sums the first item's currency, since GA takes one. */
function worth(items: Product[]) {
  const currency = items.find((i) => i.product.price)?.product.price?.currency;
  if (!currency) return {};
  const sum = items.reduce((s, i) => s + (i.product.price?.currency === currency ? i.product.price.amount : 0), 0);
  return { currency, value: Math.round(sum * 100) / 100 };
}

/** Standard ecommerce events (add_to_cart, view_cart…), which fill GA's built-in shopping reports. */
export const trackItems = (
  name: "add_to_cart" | "remove_from_cart" | "view_cart" | "view_item_list",
  items: Product[],
  extra: Params = {},
) => track(name, { ...(name === "view_item_list" ? {} : worth(items)), ...extra, items: items.map(gaItem) });

/** A click out to a store: the closest thing to a sale we can see, since people buy on the store's site. */
export const trackStoreClick = (click_location: "explore" | "cart", i: Product | CartItem) =>
  track("store_click", {
    click_location,
    store: i.product.seller,
    product: `${i.brand} ${i.model}`,
    category: i.type,
    ...worth([i]),
  });

/** Gear someone owns, named only when it's a model we recognise; anything else they typed stays private. */
export function ownedGear(i: { type: EquipmentType; brand: string; model: string; product?: CatalogProduct }) {
  const known = lookupEntry(i.type, i.brand, i.model, i.product?.title ?? "");
  return {
    category: i.type,
    product: known ? `${known.brand} ${known.model}` : "(not recognised)",
    matched_listing: i.product ? "yes" : "no",
  };
}
