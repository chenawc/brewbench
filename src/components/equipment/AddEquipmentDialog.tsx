import { useEffect, useRef, useState, type FormEvent } from "react";
import { SIZES_OF } from "@/lib/compat/filters";
import type { FilterFit, FilterSize } from "@/lib/compat/types";
import { Database, Sparkles, X } from "lucide-react";
import { Button, Chip } from "@/components/ui";
import { equipmentTypeById, equipmentTypes } from "@/data/equipmentTypes";
import { useCatalogMatches } from "@/hooks/useCatalogMatches";
import type { EquipmentItem, EquipmentType } from "@/types/equipment";
import type { CatalogProduct } from "@/types/catalog";
import { detectType } from "@/lib/detectType";
import { detailFields, detailsFromSpec } from "@/data/detailFields";
import { knownModels, lookupSpec } from "@/lib/compat/resolve";
import { cn } from "@/lib/cn";
import { SuggestField } from "./SuggestField";
import { ProductMatches, productKey } from "./ProductMatches";

interface Props {
  open: boolean;
  onClose: () => void;
  /** Called with the new or edited item. */
  onSave: (item: EquipmentItem) => void;
  /** When set, the dialog edits this item instead of adding a new one. */
  initial?: EquipmentItem;
}

const field =
  "h-12 w-full rounded-sm border border-foam bg-milk px-4 text-espresso placeholder:text-roast/60 " +
  "focus:border-crema focus:outline-none focus:ring-2 focus:ring-crema/25";

const thisYear = new Date().getFullYear();

/**
 * Modal form for adding one piece of equipment. Uses native <dialog> for focus trapping and Esc.
 * As the user types brand + model, real products from Shopify / Channel3 are suggested;
 * picking one stores that product with the item, otherwise it's saved as a custom entry.
 */
