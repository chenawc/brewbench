import { useEffect, useState } from "react";
import type { CatalogProduct, CatalogSearchResponse } from "@/types/catalog";
import type { EquipmentType } from "@/types/equipment";

type Status = "idle" | "loading" | "done" | "error";

/** Debounced lookup of real products matching brand + model (+ year) in Shopify and Channel3. */
export function useCatalogMatches(brand: string, model: string, year?: number, type?: EquipmentType, delay = 500) {
  const [results, setResults] = useState<CatalogProduct[]>([]);
  const [status, setStatus] = useState<Status>("idle");

  useEffect(() => {
    const b = brand.trim();
    const m = model.trim();
    if (b.length < 2 || m.length < 2) {
      setResults([]);
      setStatus("idle");
      return;
    }
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      setStatus("loading");
      try {
        const qs = new URLSearchParams({ brand: b, model: m, ...(year ? { year: String(year) } : {}), ...(type ? { type } : {}) });
        const res = await fetch(`/api/catalog/search?${qs}`, { signal: ctrl.signal });
        if (!res.ok) throw new Error(String(res.status));
        const body: CatalogSearchResponse = await res.json();
        setResults(body.results);
        setStatus("done");
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
        setResults([]);
        setStatus("error");
      }
    }, delay);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [brand, model, year, type, delay]);

  return { results, status };
}
