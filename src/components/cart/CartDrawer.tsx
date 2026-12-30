import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, ArrowUpRight, Check, ShoppingBag, Trash2, X } from "lucide-react";
import { useCart } from "@/hooks/useCart";
import type { CartItem } from "@/types/cart";
import { useEquipment } from "@/hooks/useEquipment";
import { cartWants, checkCart, sizeIsCurrent } from "@/lib/cartCheck";
import { recommend } from "@/lib/recommend";
import { equipmentTypeById } from "@/data/equipmentTypes";
import { ProductImage } from "@/components/equipment/ProductImage";
import { BudgetDonut } from "@/components/viz";
import { OrderOptions } from "@/components/explore/OrderOptions";
import { buttonStyles } from "@/components/ui";
import { formatPrice } from "@/lib/format";
import { cn } from "@/lib/cn";
import { trackStoreClick } from "@/lib/analytics";
import { sellerName } from "@/lib/english";

/** "Buy this size at NORMCOREWARES" when the link goes straight to the variant that fits. */
function buyLabel(p: CartItem["product"], current: boolean): string {
  const exact = current && p.order?.some((o) => o.kind === "fit" || o.kind === "set");
  const seller = sellerName(p.seller, p.url);
  return `Buy ${exact ? "this size " : ""}${seller ? `at ${seller}` : "from seller"}`;
}

