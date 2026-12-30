import { Fragment, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, Check, ChevronLeft, ChevronRight, PartyPopper, RotateCw, X } from "lucide-react";
import { equipmentTypeById } from "@/data/equipmentTypes";
import { useEquipment } from "@/hooks/useEquipment";
import { useCart } from "@/hooks/useCart";
import { checkCart } from "@/lib/cartCheck";
import type { EquipmentType } from "@/types/equipment";
import { usePicks } from "@/hooks/usePicks";
import { recommend } from "@/lib/recommend";
import type { BrewFocus, Tier } from "@/types/picks";
import { Button, buttonStyles } from "@/components/ui";
import { cn } from "@/lib/cn";
import { track, trackItems } from "@/lib/analytics";
import { PickCard, PickCardSkeleton } from "./PickCard";
import { PriceStrip } from "./PriceStrip";
import { MatchSummary } from "./MatchSummary";
import { tierLabel, tiers } from "./tiers";
import { ProductImage } from "@/components/equipment/ProductImage";
import { formatPrice } from "@/lib/format";
import { ACCESSORY_ROLES, availableRoles, defaultRole } from "@/lib/accessoryRoles";
import { inTheBox } from "@/lib/compat/included";
import type { AccessoryRole } from "@/lib/compat/types";

/** Filled dot = essential, hollow ring = optional. */
function NeedDot({ essential, onDark }: { essential: boolean; onDark?: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        "inline-block size-2 shrink-0 rounded-full",
        essential ? "bg-crema" : onDark ? "border-[1.5px] border-cream/60" : "border-[1.5px] border-roast/50",
      )}
    />
  );
}

const focusLabel = { espresso: "espresso", filter: "filter coffee", both: "espresso and filter" } as const;
const brewLabel = { espresso: "Espresso", filter: "Filter", both: "Both" } as const;

