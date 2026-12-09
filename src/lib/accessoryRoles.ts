import type { AccessoryRole, Setup } from "./compat/types.ts";
import type { BrewFocus } from "../types/picks.ts";
import { accessories } from "./compat/specs.ts";
import { evaluate, isCompatible } from "./compat/evaluate.ts";
import { inTheBox } from "./compat/included.ts";

/**
 * Accessory types, in the order Explore offers them: espresso prep first, then milk, upgrades,
 * storage and filters. Shared by the browser and the server, so relative imports only.
 */
export const ACCESSORY_ROLES: { role: AccessoryRole; label: string; plural: string }[] = [
  { role: "tamper", label: "Tamper", plural: "Tampers" },
  { role: "distribution", label: "WDT tool", plural: "WDT tools" },
  { role: "puck-screen", label: "Puck screen", plural: "Puck screens" },
  { role: "funnel", label: "Dosing funnel", plural: "Dosing funnels" },
  { role: "pitcher", label: "Milk pitcher", plural: "Milk pitchers" },
  { role: "knock-box", label: "Knock box", plural: "Knock boxes" },
  { role: "towel", label: "Microfiber towel", plural: "Microfiber towels" },
  { role: "basket", label: "Precision basket", plural: "Precision baskets" },
  { role: "portafilter", label: "Bottomless portafilter", plural: "Bottomless portafilters" },
  { role: "storage", label: "Bean storage", plural: "Bean storage" },
  { role: "filters", label: "Paper filters", plural: "Paper filters" },
];

export const isAccessoryRole = (r: unknown): r is AccessoryRole => ACCESSORY_ROLES.some((x) => x.role === r);

const ESPRESSO_ONLY = new Set<AccessoryRole>(["tamper", "distribution", "puck-screen", "funnel", "pitcher", "knock-box", "towel", "basket", "portafilter"]);

/**
 * The accessory types worth offering for this setup: at least one of our picks fits it, and it suits how
 * they brew (no tampers for a filter-only setup, no paper filters for espresso only).
 */
export function availableRoles(setup: Setup, focus: BrewFocus): AccessoryRole[] {
  return ACCESSORY_ROLES.map((r) => r.role).filter((role) => {
    if (focus === "filter" && ESPRESSO_ONLY.has(role)) return false;
    if (focus === "espresso" && role === "filters") return false;
    return accessories.some((e) => e.spec.role === role && isCompatible(evaluate(e.spec, setup, focus)));
  });
}

/** Which type to show first: the first one their gear didn't come with, so the picks are something new. */
export function defaultRole(roles: AccessoryRole[], setup: Setup): AccessoryRole | undefined {
  const box = inTheBox(setup);
  return roles.find((r) => !box[r]) ?? roles[0];
}
