import { useEffect, useMemo, useState } from "react";
import { Package, RotateCw } from "lucide-react";
import type { EquipmentType } from "@/types/equipment";
import type { InventoryItem, InventoryListing, InventoryResponse } from "@/types/inventory";
import { ProductImage } from "@/components/equipment/ProductImage";
import { ACCESSORY_ROLES } from "@/lib/accessoryRoles";
import { formatPrice } from "@/lib/format";
import { cn } from "@/lib/cn";

/**
 * Debug page: every product we recommend (and the gear we only know specs for), with all the data
 * we hold on it. Not linked anywhere; reach it at /inventory.
 */
const TYPES: { type: EquipmentType; label: string }[] = [
  { type: "espresso-machine", label: "Espresso machines" },
  { type: "grinder", label: "Grinders" },
  { type: "scale", label: "Scales" },
  { type: "brewer", label: "Brewers" },
  { type: "kettle", label: "Kettles" },
  { type: "accessory", label: "Accessories" },
];

const money = (m?: { amount: number; currency: string }) => (m ? formatPrice(m.amount, m.currency) : "—");
const stars = (n: number) => "★".repeat(n) + "☆".repeat(3 - n);
const yesNo = (v?: boolean) => (v === undefined ? "?" : v ? "yes" : "no");

function useNoIndex() {
  useEffect(() => {
    const meta = document.createElement("meta");
    meta.name = "robots";
    meta.content = "noindex, nofollow";
    document.head.appendChild(meta);
    const title = document.title;
    document.title = "Inventory (debug) — Brewbench";
    return () => {
      meta.remove();
      document.title = title;
    };
  }, []);
}

