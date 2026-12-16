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
    {
      key: "portafilter",
      label: "Portafilter mount",
      hint: "Only matters for a bottomless portafilter. E61 groups are a round chrome dome with a small lever on top (Rocket, ECM, Lelit, Profitec).",
      options: [
        { value: "e61", label: "E61" },
        { value: "breville-54", label: "Breville 54 mm" },
        { value: "breville-58", label: "Breville 58 mm" },
        { value: "gaggia", label: "Gaggia" },
        { value: "rancilio", label: "Rancilio" },
        { value: "lamarzocco", label: "La Marzocco" },
        { value: "delonghi-51", label: "De'Longhi Dedica" },
        { value: "delonghi-specialista", label: "De'Longhi La Specialista" },
        { value: "profitec-go", label: "Profitec Go / Move" },
        { value: "other", label: "Something else" },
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
      key: "filterSize",
      label: "Filter size",
      hint: "Printed on the dripper or the filter box. Only shown for filters that come in sizes.",
      options: [
        { value: "01", label: "01 (1–2 cups)" },
        { value: "02", label: "02 (1–4 cups)" },
        { value: "03", label: "03 (1–6 cups)" },
        { value: "155", label: "155" },
        { value: "185", label: "185" },
        { value: "3-cup", label: "3-cup" },
        { value: "6-cup", label: "6-cup or larger" },
        { value: "basket", label: "8–12 cup basket" },
        { value: "cone-4", label: "#4 cone" },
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
        : {
            format: spec.format,
            builtInGrinder: spec.builtInGrinder ? "yes" : "no",
            basketType: spec.basketType,
            basketSize: String(spec.basketSize),
            ...(spec.portafilter !== "unknown" ? { portafilter: spec.portafilter } : {}),
          };
    case "grinder":
      return { espresso: spec.espresso };
    case "kettle":
      return { gooseneck: spec.gooseneck ? "yes" : "no" };
    case "brewer":
      return { method: spec.method, filter: spec.filter, ...(spec.filterSize ? { filterSize: spec.filterSize } : {}), builtInGrinder: spec.builtInGrinder ? "yes" : "no" };
    default:
      return {};
  }
}
