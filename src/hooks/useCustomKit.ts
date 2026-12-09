import { useEffect, useState } from "react";
import type { EquipmentType } from "@/types/equipment";
import type { CustomKitResponse, KitStyle } from "@/types/kits";
import type { Setup } from "@/lib/compat/types";

type State = { status: "idle" | "loading" | "done" | "error"; data?: CustomKitResponse };
const memo = new Map<string, CustomKitResponse>();

/**
 * One kit built to the user's own budget (USD), on the same rules as the other kits.
 * Idle until a budget is given; re-builds when the setup, cart or style change.
 */
export function useCustomKit(style: KitStyle, setup: Setup, coveredTypes: EquipmentType[], exclude: string[], budget: number | undefined, attempt = 0) {
  const body = budget
    ? JSON.stringify({ style, setup, ownedTypes: [...coveredTypes].sort(), exclude: [...exclude].sort(), budget })
    : "";
  const [state, setState] = useState<State>(() => (body && memo.has(body) ? { status: "done", data: memo.get(body) } : { status: "idle" }));

  useEffect(() => {
    if (!body) return setState({ status: "idle" });
    const cached = memo.get(body);
    if (cached) return setState({ status: "done", data: cached });
    const ctrl = new AbortController();
    setState({ status: "loading" });
    fetch("/api/kits/custom", { method: "POST", signal: ctrl.signal, headers: { "Content-Type": "application/json" }, body })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((data: CustomKitResponse) => {
        if (data.kit) memo.set(body, data);
        setState({ status: "done", data });
      })
      .catch((e) => e.name !== "AbortError" && setState({ status: "error" }));
    return () => ctrl.abort();
  }, [body, attempt]);

  return state;
}
