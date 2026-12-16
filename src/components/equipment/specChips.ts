import { FILTER_SIZE_LABEL } from "@/lib/compat/filters";
import { MOUNT_LABEL } from "@/lib/compat/mounts";
import type { AnySpec } from "@/lib/compat/types";

/** Short spec labels shown on an equipment card, e.g. ["58 mm", "Single-wall"]. */
export function specChips(spec: AnySpec): string[] {
  switch (spec.kind) {
    case "espresso-machine":
      if (spec.format === "super-automatic") return ["Bean-to-cup", "Built-in grinder", ...(spec.alsoBrews ? ["Also brews drip"] : [])];
      return [
        `${spec.basketSize} mm`,
        spec.basketType === "both" ? "Both basket types" : spec.basketType === "pressurized" ? "Pressurized" : "Single-wall",
        ...(spec.portafilter === "e61" ? ["E61 group"] : !["other", "unknown"].includes(spec.portafilter) && !spec.portafilter.startsWith("breville") ? [`${MOUNT_LABEL[spec.portafilter]} mount`] : []),
        ...(spec.builtInGrinder ? ["Built-in grinder"] : []),
        ...(spec.alsoBrews ? ["Also brews drip"] : []),
      ];
    case "grinder":
      return [
        `${spec.burr === "flat" ? "Flat" : "Conical"} ${spec.burrMm} mm`,
        spec.adjustment === "stepless" ? "Stepless" : spec.adjustment === "stepped-fine" ? "Micro-steps" : "Stepped",
        { precise: "Espresso: precise", entry: "Espresso: basic", pressurized: "Pressurized espresso only", none: "Filter only" }[spec.espresso],
      ];
    case "kettle":
      return [spec.gooseneck ? "Gooseneck" : "Regular spout", `${spec.capacityMl} ml`, ...(spec.tempControl ? ["Temp control"] : [])];
    case "brewer":
      return [
        { "pour-over": "Pour-over", immersion: "Immersion", batch: "Drip machine" }[spec.method],
        ...(spec.filter !== "unknown" && spec.filter !== "none" ? [`${spec.filter.toUpperCase()} filters${spec.filterSize ? ` · ${FILTER_SIZE_LABEL[spec.filterSize]}` : ""}`] : []),
        ...(spec.builtInGrinder ? [`Built-in ${spec.grinderType ?? "burr"} grinder`] : []),
      ];
    case "scale":
      return [`${spec.widthMm} mm wide`, ...(spec.fastResponse ? ["Fast response"] : [])];
    default:
      return [];
  }
}
