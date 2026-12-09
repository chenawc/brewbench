import { useEffect, useState } from "react";
import type { EquipmentType } from "@/types/equipment";
import type { BrewFocus, PicksResponse, Tier } from "@/types/picks";
import type { AccessoryRole, Setup } from "@/lib/compat/types";

type State = { status: "loading" | "done" | "error"; data?: PicksResponse };

// Shared across mounts so toggling back to a set is instant.
const memo = new Map<string, PicksResponse>();

/**
 * Real-product picks for one equipment type, checked for compatibility against the user's setup.
 * `attempt`: bump to retry after an error. `role`: for accessories, just one type (e.g. tampers).
 */
export function usePicks(type: EquipmentType | undefined, focus: BrewFocus, tier: Tier, setup: Setup, attempt = 0, role?: AccessoryRole) {
  const setupJson = JSON.stringify(setup);
  const key = `${type}|${focus}|${tier}|${setupJson}|${role ?? ""}`;
  const [state, setState] = useState<State>(() => ({ status: memo.has(key) ? "done" : "loading", data: memo.get(key) }));

  useEffect(() => {
    if (!type) return;
    const cached = memo.get(key);
    if (cached) return setState({ status: "done", data: cached });

    const ctrl = new AbortController();
    setState({ status: "loading" });
    fetch("/api/picks", {
      method: "POST",
      signal: ctrl.signal,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type, focus, tier, setup: JSON.parse(setupJson), role }),
    })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((data: PicksResponse) => {
        if (data.picks.length) memo.set(key, data);
        setState({ status: "done", data });
      })
      .catch((e) => e.name !== "AbortError" && setState({ status: "error" }));
    return () => ctrl.abort();
  }, [key, type, focus, tier, setupJson, attempt, role]);

  return state;
}
