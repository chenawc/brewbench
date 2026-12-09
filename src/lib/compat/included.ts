import type { AccessoryRole, Setup } from "./types.ts";

/** An accessory that came in the box with something the shopper has (or plans to buy). */
export interface InTheBox {
  role: AccessoryRole;
  quality: "basic" | "good";
  /** What it came with, e.g. "Breville Barista Pro". */
  by: string;
  /** How we say it: "metal tamper", "milk jug". */
  noun: string;
}

const NOUN: Record<AccessoryRole, string> = {
  tamper: "tamper",
  distribution: "distribution tool",
  "puck-screen": "puck screen",
  funnel: "dosing funnel",
  basket: "precision basket",
  portafilter: "bottomless portafilter",
  pitcher: "milk jug",
  "knock-box": "knock box",
  towel: "barista towel",
  storage: "coffee canister",
  filters: "pack of paper filters",
};

/**
 * Accessories the shopper's gear already came with, by role: the machine's tamper (any stock tamper
 * counts as "basic": a calibrated or spring-loaded one is a real step up) plus whatever each product's
 * spec lists under `includes`. Shared by Explore (makes those accessories optional) and kits
 * (leaves them out of the cheaper kits).
 */
export function inTheBox(s: Setup): Partial<Record<AccessoryRole, InTheBox>> {
  const out: Partial<Record<AccessoryRole, InTheBox>> = {};
  const m = s.machine;
  if (m && m.spec.format === "portafilter" && m.spec.includedTamper !== "none") {
    const t = m.spec.includedTamper;
    // A built-in tamp does the job for good; any stock tamper is "basic" (a calibrated one is a real step up).
    out.tamper = { role: "tamper", quality: t === "built-in" ? "good" : "basic", by: m.name, noun: tamperNoun(t) };
  }
  for (const owned of [s.machine, s.grinder, s.brewer, s.kettle]) {
    const inc = owned && "includes" in owned.spec ? owned.spec.includes : undefined;
    for (const [role, quality] of Object.entries(inc ?? {}) as [AccessoryRole, "basic" | "good"][]) {
      out[role] ??= { role, quality, by: owned!.name, noun: role === "filters" && quality === "basic" ? "starter pack of paper filters" : NOUN[role] };
    }
  }
  return out;
}

/** "metal tamper", "tamper" (material not confirmed), "built-in tamper". */
export function tamperNoun(t: "plastic" | "metal" | "yes" | "built-in" | "none"): string {
  return t === "yes" || t === "none" ? "tamper" : t === "built-in" ? "built-in automatic tamper" : `${t} tamper`;
}

/** "a metal tamper and a milk jug" */
export function listInBox(items: InTheBox[]): string {
  const words = items.map((i) => `a ${i.noun}`);
  return words.length <= 1 ? (words[0] ?? "") : `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`;
}

/**
 * "Your Breville Barista Pro came with a metal tamper and a milk jug", one clause per product;
 * cart items read "The Breville Bambino in your cart comes with a plastic tamper".
 */
export function cameWith(items: InTheBox[]): string {
  const by = [...new Set(items.map((i) => i.by))];
  const said = by
    .map((name) => {
      const what = listInBox(items.filter((i) => i.by === name));
      const cart = name.endsWith(" (in your cart)");
      return cart ? `the ${name.replace(/ \(in your cart\)$/, "")} in your cart comes with ${what}` : `your ${name} came with ${what}`;
    })
    .join("; ");
  return `${said.charAt(0).toUpperCase()}${said.slice(1)}`;
}

/**
 * "Your Breville Barista Pro came with a metal tamper and a milk jug, so better ones are upgrades,
 * not musts." Undefined when nothing came in the box.
 */
export function inTheBoxSentence(items: InTheBox[]): string | undefined {
  if (!items.length) return undefined;
  const Said = cameWith(items);
  if (items.every((i) => i.role === "filters")) return `${Said}, so you won't need more for a while.`;
  return `${Said}, so ${items.length > 1 ? "better ones are upgrades, not musts" : "a better one is an upgrade, not a must"}.`;
}
