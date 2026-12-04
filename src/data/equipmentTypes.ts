import { Coffee, Cog, Droplets, Flame, Package, Scale, Wrench, type LucideIcon } from "lucide-react";
import type { EquipmentType } from "@/types/equipment";

export const equipmentTypes: Array<{ id: EquipmentType; label: string; icon: LucideIcon }> = [
  { id: "espresso-machine", label: "Espresso machine", icon: Coffee },
  { id: "grinder", label: "Grinder", icon: Cog },
  { id: "brewer", label: "Brewer", icon: Droplets },
  { id: "kettle", label: "Kettle", icon: Flame },
  { id: "scale", label: "Scale", icon: Scale },
  { id: "accessory", label: "Accessory", icon: Wrench },
  { id: "other", label: "Other", icon: Package },
];

export const equipmentTypeById = Object.fromEntries(equipmentTypes.map((t) => [t.id, t])) as Record<
  EquipmentType,
  (typeof equipmentTypes)[number]
>;