/** Toggleable sets of real-product picks, one set per equipment type the user doesn't own yet. */
export function PickSets() {
  const [items] = useEquipment();
  const cart = useCart();
  // How they brew: inferred from their gear unless they pick it here.
  const [focusChoice, setFocusChoice] = useState<BrewFocus | undefined>();
  // Recommendations reflect what they own plus what they plan to buy.
  const rec = recommend(items, cart.items, focusChoice);
  const issues = checkCart(items, cart.items);
  // Track the selected set by type: adding to the cart can reorder or remove sets.
  const [selected, setSelected] = useState<EquipmentType | undefined>();
  // Always start on "Sweet spot"; the user can switch budget from there.
  const [tier, setTier] = useState<Tier>("mid");
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const index = Math.max(0, rec.sets.findIndex((s) => s.type === selected));
  const set = rec.sets[index];
  const [retry, setRetry] = useState(0);
  // Accessories: one type at a time (tampers, or WDT tools…), so different tools aren't mixed together.
  const [chosenRole, setChosenRole] = useState<AccessoryRole | undefined>();
  const isAccessory = set?.type === "accessory";
  const roles = isAccessory ? availableRoles(set.setup, rec.focus) : [];
  const role = isAccessory ? (chosenRole && roles.includes(chosenRole) ? chosenRole : defaultRole(roles, set.setup)) : undefined;
  const box = isAccessory ? inTheBox(set.setup) : {};
  const { status, data } = usePicks(set?.type, rec.focus, tier, set?.setup ?? rec.setup, retry, role);

  // One event per list of picks shown, not one per refetch (the cart changing reloads the same list).
  const list = set && `${set.type}|${role ?? tier}|${rec.focus}`;
  const seenList = useRef<string>(undefined);
  const seenData = useRef<typeof data>(undefined);
  useEffect(() => {
    // Right after switching lists, `data` is still the old list for a moment: wait for new data.
    if (status !== "done" || !data || !set || seenData.current === data) return;
    seenData.current = data;
    if (seenList.current === list) return;
    seenList.current = list;
    trackItems("view_item_list", data.picks.map((p) => ({ ...p, type: set.type })), {
      item_list_id: `explore_${role ?? set.type}`,
      item_list_name: `Explore: ${role ?? set.type}`,
      category: set.type,
      item_count: data.picks.length,
    });
  }, [status, data, list, set, role]);

  const choose = (type: EquipmentType) => {
    if (type !== set?.type) track("category_select", { category: type });
    setSelected(type);
  };
  const go = (i: number) => {
    const n = rec.sets.length;
    const next = (i + n) % n;
    choose(rec.sets[next].type);
    tabRefs.current[next]?.focus();
  };
  const onTabKey = (e: KeyboardEvent) => {
    if (e.key === "ArrowRight") go(index + 1);
    else if (e.key === "ArrowLeft") go(index - 1);
  };

  if (!rec.sets.length) {
    return (
      <div className="flex flex-col items-center rounded-xl bg-oat px-6 py-16 text-center">
        <PartyPopper size={40} className="text-crema" aria-hidden />
        <h2 className="mt-4 text-2xl">You've got the full kit</h2>
        <p className="mt-2 max-w-md text-roast">
          You own something in every category. Upgrade picks are coming soon.
        </p>
      </div>
    );
  }

  const Icon = equipmentTypeById[set.type].icon;

  return (
    <section aria-labelledby="picks-title" className="space-y-8">
      {/* Context */}
      <div className="flex flex-col gap-4 rounded-lg bg-oat px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm">
          {items.length || cart.items.length ? (
            <>
              Based on your <span className="num">{items.length}</span> item{items.length === 1 ? "" : "s"}
              {cart.items.length > 0 && (
                <>
                  {" "}
                  and <span className="num">{cart.items.length}</span> in your cart
                </>
              )}
              : {focusChoice && focusChoice !== rec.inferredFocus ? "showing picks for" : "set up for"}{" "}
              <strong className="font-semibold">{focusLabel[rec.focus]}</strong>, so we're showing what you don't have yet.
            </>
          ) : (
            <>Add the gear you already own and these picks will fit your setup and budget.</>
          )}
          {rec.covered.length > 0 && (
            <span className="mt-1 block text-roast">
              Already covered:{" "}
              {rec.covered.map((c, i) => (
                <span key={c.type}>
                  {i > 0 && "; "}
                  {c.type === "grinder" ? "grinder" : c.type === "brewer" ? "drip brewing" : c.type} (your {c.by} {c.note})
                </span>
              ))}
              .
            </span>
          )}
          {rec.inBox && <span className="mt-1 block text-roast">In the box: {rec.inBox}</span>}
          <span className="mt-3 flex flex-wrap items-center gap-2">
            <span className="text-roast">How do you brew?</span>
            <span className="inline-flex rounded-full bg-cream p-1" role="radiogroup" aria-label="How you brew">
              {(["espresso", "filter", "both"] as BrewFocus[]).map((f) => (
                <button
                  key={f}
                  type="button"
                  role="radio"
                  aria-checked={rec.focus === f}
                  onClick={() => {
                    if (f !== rec.focus) track("brew_style_select", { option: f, click_location: "explore" });
                    setFocusChoice(f);
                  }}
                  className={cn(
                    "h-8 rounded-full px-3 text-sm font-medium transition-colors",
                    rec.focus === f ? "bg-espresso text-cream" : "text-roast hover:text-espresso",
                  )}
                >
                  {brewLabel[f]}
                </button>
              ))}
            </span>
          </span>
        </p>
        <Link to="/my-equipment" className={cn(buttonStyles({ variant: "secondary" }), "h-10 shrink-0 text-sm")}>
          {items.length ? "Edit my equipment" : "Add my equipment"}
        </Link>
      </div>

      {/* Set switcher */}
      <div className="flex items-center gap-3">
        <div
          role="tablist"
          aria-label="Equipment type"
          onKeyDown={onTabKey}
          className="-mx-4 flex flex-1 gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0 [scrollbar-width:none]"
        >
          {rec.sets.map((s, i) => {
            const TabIcon = equipmentTypeById[s.type].icon;
            const active = i === index;
            const firstOptional = !s.essential && i > 0 && rec.sets[i - 1].essential;
            return (
              <Fragment key={s.type}>
              {firstOptional && <span className="my-2 w-px shrink-0 bg-foam" aria-hidden />}
              <button
                ref={(el) => {
                  tabRefs.current[i] = el;
                }}
                role="tab"
                id={`tab-${s.type}`}
                aria-selected={active}
                aria-controls="pick-panel"
                tabIndex={active ? 0 : -1}
                onClick={() => choose(s.type)}
                className={cn(
                  "flex h-11 shrink-0 items-center gap-2 rounded-full pl-3 pr-4 text-sm font-medium transition-colors duration-150",
                  active ? "bg-espresso text-cream" : "bg-milk text-espresso shadow-card hover:bg-oat",
                )}
              >
                <TabIcon size={16} aria-hidden />
                {s.title}
                {s.filled ? (
                  <Check size={14} strokeWidth={3} className={active ? "text-cream" : "text-sage"} aria-hidden />
                ) : (
                  <NeedDot essential={s.essential} onDark={active} />
                )}
                <span className="sr-only">
                  ({s.filled ? "in your cart" : s.essential ? "essential" : "optional"})
                </span>
              </button>
              </Fragment>
            );
          })}
        </div>
        <div className="hidden items-center gap-2 sm:flex">
          <span className="num mr-1 text-sm text-roast">
            {index + 1} / {rec.sets.length}
          </span>
          <button
            type="button"
            onClick={() => go(index - 1)}
            aria-label="Previous set"
            className="grid size-11 place-items-center rounded-full bg-milk shadow-card transition-colors hover:bg-oat"
          >
            <ChevronLeft size={20} aria-hidden />
          </button>
          <button
            type="button"
            onClick={() => go(index + 1)}
            aria-label="Next set"
            className="grid size-11 place-items-center rounded-full bg-milk shadow-card transition-colors hover:bg-oat"
          >
            <ChevronRight size={20} aria-hidden />
          </button>
        </div>
      </div>

      <p className="-mt-5 flex items-center gap-4 text-xs text-roast" aria-hidden>
        <span className="flex items-center gap-1.5">
          <NeedDot essential /> Essential for your setup
        </span>
        <span className="flex items-center gap-1.5">
          <NeedDot essential={false} /> Optional
        </span>
        {rec.sets.some((s) => s.filled) && (
          <span className="flex items-center gap-1.5">
            <Check size={12} strokeWidth={3} className="text-sage" /> In your cart
          </span>
        )}
      </p>

      {/* Panel */}
      <div id="pick-panel" role="tabpanel" aria-labelledby={`tab-${set.type}`} className="space-y-6">
        {isAccessory && roles.length > 0 && (
          <div className="space-y-2">
            <p className="text-sm font-medium">Which accessory are you looking for?</p>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Accessory">
              {ACCESSORY_ROLES.filter((r) => roles.includes(r.role)).map((r) => {
                const on = r.role === role;
                return (
                  <button
                    key={r.role}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => {
                      if (!on) track("accessory_select", { option: r.role });
                      setChosenRole(r.role);
                    }}
                    className={cn(
                      "h-9 rounded-full px-4 text-sm font-medium transition-colors duration-150",
                      on ? "bg-espresso text-cream" : "bg-milk text-espresso shadow-card hover:bg-oat",
                    )}
                  >
                    {r.label}
                    {box[r.role] && <span className={cn("ml-1.5 text-xs font-normal", on ? "text-cream/70" : "text-roast")}>· in the box</span>}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            {set.filled && (
              <span className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-sage/15 px-2.5 py-1 text-xs font-semibold text-[#4d6649] dark:text-sage">
                <Check size={12} strokeWidth={3} aria-hidden /> Covered by your cart
              </span>
            )}
            <h2 id="picks-title" className="text-3xl">
              {(isAccessory && ACCESSORY_ROLES.find((r) => r.role === role)?.plural) || set.title} for you
            </h2>
            <p className="mt-2 text-roast">{data?.summary.headline || set.reason}</p>
          </div>
          {/* Accessories have a few picks per type, so they skip the budget filter. */}
          {!isAccessory && (
          <div className="flex shrink-0 flex-col gap-1.5">
            <span className="text-xs font-medium text-roast">Budget</span>
            <div className="inline-flex self-start rounded-full bg-oat p-1" role="radiogroup" aria-label="Budget">
              {tiers.map((t) => (
                <button
                  key={t}
                  type="button"
                  role="radio"
                  aria-checked={tier === t}
                  onClick={() => {
                    if (t !== tier) track("budget_select", { option: t, category: set.type });
                    setTier(t);
                  }}
                  className={cn(
                    "h-9 rounded-full px-4 text-sm font-medium transition-colors duration-150",
                    tier === t ? "bg-milk text-espresso shadow-card" : "text-roast hover:text-espresso",
                  )}
                >
                  {tierLabel[t]}
                </button>
              ))}
            </div>
          </div>
          )}
        </div>


        {/* What's already in the cart for this set */}
        {set.inCart.length > 0 && (
          <div className="space-y-2">
            {set.inCart.map((c) => (
              <div key={c.id} className="flex items-center gap-3 rounded-lg bg-sage/10 p-3 ring-1 ring-sage/30">
                <ProductImage src={c.product.imageUrl} alt="" fallbackIcon={Icon} className="size-12 shrink-0 rounded-sm" iconSize={18} />
                <div className="min-w-0 flex-1 text-sm">
                  <p className="font-medium">
                    In your cart: {c.brand} {c.model}
                    {c.product.price && <span className="num ml-2 text-roast">{formatPrice(c.product.price.amount, c.product.price.currency)}</span>}
                  </p>
                  {issues[c.id]?.map((iss) => (
                    <p key={iss.text} className="mt-0.5 flex items-start gap-1.5 text-xs text-[#7a5a12] dark:text-honey">
                      <AlertTriangle size={12} className="mt-0.5 shrink-0" aria-hidden /> {iss.text}
                    </p>
                  ))}
                  {!issues[c.id] && set.filled && (
                    <p className="mt-0.5 text-xs text-roast">The picks below are alternatives, checked against the rest of your setup.</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => cart.remove(c.id)}
                  aria-label={`Remove ${c.brand} ${c.model} from cart`}
                  className="grid size-9 shrink-0 place-items-center rounded-full text-roast transition-colors hover:bg-milk hover:text-berry"
                >
                  <X size={16} aria-hidden />
                </button>
              </div>
            ))}
          </div>
        )}

        {status === "loading" && (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4" role="status" aria-label="Finding picks">
            {Array.from({ length: 4 }, (_, i) => (
              <PickCardSkeleton key={i} />
            ))}
          </div>
        )}

        {status === "error" && (
          <div className="flex flex-col items-center gap-3 rounded-lg bg-oat px-6 py-12 text-center">
            <p className="text-roast">We couldn't reach the product catalogs just now.</p>
            <Button variant="secondary" onClick={() => {
              track("retry_click", { click_location: "explore" });
              setRetry((r) => r + 1);
            }}>
              <RotateCw size={16} aria-hidden /> Try again
            </Button>
          </div>
        )}

        {status === "done" && data && data.picks.length === 0 && (
          <p className="rounded-lg bg-oat px-6 py-12 text-center text-roast">
            {isAccessory
              ? "None of our picks of this kind fit your setup right now. Try another accessory."
              : "Nothing in our picks fits both your setup and this budget right now. Try another budget."}
          </p>
        )}

        {status === "done" && data && data.summary.dimensions.length > 0 && <MatchSummary key={set.type} summary={data.summary} />}

        {status === "done" && data && data.picks.length > 0 && (
          <>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {data.picks.map((p, i) => (
                <PickCard key={`${p.brand}-${p.model}`} pick={p} n={i + 1} icon={Icon} type={set.type} swapFor={set.filled ? set.inCart[0] : undefined} />
              ))}
            </div>
            <PriceStrip picks={data.picks} />
          </>
        )}
      </div>
    </section>
  );
}
