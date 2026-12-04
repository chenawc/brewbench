/** Read viz colours from CSS tokens so charts follow the theme. */
export const vizColors = ["var(--viz-1)", "var(--viz-2)", "var(--viz-3)", "var(--viz-4)", "var(--viz-5)"];

/**
 * One fixed colour per equipment category, so the same category looks the same in every chart.
 * Main gear gets the categorical palette; accessories (small extras) share a quiet neutral.
 */
export const categoryColor: Record<import("@/types/equipment").EquipmentType, string> = {
  "espresso-machine": "var(--viz-1)",
  grinder: "var(--viz-2)",
  scale: "var(--viz-3)",
  brewer: "var(--viz-4)",
  kettle: "var(--viz-5)",
  accessory: "var(--viz-muted)",
  other: "var(--viz-muted)",
};

/** Display order for category breakdowns: big-ticket gear first, extras last. */
export const categoryOrder: Array<import("@/types/equipment").EquipmentType> = [
  "espresso-machine",
  "grinder",
  "brewer",
  "kettle",
  "scale",
  "accessory",
  "other",
];

export const tooltipStyle = {
  background: "var(--color-milk)",
  border: "1px solid var(--color-foam)",
  borderRadius: "var(--radius-md)",
  boxShadow: "var(--shadow-card)",
  color: "var(--color-espresso)",
  fontSize: 14,
  padding: "8px 12px",
} as const;

export const axisTick = { fill: "var(--color-roast)", fontSize: 12 } as const;
