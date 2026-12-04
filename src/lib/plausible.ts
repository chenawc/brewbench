import type { EquipmentType } from "../types/equipment.ts";

/** Below these, a "listing" is almost certainly a part, deposit, rental or bad data. */
export const MIN_PLAUSIBLE_USD: Partial<Record<EquipmentType, number>> = {
  "espresso-machine": 150,
  grinder: 40,
  brewer: 10,
  kettle: 25,
  scale: 15,
};

/**
 * Rough, deliberately low USD value of one unit of common currencies. Only used to catch prices
 * far below any real product (a £21 "Profitec Pro 600" is a part), never shown to users.
 */
const USD_PER_UNIT_FLOOR: Record<string, number> = {
  USD: 1, EUR: 0.9, GBP: 1.1, CHF: 0.9, CAD: 0.6, AUD: 0.55, NZD: 0.5, SGD: 0.6, HKD: 0.1, AED: 0.2, JPY: 0.005, KRW: 0.0006,
};

/**
 * False when a price is too low to be the real product (e.g. a $76 "Lelit Mara X").
 * Currencies we don't know, and missing prices, pass.
 */
export function isPlausiblePrice(type: EquipmentType, price?: { amount: number; currency: string }): boolean {
  if (!price) return true;
  const rate = USD_PER_UNIT_FLOOR[price.currency];
  if (rate === undefined) return true;
  return price.amount * rate >= (MIN_PLAUSIBLE_USD[type] ?? 0);
}
