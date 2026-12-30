import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Plus } from "lucide-react";
import { AddEquipmentDialog } from "@/components/equipment/AddEquipmentDialog";
import { EquipmentCard } from "@/components/equipment/EquipmentCard";
import { useEquipment } from "@/hooks/useEquipment";
import type { EquipmentItem } from "@/types/equipment";
import { cn } from "@/lib/cn";
import { ownedGear, track } from "@/lib/analytics";
import { buttonStyles } from "@/components/ui";
import { recommend } from "@/lib/recommend";
import { useCart } from "@/hooks/useCart";

/** Big round "+" used in both the empty state and the grid. */
function AddButton({ onClick, large }: { onClick: () => void; large?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Add equipment"
      className={cn(
        "grid place-items-center rounded-full bg-crema text-white shadow-card",
        "transition-[background-color,transform,box-shadow] duration-150 hover:scale-105 hover:bg-crema-deep hover:shadow-lift active:scale-95",
        large ? "size-28" : "size-16",
      )}
    >
      <Plus size={large ? 48 : 30} strokeWidth={2.25} aria-hidden />
    </button>
  );
}

export function MyEquipment() {
  const [items, setItems] = useEquipment();
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<EquipmentItem | undefined>();
  const open = () => {
    track("equipment_form_open");
    setEditing(undefined);
    setAdding(true);
  };
  const save = (item: EquipmentItem) => {
    track(editing ? "equipment_edit" : "equipment_add", ownedGear(item));
    setItems((prev) => (prev.some((i) => i.id === item.id) ? prev.map((i) => (i.id === item.id ? item : i)) : [...prev, item]));
  };

  return (
    <div className="container-page py-12 sm:py-16">
      <header className="mb-10">
        <p className="eyebrow mb-3">Your counter</p>
        <h1 className="text-4xl sm:text-5xl">My equipment</h1>
      </header>

      {items.length === 0 ? (
        <section className="flex flex-col items-center rounded-xl border-2 border-dashed border-foam px-6 py-16 text-center sm:py-24">
          <AddButton onClick={open} large />
          <h2 className="mt-8 text-2xl">Add the gear you already own</h2>
          <p className="mt-3 max-w-md text-roast">
            Tap the <span className="font-semibold text-espresso">+</span> to add each piece of coffee equipment you have
            at home: your espresso machine, grinder, kettle, scale, anything. We'll use it to suggest upgrades that
            actually fit.
          </p>
        </section>
      ) : (
        <section className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <EquipmentCard
              key={item.id}
              item={item}
              onRemove={() => {
                track("equipment_remove", ownedGear(item));
                setItems((prev) => prev.filter((i) => i.id !== item.id));
              }}
              onEdit={() => {
                setEditing(item);
                setAdding(true);
              }}
            />
          ))}
          <div className="flex min-h-48 flex-col items-center justify-center gap-3 rounded-lg border-2 border-dashed border-foam p-6">
            <AddButton onClick={open} />
            <span className="text-sm font-medium text-roast">Add another</span>
          </div>
        </section>
      )}

      {items.length > 0 && <NextSteps items={items} />}

      <AddEquipmentDialog open={adding} initial={editing} onClose={() => setAdding(false)} onSave={save} />
    </div>
  );
}

/** Quiet "what next" strip once they've added gear: where to find things that fit it. */
function NextSteps({ items }: { items: EquipmentItem[] }) {
  // Same count as Explore gear: essentials not owned and not already in the cart.
  const cart = useCart();
  const essentials = recommend(items, cart.items).sets.filter((s) => s.essential && !s.filled).length;
  return (
    <div className="mt-10 flex flex-col gap-4 rounded-lg bg-oat px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-sm">
        {essentials > 0 ? (
          <>
            Based on your <span className="num">{items.length}</span> item{items.length === 1 ? "" : "s"}, there{" "}
            {essentials === 1 ? "is" : "are"} <span className="num font-semibold">{essentials}</span> essential
            {essentials === 1 ? "" : "s"} you don't have yet{cart.items.length > 0 ? " (counting your cart)" : ""}.
          </>
        ) : (
          <>Your setup has the essentials covered. See upgrades and extras that fit it.</>
        )}
        <span className="mt-0.5 block text-roast">Picks and kits are matched to what you've added here.</span>
      </p>
      <div className="flex shrink-0 flex-wrap items-center gap-2">
        <Link to="/explore" className={cn(buttonStyles({ variant: "secondary" }), "h-10 text-sm")}>
          Explore gear
        </Link>
        <Link
          to="/kits"
          className="inline-flex h-10 items-center gap-1 rounded-full px-3 text-sm font-medium text-crema hover:bg-milk hover:text-crema-deep"
        >
          Recommended kits <ArrowRight size={15} aria-hidden />
        </Link>
      </div>
    </div>
  );
}
