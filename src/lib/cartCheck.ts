import type { CartItem } from "@/types/cart";
import type { EquipmentItem } from "@/types/equipment";
import { evaluate } from "./compat/evaluate.ts";
import { lookupSpec } from "./compat/resolve.ts";
import type { Check, Want } from "./compat/types.ts";
import { sizeIn } from "./variants.ts";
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

/**
 * The size each cart item should be ordered in, given what the user owns plus the rest of the cart
 * (e.g. 53.3 mm for a tamper next to a 54 mm machine). Re-worked whenever gear or cart changes, so
 * swapping a 54 mm machine for a 58 mm one changes what the tamper should be.
 */
export function cartWants(owned: EquipmentItem[], cart: CartItem[]): Record<string, Want | undefined> {
  const out: Record<string, Want | undefined> = {};
  for (const item of cart) {
    const spec = lookupSpec(item.type, item.brand, item.model, item.product.title);
    if (!spec) continue;
    const rec = recommend(owned, cart.filter((c) => c.id !== item.id));
    out[item.id] = evaluate(spec, rec.setup, rec.focus).want;
  }
  return out;
}

/** Does the stored listing already point at the size wanted (or say to pick it on the store's page)? */
export function sizeIsCurrent(product: CartItem["product"], want?: Want): boolean {
  if (!want) return true;
  return !!product.order?.some((o) => o.label === want.label || ((o.kind === "fit" || o.kind === "set") && sizeIn(o.label, want) === "match"));
}
