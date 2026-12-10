import type { CatalogProduct } from "./catalog.ts";
import type { EquipmentType } from "./equipment.ts";
import type { Tier } from "./picks.ts";
import type { Fit } from "../lib/compat/types.ts";

/** Which way of brewing a kit is built for. */
export type KitStyle = "espresso" | "filter" | "both";

export interface KitItem {
  type: EquipmentType;
  /** Role in the kit, e.g. "Grinder", "Tamper", "Paper filters". */
  role: string;
  brand: string;
  model: string;
  tier: Tier;
  why: string;
  product: CatalogProduct;
  /** How many stores sell it; product is the lowest-priced of them (new, from a US store). */
  stores?: number;
  /** Checked against what the user owns plus every other item in this kit. */
  fit: Fit;
}

export interface Kit {
  id: string;
  name: string;
  tagline: string;
  items: KitItem[];
  total: { amount: number; currency: string };
  /** Plain-language reasons these items work together (from the critical checks that passed). */
  worksTogether: string[];
  /** Things worth knowing, e.g. "Built-in grinder, so no separate grinder needed." */
  notes: string[];
}

export interface KitsResponse {
  style: KitStyle;
  kits: Kit[];
  /** What we built kits around, e.g. ["Lelit Mara X"]. */
  basedOn: string[];
}

/** A kit built to a budget the user typed. */
export interface CustomKitResponse {
  /** USD. */
  budget: number;
  /** null when nothing at all could be built (e.g. every listing is unavailable). */
  kit: Kit | null;
  /** Even the lowest-priced compatible kit costs more than the budget; `kit` is that kit. */
  overBudget: boolean;
}
