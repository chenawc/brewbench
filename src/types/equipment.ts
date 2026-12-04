import type { CatalogProduct } from "./catalog.ts";

export type EquipmentType = "espresso-machine" | "grinder" | "brewer" | "kettle" | "scale" | "accessory" | "other";

export interface EquipmentItem {
  id: string;
  type: EquipmentType;
  /** What the user typed. */
  brand: string;
  model: string;
  yearAcquired?: number;
  notes?: string;
  addedAt: string; // ISO date
  /** The real catalog product the user confirmed, if any. Absent = custom entry. */
  product?: CatalogProduct;
  /** Compatibility details the user told us (basket type, size, etc.). Keys per type in detailFields. */
  details?: Partial<Record<string, string>>;
  /** Set for cart items treated as equipment while recommending (not saved). */
  planned?: boolean;
}
