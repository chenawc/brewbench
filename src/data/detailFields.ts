import type { EquipmentType } from "@/types/equipment";
import type { AnySpec } from "@/lib/compat/types";

/** Compatibility details we ask for (optional), per equipment type. Keys match resolve.ts. */
export interface DetailField {
  key: string;
  label: string;
  hint?: string;
  options: Array<{ value: string; label: string }>;
}

export const detailFields: Partial<Record<EquipmentType, DetailField[]>> = {
  "espresso-machine": [
    {
      key: "format",
      label: "Machine type",
      hint: "Fully automatic (bean-to-cup) machines grind and brew at a button press, with no portafilter.",
      options: [
        { value: "portafilter", label: "Portafilter" },
        { value: "super-automatic", label: "Fully automatic" },
      ],
    },
    {
      key: "builtInGrinder",
      label: "Built-in grinder?",
      options: [
        { value: "yes", label: "Yes" },
        { value: "no", label: "No" },
      ],
    },
    {
      key: "basketType",
      label: "Basket type",
      hint: "Pressurized (dual-wall) baskets have a single pinhole underneath; single-wall ones have many holes.",
      options: [
        { value: "non-pressurized", label: "Single-wall" },
        { value: "pressurized", label: "Pressurized" },
        { value: "both", label: "Came with both" },
      ],
    },
    {
      key: "basketSize",
      label: "Basket size",
      hint: "Usually printed in the manual: Breville is 54 mm, most café-style machines are 58 mm.",
      options: [
        { value: "51", label: "51 mm" },
        { value: "53", label: "53 mm" },
        { value: "54", label: "54 mm" },
        { value: "58", label: "58 mm" },
      ],
    },
  ],
  grinder: [
    {
      key: "espresso",
      label: "Can it grind for espresso?",
      options: [
        { value: "precise", label: "Yes, finely adjustable" },
        { value: "entry", label: "Yes, in bigger steps" },
        { value: "pressurized", label: "Pressurized baskets only" },
        { value: "none", label: "No, filter only" },
      ],
    },
  ],
  kettle: [
    {
      key: "gooseneck",
      label: "Spout",
      options: [
        { value: "yes", label: "Gooseneck" },
        { value: "no", label: "Regular spout" },
      ],
    },
  ],
  brewer: [
    {
      key: "method",
      label: "Brew style",
      options: [
        { value: "pour-over", label: "Pour-over" },
        { value: "immersion", label: "Immersion" },
        { value: "batch", label: "Drip machine" },
      ],
    },
    {
      key: "filter",
      label: "Paper filter",
      options: [
        { value: "v60", label: "V60 cone" },
        { value: "kalita-185", label: "Kalita 185" },
        { value: "chemex", label: "Chemex" },
        { value: "aeropress", label: "AeroPress" },
        { value: "basket", label: "Flat basket" },
        { value: "none", label: "No paper" },
      ],
    },
    {
      key: "builtInGrinder",
      label: "Built-in grinder?",
      hint: "Grind-and-brew machines grind beans for you.",
      options: [
        { value: "yes", label: "Yes" },
        { value: "no", label: "No" },
      ],
    },
  ],
};

/** Detail values implied by a known spec, for prefilling the form. */
export function detailsFromSpec(spec: AnySpec | undefined): Record<string, string> {
  if (!spec) return {};
  switch (spec.kind) {
    case "espresso-machine":
      return spec.format === "super-automatic"
        ? { format: spec.format, builtInGrinder: "yes" }
        : { format: spec.format, builtInGrinder: spec.builtInGrinder ? "yes" : "no", basketType: spec.basketType, basketSize: String(spec.basketSize) };
    case "grinder":
      return { espresso: spec.espresso };
    case "kettle":
      return { gooseneck: spec.gooseneck ? "yes" : "no" };
    case "brewer":
      return { method: spec.method, filter: spec.filter, builtInGrinder: spec.builtInGrinder ? "yes" : "no" };
    default:
      return {};
  }
}