/** Right-hand drawer to review the cart: items, compatibility issues, setup check, spend and subtotal. */
export function CartDrawer() {
  const cart = useCart();
  const [owned] = useEquipment();
  const panelRef = useRef<HTMLDivElement>(null);
  const { open, setOpen, items } = cart;
  const close = () => setOpen(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    panelRef.current?.querySelector<HTMLElement>("button")?.focus();
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, setOpen]);

  const issues = checkCart(owned, items);
  const wants = cartWants(owned, items);
  const rec = recommend(owned, items);
  const essentials = rec.sets.filter((s) => s.essential);
  const missing = essentials.filter((s) => !s.filled && !(s.type === "accessory" && s.inCart.length));

  // Totals per currency (listings can differ).
  const totals = new Map<string, number>();
  items.forEach((i) => i.product.price && totals.set(i.product.price.currency, (totals.get(i.product.price.currency) ?? 0) + i.product.price.amount));
  const unpriced = items.filter((i) => !i.product.price).length;
  const main = [...totals].sort((a, b) => b[1] - a[1])[0];
  const byType = new Map<string, number>();
  items.forEach((i) => {
    if (i.product.price?.currency === main?.[0]) {
      const label = equipmentTypeById[i.type].label;
      byType.set(label, (byType.get(label) ?? 0) + i.product.price.amount);
    }
  });

  return (
    <div className={cn("fixed inset-0 z-40", !open && "pointer-events-none")} aria-hidden={!open}>
      <div
        className={cn("absolute inset-0 bg-espresso/30 transition-opacity duration-[var(--dur-base)] dark:bg-black/50", open ? "opacity-100" : "opacity-0")}
        onClick={close}
      />
      <div
        ref={panelRef}
        id="cart-drawer"
        role="dialog"
        aria-modal="true"
        aria-label="Your cart"
        className={cn(
          "absolute inset-y-3 right-3 flex w-[min(440px,calc(100vw-24px))] flex-col rounded-xl bg-milk shadow-lift",
          "transition-[transform,visibility] duration-[var(--dur-base)] ease-[var(--ease-settle)]",
          open ? "visible translate-x-0" : "invisible translate-x-[calc(100%+24px)]",
        )}
      >
        <div className="flex items-center justify-between border-b border-foam px-5 py-4">
          <div>
            <p className="eyebrow">Your cart</p>
            <p className="text-sm text-roast">
              <span className="num text-espresso">{items.length}</span> item{items.length === 1 ? "" : "s"}
            </p>
          </div>
          <button type="button" onClick={close} aria-label="Close cart" className="grid size-10 place-items-center rounded-full hover:bg-oat">
            <X size={20} aria-hidden />
          </button>
        </div>

        {items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 px-8 text-center">
            <span className="grid size-16 place-items-center rounded-full bg-oat text-crema">
              <ShoppingBag size={28} aria-hidden />
            </span>
            <h2 className="text-xl">Your cart is empty</h2>
            <p className="text-sm text-roast">Add picks from Explore gear. We'll keep checking that everything works together.</p>
            <Link to="/explore" onClick={close} className={cn(buttonStyles(), "mt-2")}>
              Explore gear
            </Link>
          </div>
        ) : (
          <>
            <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
              {/* Setup check */}
              {essentials.length > 0 && (
                <section className="rounded-md bg-oat/70 p-4 text-sm" aria-label="Setup check">
                  <p className="mb-2 font-medium">{missing.length ? "Your setup after this order" : "Your setup is complete"}</p>
                  <ul className="flex flex-wrap gap-1.5">
                    {essentials.map((s) => {
                      const done = !missing.includes(s);
                      return (
                        <li
                          key={s.type}
                          className={cn(
                            "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium",
                            done ? "bg-sage/20 text-[#4d6649] dark:text-sage" : "bg-milk text-roast ring-1 ring-foam",
                          )}
                        >
                          {done ? <Check size={12} strokeWidth={3} aria-hidden /> : <span className="size-2 rounded-full bg-crema" aria-hidden />}
                          {s.title}
                          <span className="sr-only">{done ? "(covered)" : "(still needed)"}</span>
                        </li>
                      );
                    })}
                  </ul>
                  {missing.length > 0 && (
                    <p className="mt-2 text-xs text-roast">
                      Still essential: {missing.map((s) => s.title.toLowerCase()).join(", ")}.{" "}
                      <Link to="/explore" onClick={close} className="font-medium text-crema underline">
                        See picks
                      </Link>
                    </p>
                  )}
                </section>
              )}

              {/* Items */}
              <ul className="space-y-3">
                {items.map((i) => {
                  const T = equipmentTypeById[i.type];
                  return (
                    <li key={i.id} className="rounded-lg border border-foam p-3">
                      <div className="flex gap-3">
                        <ProductImage src={i.product.imageUrl} alt="" fallbackIcon={T.icon} className="size-20 shrink-0 rounded-md border border-foam" iconSize={24} />
                        <div className="min-w-0 flex-1">
                          <p className="eyebrow">{T.label}</p>
                          <p className="font-semibold leading-snug">
                            {i.brand} {i.model}
                          </p>
                          <p className="mt-0.5 text-sm text-roast">
                            {i.product.price ? <span className="num text-espresso">{formatPrice(i.product.price.amount, i.product.price.currency)}</span> : "Price at seller"}
                            {i.product.seller && <> · {sellerName(i.product.seller, i.product.url)}</>}
                          </p>
                          {/* While a stale size is being fixed (or if no store has it), say which size to choose. */}
                          <OrderOptions order={sizeIsCurrent(i.product, wants[i.id]) ? i.product.order : undefined} want={wants[i.id]} className="mt-1.5" />
                        </div>
                        <button
                          type="button"
                          onClick={() => cart.remove(i.id)}
                          aria-label={`Remove ${i.brand} ${i.model}`}
                          className="grid size-9 shrink-0 place-items-center self-start rounded-full text-roast transition-colors hover:bg-berry/10 hover:text-berry"
                        >
                          <Trash2 size={16} aria-hidden />
                        </button>
                      </div>
                      {issues[i.id] && (
                        <ul className="mt-3 space-y-1 rounded-sm bg-honey/15 px-3 py-2">
                          {issues[i.id].map((iss) => (
                            <li key={iss.text} className="flex items-start gap-1.5 text-xs text-[#7a5a12] dark:text-honey">
                              <AlertTriangle size={12} className="mt-0.5 shrink-0" aria-hidden />
                              {iss.text}
                            </li>
                          ))}
                        </ul>
                      )}
                      {i.product.url && (
                        <a
                          href={i.product.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => trackStoreClick("cart", i)}
                          className="mt-2 inline-flex items-center gap-1 text-sm font-medium text-crema hover:text-crema-deep"
                        >
                          {buyLabel(i.product, sizeIsCurrent(i.product, wants[i.id]))} <ArrowUpRight size={14} aria-hidden />
                        </a>
                      )}
                    </li>
                  );
                })}
              </ul>

              {/* Where the money goes */}
              {byType.size >= 2 && main && (
                <section className="rounded-lg bg-milk p-4 shadow-card" aria-label="Spend by category">
                  <p className="mb-3 text-sm font-medium">Where your budget goes</p>
                  <BudgetDonut size={140} slices={[...byType].map(([label, value]) => ({ label, value }))} />
                </section>
              )}
            </div>

            {/* Footer */}
            <div className="space-y-3 border-t border-foam px-5 py-4">
              <div className="flex items-baseline justify-between">
                <span className="text-sm text-roast">Subtotal</span>
                <span className="num font-display text-2xl">
                  {[...totals].map(([cur, amt]) => formatPrice(amt, cur)).join(" + ") || "—"}
                </span>
              </div>
              <p className="text-xs text-roast">
                Prices come from each seller{unpriced ? `; ${unpriced} item${unpriced === 1 ? " has" : "s have"} no listed price` : ""}. You check out on
                their sites using the Buy links.
              </p>
              <div className="flex gap-2">
                <Link to="/explore" onClick={close} className={cn(buttonStyles({ variant: "secondary" }), "flex-1 text-sm")}>
                  Keep shopping
                </Link>
                <button type="button" onClick={cart.clear} className={cn(buttonStyles({ variant: "ghost" }), "text-sm")}>
                  Clear cart
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
