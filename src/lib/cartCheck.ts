import type { CartItem } from "@/types/cart";
import type { EquipmentItem } from "@/types/equipment";
import { evaluate } from "./compat/evaluate.ts";
import { lookupSpec } from "./compat/resolve.ts";
import type { Check } from "./compat/types.ts";
import { recommend } from "./recommend.ts";

export interface CartIssue {
  status: "fail" | "warn";
  text: string;
}

/**
 * Check every cart item against what the user owns plus everything else in the cart.
 * Catches combinations that only appear together, e.g. a Barista Express (built-in grinder)
 * and a Niche Zero in the same cart, or a 54 mm tamper next to a 58 mm machine.
 */
export function checkCart(owned: EquipmentItem[], cart: CartItem[]): Record<string, CartIssue[]> {
  const out: Record<string, CartIssue[]> = {};
  for (const item of cart) {
    const others = cart.filter((c) => c.id !== item.id);
    const issues: CartIssue[] = [];

    // Two of the same thing (accessories excepted: you can want several).
    if (item.type !== "accessory") {
      const twin = others.find((o) => o.type === item.type);
      if (twin) issues.push({ status: "warn", text: `You also have the ${twin.brand} ${twin.model} in your cart; you probably only need one.` });
      const ownedTwin = owned.find((o) => o.type === item.type);
      if (ownedTwin) issues.push({ status: "warn", text: `You already own a ${ownedTwin.brand} ${ownedTwin.model}.` });
    }

    const spec = lookupSpec(item.type, item.brand, item.model, item.product.title);
    if (spec) {
      const rec = recommend(owned, others);
      const fit = evaluate(spec, rec.setup, rec.focus);
      const important = (c: Check) => c.critical && (c.status === "fail" || c.status === "warn");
      for (const c of fit.checks.filter(important)) issues.push({ status: c.status as "fail" | "warn", text: c.text });
    }
    if (issues.length) out[item.id] = issues;
  }
  return out;
}
