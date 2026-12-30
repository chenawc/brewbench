import { useState } from "react";
import { Link } from "react-router-dom";
import { ChevronLeft, ChevronRight, RotateCw, ShoppingBag, X } from "lucide-react";
import { useEquipment } from "@/hooks/useEquipment";
import { useCart } from "@/hooks/useCart";
import { useKits } from "@/hooks/useKits";
import { useCustomKit } from "@/hooks/useCustomKit";
import { recommend } from "@/lib/recommend";
import type { KitStyle } from "@/types/kits";
import { KitCard } from "@/components/kits/KitCard";
import { Button, buttonStyles } from "@/components/ui";
import { formatPrice } from "@/lib/format";
import { cn } from "@/lib/cn";
import { track } from "@/lib/analytics";

const styleLabel: Record<KitStyle, string> = { espresso: "Espresso", filter: "Filter", both: "Both" };

/**
 * Recommended kits: complete, compatible setups at 3–5 budgets (plus one to the user's own budget),
 * built around the user's gear. One kit is shown at a time.
 */
export function Kits() {
  const [items] = useEquipment();
  const cart = useCart();
  // Kits build on owned gear AND the cart, wherever items were added (Explore gear, kits, …).
  const setup = recommend(items, cart.items).setup;
  const coveredTypes = [
    ...new Set([...items.map((i) => i.type), ...cart.items.filter((c) => c.type !== "accessory").map((c) => c.type)]),
  ];
  const exclude = cart.items.map((c) => `${c.brand} ${c.model}`);
  const hasMachine = coveredTypes.includes("espresso-machine");
  const hasFilter = coveredTypes.includes("brewer") || coveredTypes.includes("kettle") || !!setup.machine?.spec.alsoBrews;
  const inferred: KitStyle = hasMachine ? (hasFilter ? "both" : "espresso") : hasFilter ? "filter" : "espresso";
  const [style, setStyle] = useState<KitStyle | undefined>();
  const active = style ?? inferred;
  const [retry, setRetry] = useState(0);
  const { status, data } = useKits(active, setup, coveredTypes, exclude, retry);
  const [notice, setNotice] = useState<string>();
  // A kit built to the user's own budget, shown alongside the others.
  const [budgetInput, setBudgetInput] = useState("");
  const [budget, setBudget] = useState<number>();
  const custom = useCustomKit(active, setup, coveredTypes, exclude, budget);

  // One kit at a time: picked from the summary, or cycled with the arrows.
  const all = [...(data?.kits ?? []), ...(custom.data?.kit ? [custom.data.kit] : [])];
  const [selected, setSelected] = useState<string>();
  const index = Math.max(0, all.findIndex((k) => k.id === selected));
  const current = all[index];

  const pickKit = (id: string) => {
    if (id !== current?.id) track("kit_select", { kit: id });
    setSelected(id);
  };

  const max = Math.max(1, ...all.map((k) => k.total.amount));

  return (
    <div className="container-page space-y-10 py-12 sm:py-16">
      <header className="space-y-4">
        <p className="eyebrow">Complete setups</p>
        <h1 className="text-4xl sm:text-5xl">Recommended kits</h1>
        <p className="max-w-2xl text-lg text-roast">
          {items.length || cart.items.length ? (
            <>
              Everything you're missing, built around{" "}
              {items.length > 0 && <>your {items.map((i) => `${i.brand} ${i.model}`).join(", ")}</>}
              {items.length > 0 && cart.items.length > 0 && " and "}
              {cart.items.length > 0 && (
                <>
                  the{" "}
                  <button type="button" onClick={() => cart.setOpen(true)} className="text-crema underline underline-offset-2 hover:text-crema-deep">
                    {cart.items.length} item{cart.items.length === 1 ? "" : "s"} in your cart
                  </button>
                </>
              )}
              . Every item in a kit is checked against all of that and the rest of the kit.
            </>
          ) : (
            <>
              Complete setups from scratch. <Link to="/my-equipment" className="text-crema underline">Add what you own</Link> and
              we'll build around it.
            </>
          )}
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm font-medium text-roast">Kits for</span>
          <div className="inline-flex rounded-full bg-oat p-1" role="radiogroup" aria-label="Brew style">
            {(["espresso", "filter", "both"] as KitStyle[]).map((s) => (
              <button
                key={s}
                type="button"
                role="radio"
                aria-checked={active === s}
                onClick={() => {
                  if (s !== active) track("brew_style_select", { option: s, click_location: "kits" });
                  setStyle(s);
                }}
                className={cn(
                  "h-9 rounded-full px-4 text-sm font-medium transition-colors",
                  active === s ? "bg-milk text-espresso shadow-card" : "text-roast hover:text-espresso",
                )}
              >
                {styleLabel[s]}
              </button>
            ))}
          </div>
        </div>
      </header>

      {notice && (
        <div className="flex items-center gap-3 rounded-lg bg-sage/15 px-4 py-3 text-sm ring-1 ring-sage/30" role="status">
          <ShoppingBag size={16} className="shrink-0 text-[#4d6649] dark:text-sage" aria-hidden />
          <p className="flex-1">{notice}</p>
          <button type="button" onClick={() => cart.setOpen(true)} className="font-medium text-crema hover:text-crema-deep">
            Review cart
          </button>
          <button type="button" onClick={() => setNotice(undefined)} aria-label="Dismiss" className="grid size-8 place-items-center rounded-full hover:bg-milk">
            <X size={14} aria-hidden />
          </button>
        </div>
      )}

      {status === "loading" && (
        <div className="space-y-4" role="status" aria-label="Building kits">
          <p className="text-sm text-roast">Building compatible kits and checking live prices…</p>
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-64 animate-pulse rounded-xl bg-milk shadow-card" />
          ))}
        </div>
      )}

      {status === "error" && (
        <div className="flex flex-col items-center gap-3 rounded-lg bg-oat px-6 py-12 text-center">
          <p className="text-roast">We couldn't build kits just now.</p>
          <Button variant="secondary" onClick={() => {
              track("retry_click", { click_location: "kits" });
              setRetry((r) => r + 1);
            }}>
            <RotateCw size={16} aria-hidden /> Try again
          </Button>
        </div>
      )}

      {status === "done" && data && data.kits.length === 0 && (
        <div className="rounded-xl bg-oat px-6 py-14 text-center">
          <h2 className="text-2xl">You've got the essentials</h2>
          <p className="mt-2 text-roast">
            Between your gear{cart.items.length ? " and your cart" : ""}, nothing's missing for {styleLabel[active].toLowerCase()}. Try another
            style, or browse upgrades.
          </p>
          <Link to="/explore" className={cn(buttonStyles(), "mt-4")}>
            Explore gear
          </Link>
        </div>
      )}

      {status === "done" && data && data.kits.length > 0 && current && (
        <>
          {/* Summary: every kit's total at a glance; pick one to see it, or build one to your own budget. */}
          <section aria-label="Kit budgets" className="rounded-lg bg-milk p-5 shadow-card">
            <p className="mb-3 text-sm font-medium">
              {data.kits.length} kits from {formatPrice(data.kits[0].total.amount)} to {formatPrice(data.kits[data.kits.length - 1].total.amount)}.
              <span className="font-normal text-roast"> Pick one to see what's in it.</span>
            </p>
            <ul className="space-y-1">
              {all.map((k) => {
                const on = k.id === current.id;
                return (
                  <li key={k.id}>
                    <button
                      type="button"
                      aria-pressed={on}
                      onClick={() => pickKit(k.id)}
                      className={cn(
                        "group grid w-full grid-cols-[130px_1fr_auto] items-center gap-3 rounded-md px-2 py-1.5 text-left text-sm transition-colors",
                        on ? "bg-oat" : "hover:bg-oat/60",
                      )}
                    >
                      <span className={cn("truncate font-medium", on ? "text-espresso" : "group-hover:text-crema")}>{k.name}</span>
                      <span className="h-2.5 rounded-full bg-oat">
                        <span
                          className={cn("block h-full rounded-full", k.id === "custom" ? "bg-sage" : "bg-crema")}
                          style={{ width: `${Math.min(100, (k.total.amount / max) * 100)}%` }}
                        />
                      </span>
                      <span className="num w-20 text-right">{formatPrice(k.total.amount, k.total.currency)}</span>
                    </button>
                  </li>
                );
              })}
            </ul>

            <form
              className="mt-4 flex flex-wrap items-center gap-2 border-t border-foam pt-4"
              onSubmit={(e) => {
                e.preventDefault();
                const n = Math.round(Number(budgetInput.replace(/[^0-9.]/g, "")));
                if (n >= 10 && n <= 50000) {
                  track("kit_budget_submit", { budget: n, option: active });
                  setBudget(n);
                  setSelected("custom");
                }
              }}
            >
              <label htmlFor="kit-budget" className="text-sm font-medium">
                Or build one to your budget
              </label>
              <div className="flex h-10 items-center rounded-full border border-foam bg-cream pl-4 focus-within:ring-2 focus-within:ring-crema">
                <span className="text-roast" aria-hidden>
                  $
                </span>
                <input
                  id="kit-budget"
                  inputMode="numeric"
                  value={budgetInput}
                  onChange={(e) => setBudgetInput(e.target.value)}
                  placeholder="1,500"
                  className="num w-24 bg-transparent px-1 outline-none"
                  aria-describedby="kit-budget-help"
                />
              </div>
              <Button type="submit" variant="secondary" disabled={custom.status === "loading"}>
                {custom.status === "loading" ? "Building…" : budget ? "Rebuild" : "Build my kit"}
              </Button>
              <span id="kit-budget-help" className="text-xs text-roast">
                {custom.status === "loading"
                  ? "Finding the best compatible kit within your budget…"
                  : custom.status === "error"
                    ? "We couldn't build that kit just now. Try again."
                    : custom.status === "done" && !custom.data?.kit
                      ? "We couldn't build a kit for that budget."
                      : "Any amount from $10 to $50,000."}
              </span>
            </form>
          </section>

          {/* One kit at a time, with arrows to cycle through them. */}
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm text-roast">
              Kit {index + 1} of {all.length}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => pickKit(all[(index - 1 + all.length) % all.length].id)}
                aria-label="Previous kit"
                className="grid size-11 place-items-center rounded-full bg-milk shadow-card transition-colors hover:bg-oat"
              >
                <ChevronLeft size={20} aria-hidden />
              </button>
              <button
                type="button"
                onClick={() => pickKit(all[(index + 1) % all.length].id)}
                aria-label="Next kit"
                className="grid size-11 place-items-center rounded-full bg-milk shadow-card transition-colors hover:bg-oat"
              >
                <ChevronRight size={20} aria-hidden />
              </button>
            </div>
          </div>

          <KitCard
            // New contents → fresh selection state.
            key={`${active}-${current.id}-${current.items.map((i) => i.model).join("|")}`}
            kit={current}
            onAdded={(n) => setNotice(`Added ${n} item${n === 1 ? "" : "s"} to your cart. The kits now build on what's in your cart.`)}
          />
        </>
      )}
    </div>
  );
}
