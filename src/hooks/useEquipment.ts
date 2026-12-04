import { useLocalStorage } from "./useLocalStorage";
import type { EquipmentItem } from "@/types/equipment";

/** The user's saved equipment (browser storage for now). */
export const useEquipment = () => useLocalStorage<EquipmentItem[]>("brewbench.equipment", []);
