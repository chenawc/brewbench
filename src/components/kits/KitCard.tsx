import { useMemo, useState } from "react";
import { Check, ChevronDown, ShieldCheck, ShoppingBag, Ruler } from "lucide-react";
import type { Kit, KitItem } from "@/types/kits";
import { trustCaution } from "@/lib/storeTrust";
import { looksForeign } from "@/lib/market";
import { cartId, type CartItem } from "@/types/cart";
import { useCart } from "@/hooks/useCart";
import { equipmentTypeById } from "@/data/equipmentTypes";
import { ProductImage } from "@/components/equipment/ProductImage";
import { FitBadge } from "@/components/explore/FitDetails";
import { OrderOptions } from "@/components/explore/OrderOptions";
import { buttonStyles } from "@/components/ui";
import { formatPrice } from "@/lib/format";
import { categoryColor, categoryOrder } from "@/lib/viz";
import type { EquipmentType } from "@/types/equipment";
import { cn } from "@/lib/cn";
import { track } from "@/lib/analytics";

/** One kit: items with checkboxes, spend split, why it works together, add all or some to cart. */
export function KitCard({ kit, highlight, onAdded }: { kit: Kit; highlight?: boolean; onAdded?: (count: number) => void }) {
  const cart = useCart();
  const ids = kit.items.map((i) => cartId(i.type, i.brand, i.model));
  const [picked, setPicked] = useState<Set<string>>(() => new Set(ids));
  const [open, setOpen] = useState(false);
  // Hovering a bar segment or an item highlights its partner.
  const [hot, setHot] = useState<EquipmentType | null>(null);

  const toAdd = kit.items.filter((_, n) => picked.has(ids[n]) && !cart.has(ids[n]));
  const allInCart = ids.every((id) => cart.has(id));
  const selectedTotal = toAdd.reduce((s, i) => s + (i.product.price?.amount ?? 0), 0);
  // Adding a kit item replaces a different cart item of the same type (you only need one grinder).
  const replaces = useMemo(
    () =>
      cart.items.filter(
        (c) => c.type !== "accessory" && toAdd.some((i) => i.type === c.type) && !ids.includes(c.id),
      ),
    [cart.items, toAdd, ids],
  );

  const addSelected = () => {
    track("kit_add", {
      kit: kit.id,
      item_count: toAdd.length,
      whole_kit: toAdd.length === kit.items.length ? "yes" : "no",
      value: Math.round(selectedTotal * 100) / 100,
      currency: kit.total.currency,
    });
    replaces.forEach((r) => cart.remove(r.id));
    toAdd.forEach((i) => {
      const item: CartItem = {
        id: cartId(i.type, i.brand, i.model),
        type: i.type,
        brand: i.brand,
        model: i.model,
        tier: i.tier,
        product: i.product,
        addedAt: new Date().toISOString(),
      };
      cart.add(item);
    });
    onAdded?.(toAdd.length);
  };

  const toggle = (id: string) =>
    setPicked((p) => {
      const next = new Set(p);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const total = kit.total.amount || 1;
  // One segment per category, in a fixed order, so every kit's bar reads the same way.
  const segments = categoryOrder
    .map((type) => {
      const its = kit.items.filter((i) => i.type === type);
      const amount = its.reduce((sum, i) => sum + (i.product.price?.amount ?? 0), 0);
      const label = type === "accessory" ? (its.length > 1 ? "Accessories" : its[0]?.role ?? "Accessory") : its[0]?.role ?? "";
      return { type, amount, label, count: its.length };
    })
    .filter((seg) => seg.count > 0 && seg.amount > 0);
  const dim = (type: EquipmentType) => hot !== null && hot !== type;

  return (
    <article id={`kit-${kit.id}`} className={cn("scroll-mt-24 rounded-xl bg-milk p-5 shadow-card sm:p-6", highlight && "ring-2 ring-crema")}>
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl">{kit.name}</h2>
          <p className="mt-1 text-sm text-roast">{kit.tagline}</p>
        </div>
        <div className="text-right">
          <p className="eyebrow">Kit total</p>
          <p className="num font-display text-3xl">{formatPrice(kit.total.amount, kit.total.currency)}</p>
          <KitStores kit={kit} />
        </div>
      </header>

      {/* Where the money goes: one fixed colour per category, matched by the dots next to each item */}
      <div
        className="mt-4 flex h-3 overflow-hidden rounded-full bg-oat"
        role="img"
        aria-label={`Spend by category: ${segments.map((seg) => `${seg.label} ${formatPrice(seg.amount, kit.total.currency)} (${Math.round((seg.amount / total) * 100)}%)`).join(", ")}`}
        onMouseLeave={() => setHot(null)}
      >
        {segments.map((seg) => (
          <span
            key={seg.type}
            title={`${seg.label}: ${formatPrice(seg.amount, kit.total.currency)} (${Math.round((seg.amount / total) * 100)}%)`}
            onMouseEnter={() => setHot(seg.type)}
            style={{ width: `${(seg.amount / total) * 100}%`, background: categoryColor[seg.type] }}
            className={cn("h-full border-r-2 border-milk transition-opacity duration-150 last:border-r-0", dim(seg.type) && "opacity-25")}
          />
        ))}
      </div>

      <ul className="mt-5 divide-y divide-foam">
        {kit.items.map((i, n) => {
          const id = ids[n];
          const inCart = cart.has(id);
          const T = equipmentTypeById[i.type];
          return (
            <li
              key={id}
              className={cn("flex items-center gap-3 py-3 transition-opacity duration-150", dim(i.type) && "opacity-50")}
              onMouseEnter={() => setHot(i.type)}
              onMouseLeave={() => setHot(null)}
            >
              <label className={cn("flex min-w-0 flex-1 cursor-pointer items-center gap-3", inCart && "cursor-default")}>
                <span
                  className={cn(
                    "grid size-5 shrink-0 place-items-center rounded-[6px] border-2",
                    inCart ? "border-sage bg-sage text-white" : picked.has(id) ? "border-crema bg-crema text-white" : "border-foam bg-milk",
                  )}
                  aria-hidden
                >
                  {(inCart || picked.has(id)) && <Check size={12} strokeWidth={3.5} />}
                </span>
                <input type="checkbox" className="sr-only" checked={inCart || picked.has(id)} disabled={inCart} onChange={() => toggle(id)} />
                <ProductImage src={i.product.imageUrl} alt="" fallbackIcon={T.icon} className="size-14 shrink-0 rounded-md border border-foam" iconSize={18} />
                <span className="min-w-0">
                  <span className="eyebrow flex items-center gap-1.5">
                    <span className="size-2 shrink-0 rounded-full" style={{ background: categoryColor[i.type] }} aria-hidden />
                    {i.role}
                  </span>
                  <span className="block truncate font-medium">
                    {i.brand} {i.model}
                  </span>
                  <span className="block truncate text-xs text-roast">{i.why}</span>
                  <StoreLine item={i} />
                  {/* The size to order (and other choices), not just in "Why these work together". */}
                  <OrderOptions order={i.product.order} want={i.fit.want} className="mt-1.5" />
                </span>
              </label>
              <div className="flex shrink-0 flex-col items-end gap-1">
                <span className="num text-sm">{i.product.price ? formatPrice(i.product.price.amount, i.product.price.currency) : "—"}</span>
                {inCart ? (
                  <span className="rounded-full bg-sage/15 px-2 py-0.5 text-[11px] font-semibold text-[#4d6649] dark:text-sage">In cart</span>
                ) : (
                  <span className="hidden sm:block">
                    <FitBadge fit={i.fit} reason />
                  </span>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      {/* Why it works together: closed by default */}
      <div className="mt-2 rounded-md bg-oat/60">
        <button
          type="button"
          onClick={() => {
            if (!open) track("kit_details_open", { kit: kit.id });
            setOpen(!open);
          }}
          aria-expanded={open}
          className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-sm font-medium"
        >
          <span className="flex items-center gap-2">
            <ShieldCheck size={16} className="text-sage" aria-hidden /> Why these work together
          </span>
          <ChevronDown size={16} className={cn("text-roast transition-transform", open && "rotate-180")} aria-hidden />
        </button>
        {open && (
          <div className="space-y-3 px-4 pb-4 text-sm">
            <p className="text-roast">
              Every item was checked against your gear and the rest of this kit with the same rules as Explore gear.
            </p>
            <ul className="space-y-1.5">
              {kit.worksTogether.map((w) => (
                <li key={w} className="flex gap-2">
                  <Check size={14} strokeWidth={2.5} className="mt-0.5 shrink-0 text-sage" aria-hidden />
                  <span>{w}</span>
                </li>
              ))}
            </ul>
            {kit.notes.length > 0 && (
              <ul className="space-y-1.5 border-t border-foam pt-3">
                {kit.notes.map((nt) => (
                  <li key={nt} className="flex gap-2 text-roast">
                    <Ruler size={14} className="mt-0.5 shrink-0 text-crema" aria-hidden />
                    <span>{nt}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      <footer className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="text-sm text-roast">
          <button type="button" className="font-medium text-crema hover:text-crema-deep" onClick={() => setPicked(new Set(ids))}>
            Select all
          </button>
          <span aria-hidden> · </span>
          <button type="button" className="font-medium text-crema hover:text-crema-deep" onClick={() => setPicked(new Set())}>
            None
          </button>
          {replaces.length > 0 && <p className="mt-1 text-xs">Replaces {replaces.map((r) => `${r.brand} ${r.model}`).join(", ")} in your cart.</p>}
        </div>
        {allInCart ? (
          <span className={cn(buttonStyles({ variant: "secondary" }), "border-sage text-[#4d6649] dark:text-sage")}>
            <Check size={16} strokeWidth={3} aria-hidden /> Whole kit in your cart
          </span>
        ) : (
          <button type="button" onClick={addSelected} disabled={!toAdd.length} className={buttonStyles()}>
            <ShoppingBag size={16} aria-hidden />
            {toAdd.length === kit.items.length
              ? "Add whole kit"
              : `Add ${toAdd.length} item${toAdd.length === 1 ? "" : "s"}`}
            {toAdd.length > 0 && <span className="num opacity-90">· {formatPrice(selectedTotal, kit.total.currency)}</span>}
          </button>
        )}
      </footer>
    </article>
  );
}

/** "Best Buy · lowest of 8 stores": where each item comes from, and that it's the lowest price we found. */
function StoreLine({ item }: { item: KitItem }) {
  const store = item.product.seller;
  if (!store) return null;
  const n = item.stores ?? 1;
  // Refurbished or from abroad only when no US store has it new, so it isn't "the lowest" of anything.
  const caveat = item.product.condition?.toLowerCase() ?? (looksForeign(item.product) ? "ships from abroad" : undefined) ?? trustCaution(item.product);
  return (
    <span className="mt-0.5 block text-xs text-roast">
      <span className="font-medium text-espresso">{store}</span>
      {caveat ? (
        <span> · {caveat}</span>
      ) : n > 1 ? (
        <span className="text-[#4d6649] dark:text-sage"> · lowest of {n} stores</span>
      ) : (
        <span> · only store selling it</span>
      )}
    </span>
  );
}

/** Under the kit total: each item is at its lowest price, and how many different stores that means. */
function KitStores({ kit }: { kit: Kit }) {
  const stores = new Set(kit.items.map((i) => i.product.seller?.toLowerCase()).filter(Boolean)).size;
  if (!stores) return null;
  return (
    <p className="mt-0.5 text-xs text-roast">
      Lowest price for each item · from {stores} {stores === 1 ? "store" : "stores"}
    </p>
  );
}
