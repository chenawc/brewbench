import type { Tier } from "@/types/picks";

export const tierLabel: Record<Tier, string> = { value: "Great value", mid: "Sweet spot", premium: "Splurge" };
export const tiers: Tier[] = ["value", "mid", "premium"];