export function Inventory() {
  useNoIndex();
  const [type, setType] = useState<EquipmentType>(() => (new URLSearchParams(location.search).get("type") as EquipmentType) || "espresso-machine");
  const [refresh, setRefresh] = useState(0);
  const [state, setState] = useState<{ status: "loading" | "done" | "error"; data?: InventoryResponse; error?: string }>({ status: "loading" });
  const [query, setQuery] = useState("");
  const [role, setRole] = useState("");
  const [tier, setTier] = useState("");
  const [showKnown, setShowKnown] = useState(false);
  const [openAll, setOpenAll] = useState(false);

  useEffect(() => {
    const url = new URL(location.href);
    url.searchParams.set("type", type);
    history.replaceState(null, "", url);
    setRole("");
    const ctrl = new AbortController();
    setState({ status: "loading" });
    fetch(`/api/inventory?type=${type}${refresh ? "&refresh=1" : ""}`, { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((data: InventoryResponse) => setState({ status: "done", data }))
      .catch((e) => e.name !== "AbortError" && setState({ status: "error", error: String(e) }));
    return () => ctrl.abort();
  }, [type, refresh]);

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (state.data?.items ?? []).filter(
      (i) =>
        (showKnown || i.curated) &&
        (!q || `${i.brand} ${i.model} ${i.specId ?? ""}`.toLowerCase().includes(q)) &&
        (!role || (i.spec?.kind === "accessory" && i.spec.role === role)) &&
        (!tier || i.tier === tier),
    );
  }, [state.data, query, role, tier, showKnown]);

  const all = state.data?.items ?? [];
  const curatedCount = all.filter((i) => i.curated).length;
  const unbuyable = all.filter((i) => i.curated && !i.best?.buyable).length;

  return (
    <div className="container-page space-y-6 py-10">
      <header className="space-y-2">
        <p className="eyebrow">Debug · not linked from the site</p>
        <h1 className="text-4xl">Inventory</h1>
        <p className="text-sm text-roast">
          Every product we recommend, with its spec, our copy, the audit reference and every store listing we matched. Listings are
          cached on the server for 6 hours; Refresh looks them up again.
        </p>
      </header>

      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Type">
        {TYPES.map((t) => (
          <button
            key={t.type}
            type="button"
            role="radio"
            aria-checked={type === t.type}
            onClick={() => setType(t.type)}
            className={cn(
              "h-9 rounded-full px-4 text-sm font-medium transition-colors",
              type === t.type ? "bg-espresso text-cream" : "bg-milk text-espresso shadow-card hover:bg-oat",
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-3 text-sm">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search brand, model or spec id"
          className="h-9 w-64 rounded-full border border-foam bg-milk px-4"
        />
        {type === "accessory" && (
          <select value={role} onChange={(e) => setRole(e.target.value)} className="h-9 rounded-full border border-foam bg-milk px-3">
            <option value="">All accessory types</option>
            {ACCESSORY_ROLES.map((r) => (
              <option key={r.role} value={r.role}>
                {r.plural}
              </option>
            ))}
          </select>
        )}
        <select value={tier} onChange={(e) => setTier(e.target.value)} className="h-9 rounded-full border border-foam bg-milk px-3">
          <option value="">All budgets</option>
          <option value="value">Value</option>
          <option value="mid">Mid</option>
          <option value="premium">Premium</option>
        </select>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={showKnown} onChange={(e) => setShowKnown(e.target.checked)} />
          Include gear we know but don't recommend
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={openAll} onChange={(e) => setOpenAll(e.target.checked)} />
          Expand all
        </label>
        <button
          type="button"
          onClick={() => setRefresh((n) => n + 1)}
          className="ml-auto flex h-9 items-center gap-2 rounded-full bg-milk px-4 shadow-card hover:bg-oat"
        >
          <RotateCw size={14} aria-hidden /> Refresh listings
        </button>
      </div>

      {state.status === "loading" && <p className="text-roast">Looking up every listing… this can take a minute the first time.</p>}
      {state.status === "error" && <p className="text-berry">Couldn't load the inventory: {state.error}</p>}
      {state.status === "done" && (
        <>
          <p className="text-sm text-roast">
            Showing {items.length} · {curatedCount} recommended · {all.length - curatedCount} known only ·{" "}
            <span className={unbuyable ? "text-berry" : ""}>{unbuyable} recommended with no US listing</span> · generated{" "}
            {new Date(state.data!.generatedAt).toLocaleString()}
          </p>
          <div className="space-y-3">
            {items.map((i) => (
              <ItemRow key={`${i.brand}|${i.model}|${i.specId}`} item={i} open={openAll} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function ItemRow({ item: i, open }: { item: InventoryItem; open: boolean }) {
  return (
    <details open={open} className="rounded-lg bg-milk shadow-card">
      <summary className="flex cursor-pointer list-none items-center gap-4 p-3">
        <ProductImage src={i.imageUrl} alt="" fallbackIcon={Package} className="size-14 shrink-0 rounded-sm" iconSize={18} />
        <div className="min-w-0 flex-1">
          <p className="font-medium">
            {i.brand} {i.model}
            {!i.curated && <span className="ml-2 rounded-full bg-oat px-2 py-0.5 text-xs text-roast">known only</span>}
            {i.curated && !i.best?.buyable && <span className="ml-2 rounded-full bg-berry/15 px-2 py-0.5 text-xs text-berry">no US listing</span>}
          </p>
          <p className="text-xs text-roast">
            {[
              i.spec?.kind === "accessory" ? ACCESSORY_ROLES.find((r) => r.role === (i.spec as { role: string }).role)?.label : undefined,
              i.tier,
              i.focus?.join("/"),
              i.specId,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
        <div className="hidden w-28 text-right text-sm sm:block">
          <div className="num font-medium">{money(i.best?.price)}</div>
          <div className="text-xs text-roast">{i.best?.seller ?? ""}</div>
        </div>
        <div className="hidden w-28 text-right text-xs text-roast md:block">
          {i.rating ? `${i.rating.value.toFixed(1)}★ (${i.rating.count})` : "no ratings"}
          <div>{i.curated ? `${i.offers} retailer${i.offers === 1 ? "" : "s"}` : ""}</div>
        </div>
        <div className="hidden w-20 text-right text-xs text-roast md:block" title="Audit reference reputation">
          {i.reference ? stars(i.reference.reputation) : "—"}
        </div>
      </summary>

      <div className="grid gap-6 border-t border-foam p-4 text-sm lg:grid-cols-2">
        <section className="space-y-3">
          {i.why && <Field label="Why we pick it">{i.why}</Field>}
          {i.verdict && <Field label="Our take">{i.verdict}</Field>}
          {i.reference && (
            <Field label="Audit reference">
              ~${i.reference.priceUsd} · reputation {stars(i.reference.reputation)}
              {i.reference.note ? ` · ${i.reference.note}` : ""}
            </Field>
          )}
          {i.rating && (
            <Field label="Buyer rating">
              {i.rating.value.toFixed(2)}★ from {i.rating.count} reviews across {i.rating.retailers} retailer(s)
            </Field>
          )}
          {i.aliases?.length ? <Field label="Aliases (matching owned gear)">{i.aliases.join(", ")}</Field> : null}
          {i.description && (
            <Field label="Store description">
              <span className="line-clamp-6 whitespace-pre-line">{i.description}</span>
            </Field>
          )}
          {i.features?.length ? (
            <Field label="Features">
              <ul className="list-disc pl-5">
                {i.features.map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
            </Field>
          ) : null}
        </section>

        <section className="space-y-3">
          <Field label="Spec & compatibility attributes">
            {i.spec ? (
              <table className="w-full text-xs">
                <tbody>
                  {Object.entries(i.spec).map(([k, v]) => (
                    <tr key={k} className="border-b border-foam/60 align-top">
                      <td className="py-1 pr-3 font-medium text-roast">{k}</td>
                      <td className="num py-1 break-all">{typeof v === "object" ? JSON.stringify(v) : String(v)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <span className="text-berry">No spec — compatibility can't be checked.</span>
            )}
          </Field>
          {i.curated && (
            <Field label="Catalog search">
              {i.found} results, {i.listings.length} confirmed as this product · providers:{" "}
              {Object.entries(i.providers)
                .map(([k, v]) => `${k} ${v}`)
                .join(", ") || "—"}
            </Field>
          )}
        </section>

        {i.curated && (
          <section className="lg:col-span-2">
            <Field label={`Listings (${i.listings.length})`}>
              {i.listings.length ? <Listings rows={i.listings} best={i.best} /> : <span className="text-roast">None found.</span>}
            </Field>
            {i.rejected.length > 0 && (
              <details className="mt-3">
                <summary className="cursor-pointer text-xs text-roast">Search results rejected as not this product ({i.rejected.length})</summary>
                <ul className="mt-1 list-disc pl-5 text-xs text-roast">
                  {i.rejected.map((r, k) => (
                    <li key={k}>{r}</li>
                  ))}
                </ul>
              </details>
            )}
          </section>
        )}
      </div>
    </details>
  );
}

function Listings({ rows, best }: { rows: InventoryListing[]; best?: InventoryListing }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-xs">
        <thead className="text-left text-roast">
          <tr>
            <th className="py-1 pr-3">Seller</th>
            <th className="pr-3">Title</th>
            <th className="pr-3">Price</th>
            <th className="pr-3">Shipping</th>
            <th className="pr-3">Rating</th>
            <th className="pr-3">In stock</th>
            <th className="pr-3">Ships to US</th>
            <th className="pr-3">Buyable</th>
            <th className="pr-3">Options</th>
            <th>Source</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((l, k) => (
            <tr key={k} className={cn("border-t border-foam/60 align-top", best && l.url === best.url && "bg-sage/10")}>
              <td className="py-1 pr-3">
                {l.url ? (
                  <a href={l.url} target="_blank" rel="noreferrer" className="underline">
                    {l.seller ?? "?"}
                  </a>
                ) : (
                  l.seller ?? "?"
                )}
                {best && l.url === best.url && <span className="ml-1 text-sage">(default)</span>}
                {l.foreign && <span className="ml-1 text-[#7a5a12]">abroad</span>}
              </td>
              <td className="max-w-xs pr-3">{l.title}</td>
              <td className="num pr-3">{money(l.price)}</td>
              <td className="num pr-3">{money(l.shippingCost)}</td>
              <td className="pr-3">{l.rating ? `${l.rating.value}★ (${l.rating.count})` : "—"}</td>
              <td className="pr-3">{yesNo(l.available)}</td>
              <td className="pr-3">{yesNo(l.shipsToBuyer)}</td>
              <td className={cn("pr-3", !l.buyable && "text-berry")}>{l.buyable ? "yes" : "no"}</td>
              <td className="pr-3">{l.options?.map((o) => `${o.name}: ${o.values.join(", ")}`).join(" · ") || "—"}</td>
              <td>
                {l.source}
                {l.condition ? ` · ${l.condition}` : ""}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-roast">{label}</p>
      <div>{children}</div>
    </div>
  );
}
