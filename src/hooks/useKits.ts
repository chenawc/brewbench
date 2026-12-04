import { useEffect, useState } from "react";
import type { EquipmentType } from "@/types/equipment";
import type { KitStyle, KitsResponse } from "@/types/kits";
import type { Setup } from "@/lib/compat/types";

type State = { status: "loading" | "done" | "error"; data?: KitsResponse };
const memo = new Map<string, KitsResponse>();

/**
 * Complete, mutually compatible kits at several budgets, built around the user's gear and cart.
 * Re-fetches whenever the setup, covered types or cart contents change.
 */
export function useKits(style: KitStyle, setup: Setup, coveredTypes: EquipmentType[], exclude: string[], attempt = 0) {
  const body = JSON.stringify({ style, setup, ownedTypes: [...coveredTypes].sort(), exclude: [...exclude].sort() });
  const [state, setState] = useState<State>(() => ({ status: memo.has(body) ? "done" : "loading", data: memo.get(body) }));

  useEffect(() => {
    const cached = memo.get(body);
    if (cached) return setState({ status: "done", data: cached });
    const ctrl = new AbortController();
    setState({ status: "loading" });
    fetch("/api/kits", { method: "POST", signal: ctrl.signal, headers: { "Content-Type": "application/json" }, body })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((data: KitsResponse) => {
        if (data.kits.length) memo.set(body, data);
        setState({ status: "done", data });
      })
      .catch((e) => e.name !== "AbortError" && setState({ status: "error" }));
    return () => ctrl.abort();
  }, [body, attempt]);

  return state;
}
