export type Category = "espresso-machine" | "grinder" | "brewer" | "accessory";
export type BrewStyle = "espresso" | "milk-drinks" | "filter" | "all-rounder";

/** 0–5 scores shown in spec meters and radar charts. */
export interface TasteProfile {
  body: number;
  sweetness: number;
  clarity: number;
  acidity: number;
  crema: number;
}

export interface Product {
  id: string;
  name: string;
  brand: string;
  category: Category;
  priceUsd: number;
  brewStyles: BrewStyle[];
  /** Plain-language one-liner shown on cards. */
  summary: string;
  specs: {
    easeOfUse: number;   // 0–5
    workflowSpeed: number; // 0–5
    quietness: number;   // 0–5
    footprint: number;   // 0–5 (5 = smallest)
  };
  taste: TasteProfile;
  tags?: Array<"popular" | "good-fit" | "heads-up">;
}