export function AddEquipmentDialog({ open, onClose, onSave, initial }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [type, setType] = useState<EquipmentType>("espresso-machine");
  const [brand, setBrand] = useState("");
  const [model, setModel] = useState("");
  const [year, setYear] = useState("");
  const [notes, setNotes] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  /** Compatibility details the user chose explicitly (unset = use what we know, or "not sure"). */
  const [details, setDetails] = useState<Record<string, string>>({});
  /** The product the user picked, kept even if a new search (e.g. after a type change) drops it. */
  const [picked, setPicked] = useState<CatalogProduct | null>(null);
  /** Set when we switched the type to match the picked listing, so the user can undo it. */
  const [typeFix, setTypeFix] = useState<{ from: EquipmentType; to: EquipmentType; key: string } | null>(null);
  /** Listings the user said not to re-type (they undid our change). */
  const [keepTypeFor, setKeepTypeFor] = useState<string | null>(null);

  const yearNum = /^\d{4}$/.test(year) ? Number(year) : undefined;
  const { results: found, status } = useCatalogMatches(brand, model, yearNum, type);
  // When editing, keep the product they confirmed before even if it's not in today's results.
  const initialKey = initial?.product ? productKey(initial.product) : null;
  // Keep the chosen product listed even if today's search (or one after a type change) lacks it.
  const keep = [initial?.product, picked].find((p): p is CatalogProduct => !!p && productKey(p) === selected);
  const results = keep && !found.some((p) => productKey(p) === selected) ? [keep, ...found] : found;
  const chosen = results.find((p) => productKey(p) === selected);

  // Suggestions from the models we know (a dropdown on each field); free text still works.
  const knownList = knownModels(type);
  const fold = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  const brandOptions = [...new Set(knownList.map((k) => k.brand))];
  const brandMatch = brandOptions.find((b) => fold(b) === fold(brand));
  // A brand we know narrows the models; otherwise list them all, each with its brand.
  const modelOptions = brandMatch ? knownList.filter((k) => k.brand === brandMatch) : knownList;
  const onModel = (value: string) => {
    setModel(value);
    // Picked a model before the brand: fill the brand in when only one brand makes it.
    if (!brandMatch) {
      const makers = [...new Set(knownList.filter((k) => fold(k.model) === fold(value)).map((k) => k.brand))];
      if (makers.length === 1) setBrand(makers[0]);
    }
  };

  // What our spec database knows about this model, to prefill the details.
  const known = detailsFromSpec(lookupSpec(type, brand, model, chosen?.title ?? ""));
  const detailValue = (key: string) => details[key] ?? known[key];
  // Bean-to-cup machines have no portafilter, so basket questions don't apply. Filter sizes only
  // show for a filter type that comes in sizes, and only that type's sizes.
  const sizes = SIZES_OF[detailValue("filter") as FilterFit];
  const fields = (detailFields[type] ?? [])
    .filter((f) => !(detailValue("format") === "super-automatic" && ["basketType", "basketSize", "builtInGrinder", "portafilter"].includes(f.key)))
    .filter((f) => f.key !== "filterSize" || !!sizes)
    .map((f) => (f.key === "filterSize" && sizes ? { ...f, options: f.options.filter((o) => sizes.includes(o.value as FilterSize)) } : f));
  const knowsModel = Object.keys(known).length > 0;

  // Load the item being edited each time the dialog opens.
  useEffect(() => {
    if (!open) return;
    setType(initial?.type ?? "espresso-machine");
    setBrand(initial?.brand ?? "");
    setModel(initial?.model ?? "");
    setYear(initial?.yearAcquired ? String(initial.yearAcquired) : "");
    setNotes(initial?.notes ?? "");
    setSelected(initialKey);
    setDetails({ ...(initial?.details ?? {}) } as Record<string, string>);
    setPicked(null);
    setTypeFix(null);
    setKeepTypeFor(null);
  }, [open, initial, initialKey]);

  // Drop a selection that's no longer in the results because the user kept typing the name
  // (not when only the type changed: that's often us correcting it to match the selection).
  const query = `${brand.trim()}|${model.trim()}|${yearNum ?? ""}`.toLowerCase();
  const [pickedFor, setPickedFor] = useState(query);
  useEffect(() => {
    if (status !== "done" || !selected || selected === initialKey || query === pickedFor) return;
    if (!found.some((p) => productKey(p) === selected)) setSelected(null);
  }, [found, selected, status, initialKey, query, pickedFor]);

  /** Pick a listing (or null for "as typed"); if the listing is clearly another kind of equipment, switch the type. */
  const select = (key: string | null) => {
    setSelected(key);
    setPickedFor(query);
    const p = results.find((r) => productKey(r) === key) ?? null;
    setPicked(p);
    setTypeFix(null);
    if (!p || key === keepTypeFor) return;
    const detected = detectType(brand, p);
    if (detected && detected !== type) {
      setTypeFix({ from: type, to: detected, key: key! });
      setType(detected);
    }
  };

  const chooseType = (t: EquipmentType) => {
    setType(t);
    setTypeFix(null);
  };

  const undoTypeFix = () => {
    if (!typeFix) return;
    setType(typeFix.from);
    setKeepTypeFor(typeFix.key);
    setTypeFix(null);
  };

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  const reset = () => {
    setType("espresso-machine");
    setBrand("");
    setModel("");
    setYear("");
    setNotes("");
    setSelected(null);
    setDetails({});
    setPicked(null);
    setTypeFix(null);
    setKeepTypeFor(null);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    // Only keep details that apply to this type.
    const kept = Object.fromEntries(Object.entries(details).filter(([k]) => fields.some((f) => f.key === k)));
    onSave({
      id: initial?.id ?? crypto.randomUUID(),
      type,
      brand: brand.trim(),
      model: model.trim(),
      yearAcquired: yearNum,
      notes: notes.trim() || undefined,
      addedAt: initial?.addedAt ?? new Date().toISOString(),
      product: chosen,
      details: Object.keys(kept).length ? kept : undefined,
    });
    reset();
    onClose();
  };

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      aria-labelledby="add-equipment-title"
      className="m-auto max-h-[calc(100dvh-32px)] w-[min(560px,calc(100vw-32px))] overflow-y-auto rounded-xl bg-milk p-0 text-espresso shadow-lift backdrop:bg-espresso/30"
    >
      <form onSubmit={submit} className="space-y-5 p-6 sm:p-8">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="eyebrow mb-1">{initial ? "Your equipment" : "New item"}</p>
            <h2 id="add-equipment-title" className="text-2xl">
              {initial ? "Edit equipment" : "Add equipment"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="grid size-10 place-items-center rounded-full hover:bg-oat"
          >
            <X size={20} aria-hidden />
          </button>
        </div>

        <fieldset>
          <legend className="mb-2 text-sm font-medium">What kind of equipment?</legend>
          <div className="flex flex-wrap gap-2">
            {equipmentTypes.map((t) => (
              <Chip key={t.id} selected={type === t.id} onClick={() => chooseType(t.id)}>
                {t.label}
              </Chip>
            ))}
          </div>
          {typeFix && type === typeFix.to && (
            <p className="mt-3 flex items-start gap-2 rounded-md bg-sage/12 px-3 py-2 text-sm" role="status">
              <Sparkles size={16} className="mt-0.5 shrink-0 text-sage" aria-hidden />
              <span>
                The product you picked is listed as a <span className="font-medium">{equipmentTypeById[typeFix.to].label.toLowerCase()}</span>,
                so we changed this from {equipmentTypeById[typeFix.from].label.toLowerCase()}.{" "}
                <button type="button" onClick={undoTypeFix} className="font-medium text-crema hover:underline">
                  Undo
                </button>
              </span>
            </p>
          )}
        </fieldset>

        <div className="grid gap-4 sm:grid-cols-[1fr_1fr_110px]">
          <SuggestField
            label="Brand"
            className={field}
            value={brand}
            onChange={setBrand}
            onBlur={() => brandMatch && brandMatch !== brand && setBrand(brandMatch)}
            placeholder="e.g. Breville"
            options={brandOptions.map((b) => ({ value: b }))}
          />
          <SuggestField
            label="Model"
            className={field}
            value={model}
            onChange={onModel}
            placeholder="e.g. Barista Express"
            options={modelOptions.map((k) => ({ value: k.model, hint: brandMatch ? undefined : k.brand }))}
          />
          <label className="block space-y-1.5">
            <span className="text-sm font-medium">
              Year <span className="font-normal text-roast">(opt.)</span>
            </span>
            <input
              className={field}
              type="number"
              inputMode="numeric"
              min={1950}
              max={thisYear}
              value={year}
              onChange={(e) => setYear(e.target.value)}
              placeholder={String(thisYear)}
            />
          </label>
        </div>

        <ProductMatches
          status={status}
          results={results}
          selected={selected}
          onSelect={select}
          icon={equipmentTypeById[type].icon}
          customLabel={`${brand} ${model}`.trim()}
          type={type}
          brand={brand}
        />

        {fields.length > 0 && (brand.trim() || model.trim()) && (
          <fieldset className="space-y-4 rounded-md bg-oat/60 p-4">
            <legend className="sr-only">Compatibility details</legend>
            <div className="flex items-start gap-2 text-sm">
              <Database size={16} className="mt-0.5 shrink-0 text-crema" aria-hidden />
              <p>
                <span className="font-medium">Compatibility details</span>
                <span className="text-roast">
                  {knowsModel
                    ? " · We know this model and filled these in. Change anything that's different on yours."
                    : " · Optional. These help us check what will work with it; skip any you're not sure about."}
                </span>
              </p>
            </div>
            {fields.map((f) => (
              <div key={f.key} className="space-y-2">
                <div className="text-sm font-medium" id={`detail-${f.key}`}>
                  {f.label}
                </div>
                <div className="flex flex-wrap gap-2" role="radiogroup" aria-labelledby={`detail-${f.key}`}>
                  {f.options.map((o) => {
                    const on = detailValue(f.key) === o.value;
                    return (
                      <button
                        key={o.value}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        // Click again to clear back to "not sure".
                        onClick={() =>
                          setDetails((d) => {
                            const next = { ...d };
                            if (d[f.key] === o.value) delete next[f.key];
                            else next[f.key] = o.value;
                            return next;
                          })
                        }
                        className={cn(
                          "h-9 rounded-full px-3.5 text-sm font-medium transition-colors duration-150",
                          on ? "bg-espresso text-cream" : "bg-milk text-espresso hover:bg-foam",
                        )}
                      >
                        {o.label}
                      </button>
                    );
                  })}
                </div>
                {f.hint && <p className="text-xs text-roast">{f.hint}</p>}
              </div>
            ))}
          </fieldset>
        )}

        <label className="block space-y-1.5">
          <span className="text-sm font-medium">
            Notes <span className="font-normal text-roast">(optional)</span>
          </span>
          <textarea
            className={`${field} h-20 resize-none py-3`}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Anything you love or dislike about it"
          />
        </label>

        <div className="flex justify-end gap-3">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit">{initial ? "Save changes" : chosen ? "Add this product" : "Add to my equipment"}</Button>
        </div>
      </form>
    </dialog>
  );
}
