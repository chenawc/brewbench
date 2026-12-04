import { useState } from "react";
import { Link } from "react-router-dom";
import { RotateCw, ShoppingBag, X } from "lucide-react";
import { useEquipment } from "@/hooks/useEquipment";
import { useCart } from "@/hooks/useCart";
import { useKits } from "@/hooks/useKits";
import { recommend } from "@/lib/recommend";
import type { KitStyle } from "@/types/kits";
import { KitCard } from "@/components/kits/KitCard";
import { Button, buttonStyles } from "@/components/ui";
import { formatPrice } from "@/lib/format";
import { cn } from "@/lib/cn";

const styleLabel: Record<KitStyle, string> = { espresso: "Espresso", filter: "Filter", both: "Both" };

/** Recommended kits: complete, compatible setups at 3–5 budgets, built around the user's gear. */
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
  const [highlight, setHighlight] = useState<string>();
  const [notice, setNotice] = useState<string>();

  const max = Math.max(1, ...(data?.kits.map((k) => k.total.amount) ?? [1]));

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
                onClick={() => setStyle(s)}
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
          <Button variant="secondary" onClick={() => setRetry((r) => r + 1)}>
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

      {status === "done" && data && data.kits.length > 0 && (
        <>
          {/* Budget ladder: compare kit totals at a glance, jump to one */}
          <section aria-label="Kit budgets" className="rounded-lg bg-milk p-5 shadow-card">
            <p className="mb-3 text-sm font-medium">
              {data.kits.length} kits from {formatPrice(data.kits[0].total.amount)} to {formatPrice(data.kits[data.kits.length - 1].total.amount)}
            </p>
            <ul className="space-y-2">
              {data.kits.map((k) => (
                <li key={k.id}>
                  <a
                    href={`#kit-${k.id}`}
                    onClick={() => setHighlight(k.id)}
                    className="group grid grid-cols-[110px_1fr_auto] items-center gap-3 text-sm"
                  >
                    <span className="truncate font-medium group-hover:text-crema">{k.name}</span>
                    <span className="h-2.5 rounded-full bg-oat">
                      <span className="block h-full rounded-full bg-crema" style={{ width: `${(k.total.amount / max) * 100}%` }} />
                    </span>
                    <span className="num w-20 text-right">{formatPrice(k.total.amount, k.total.currency)}</span>
                  </a>
                </li>
              ))}
            </ul>
          </section>

          <div className="space-y-6">
            {data.kits.map((k) => (
              <KitCard
                // New contents → fresh selection state.
                key={`${active}-${k.id}-${k.items.map((i) => i.model).join("|")}`}
                kit={k}
                highlight={highlight === k.id}
                onAdded={(n) => setNotice(`Added ${n} item${n === 1 ? "" : "s"} to your cart. The kits below now build on what's in your cart.`)}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
