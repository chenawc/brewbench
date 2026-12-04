import type { CatalogProduct } from "./catalog.ts";
import type { EquipmentType } from "./equipment.ts";
import type { Tier } from "./picks.ts";

/** Something the user plans to buy. Treated like owned gear when recommending what else fits. */
export interface CartItem {
  /** Stable per pick: `${type}:${brand} ${model}`. */
  id: string;
  type: EquipmentType;
  brand: string;
  model: string;
  tier: Tier;
  /** The real listing they chose (image, price, seller link). */
  product: CatalogProduct;
  addedAt: string;
}

export const cartId = (type: EquipmentType, brand: string, model: string) => `${type}:${brand} ${model}`;
