import type { EquipmentItem, EquipmentType } from "../../types/equipment.ts";
import { SIZES_OF } from "./filters.ts";
import { guessMount } from "./mounts.ts";
import { accessories, brewers, findSpec, grinders, kettles, machines, scales, type SpecEntry } from "./specs.ts";
import type {
  AnySpec,
  BasketSize,
  BasketType,
  BrewerSpec,
  EspressoCapability,
  FilterFit,
  FilterSize,
  GrinderSpec,
  KettleSpec,
  MachineSpec,
  Owned,
  PortafilterFamily,
  ScaleSpec,
  Setup,
} from "./types.ts";

/**
 * Conservative defaults for gear we can't identify: assume the most demanding case for
 * critical dimensions (non-pressurized 58 mm basket) so we never recommend something that won't work.
 */
const DEFAULTS = {
  machine: { kind: "espresso-machine", format: "portafilter", alsoBrews: false, basketType: "non-pressurized", basketSize: 58, portafilter: "unknown", builtInGrinder: false, steamWand: "manual", class: "entry", flowControl: false, dripTray: "standard", includedTamper: "yes" } satisfies MachineSpec,
  grinder: { kind: "grinder", burr: "conical", burrMm: 40, adjustment: "stepped", espresso: "entry", filter: "ok", switchFriendly: true, singleDose: false, retention: "medium", power: "home", heightCm: 35 } satisfies GrinderSpec,
  scale: { kind: "scale", widthMm: 130, fastResponse: false, timer: true, autoTimer: false, waterResistant: false, bluetooth: false } satisfies ScaleSpec,
  brewer: { kind: "brewer", builtInGrinder: false, method: "pour-over", needsGooseneck: true, maxBrewMl: 500, filter: "unknown" } satisfies BrewerSpec,
  kettle: { kind: "kettle", gooseneck: false, tempControl: false, capacityMl: 1000, electric: true } satisfies KettleSpec,
};

const cartTag = (i: EquipmentItem) => (i.planned ? " (in your cart)" : "");
const nameOf = (i: EquipmentItem) => `${i.brand} ${i.model}`.trim() + cartTag(i);

function resolve<S extends AnySpec>(
  item: EquipmentItem,
  entries: SpecEntry<S>[],
  fallback: S,
  apply: (spec: S, d: Partial<Record<string, string>>) => string[], // returns fields the user set
  critical: string[], // labels of fields that matter if assumed
): Owned<S> {
  const hit = findSpec(entries, item.brand, item.model, item.product?.title ?? "");
  const spec = { ...(hit?.spec ?? fallback) } as S;
  const userSet = apply(spec, item.details ?? {});
  // Use the proper model name when we recognise it ("lelit marax" → "Lelit Mara X").
  if (hit) return { name: `${hit.brand} ${hit.model}${cartTag(item)}`, spec, assumed: [], source: userSet.length ? "user" : "database" };
  const assumed = critical.filter((f) => !userSet.includes(f));
  return { name: nameOf(item), spec, assumed, source: assumed.length ? "assumed" : "user" };
}

/** Turn the user's saved equipment into the specs we evaluate compatibility against. */
export function buildSetup(items: EquipmentItem[]): Setup {
  const first = (t: EquipmentType) => {
    const list = items.filter((i) => i.type === t);
    // Prefer an item we can identify, if they own several of a kind.
    return list.find((i) => i.details && Object.keys(i.details).length) ?? list[0];
  };
  const setup: Setup = {};

  const mi = first("espresso-machine");
  if (mi) {
    setup.machine = resolve(mi, machines, DEFAULTS.machine, (s, d) => {
      const set: string[] = [];
      if (d.basketType) ((s.basketType = d.basketType as BasketType), set.push("basket type"));
      if (d.basketSize) {
        const size = Number(d.basketSize) as BasketSize;
        if (size !== s.basketSize) s.portafilter = "unknown"; // custom size: don't assume a mount family
        s.basketSize = size;
        set.push("basket size");
      }
      if (d.portafilter) ((s.portafilter = d.portafilter as PortafilterFamily), set.push("portafilter mount"));
      if (d.builtInGrinder) ((s.builtInGrinder = d.builtInGrinder === "yes"), set.push("built-in grinder"));
      if (d.format) {
        s.format = d.format as MachineSpec["format"];
        if (s.format === "super-automatic") (s.builtInGrinder = true), (s.includedTamper = "none");
        set.push("machine type");
      }
      // A machine we don't recognise: guess the mount from the brand (Rocket → E61), shown as assumed.
      if (s.portafilter === "unknown" && s.format === "portafilter") s.portafilter = guessMount(mi.brand, mi.model, s.basketSize) ?? "unknown";
      return set;
    }, ["basket type", "basket size", "portafilter mount"]);
  }

  const gi = first("grinder");
  if (gi) {
    setup.grinder = resolve(gi, grinders, DEFAULTS.grinder, (s, d) => {
      if (!d.espresso) return [];
      s.espresso = d.espresso as EspressoCapability;
      return ["espresso capability"];
    }, ["espresso capability"]);
  }

  const si = first("scale");
  if (si) setup.scale = resolve(si, scales, DEFAULTS.scale, () => [], ["size"]);

  const bi = first("brewer");
  if (bi) {
    setup.brewer = resolve(bi, brewers, DEFAULTS.brewer, (s, d) => {
      const set: string[] = [];
      if (d.method) {
        s.method = d.method as BrewerSpec["method"];
        s.needsGooseneck = s.method === "pour-over";
        set.push("brew method");
      }
      if (d.filter) {
        s.filter = d.filter as FilterFit;
        set.push("filter type");
        // A size kept from another filter type doesn't apply.
        if (s.filterSize && !SIZES_OF[s.filter]?.includes(s.filterSize)) s.filterSize = undefined;
      }
      if (d.filterSize && SIZES_OF[s.filter]?.includes(d.filterSize as FilterSize)) ((s.filterSize = d.filterSize as FilterSize), set.push("filter size"));
      if (d.builtInGrinder) ((s.builtInGrinder = d.builtInGrinder === "yes"), set.push("built-in grinder"));
      return set;
    }, ["brew method", "filter type"]);
  }

  const ki = first("kettle");
  if (ki) {
    setup.kettle = resolve(ki, kettles, DEFAULTS.kettle, (s, d) => {
      if (!d.gooseneck) return [];
      s.gooseneck = d.gooseneck === "yes";
      return ["spout"];
    }, ["spout"]);
  }

  return setup;
}

/** Spec database lookup for prefilling the add/edit form. */
export function lookupSpec(type: EquipmentType, brand: string, model: string, extra = ""): AnySpec | undefined {
  const table: Partial<Record<EquipmentType, SpecEntry[]>> = { "espresso-machine": machines, grinder: grinders, scale: scales, brewer: brewers, kettle: kettles, accessory: accessories };
  const entries = table[type];
  return entries ? findSpec(entries, brand, model, extra)?.spec : undefined;
}

/**
 * The models we know for a type, for the equipment form's suggestions: brand and model, sorted.
 * Picking one means we recognise it; people can still type anything.
 */
export function knownModels(type: EquipmentType): Array<{ brand: string; model: string }> {
  const table: Partial<Record<EquipmentType, SpecEntry[]>> = { "espresso-machine": machines, grinder: grinders, scale: scales, brewer: brewers, kettle: kettles, accessory: accessories };
  const seen = new Set<string>();
  return (table[type] ?? [])
    .map((e) => ({ brand: e.brand, model: e.model }))
    .filter((e) => !seen.has(`${e.brand}|${e.model}`) && seen.add(`${e.brand}|${e.model}`))
    .sort((a, b) => a.brand.localeCompare(b.brand) || a.model.localeCompare(b.model));
}

/** The spec database entry (brand, model, spec) a product name matches, if any. */
export function lookupEntry(type: EquipmentType, brand: string, model: string, extra = ""): SpecEntry | undefined {
  const table: Partial<Record<EquipmentType, SpecEntry[]>> = { "espresso-machine": machines, grinder: grinders, scale: scales, brewer: brewers, kettle: kettles, accessory: accessories };
  const entries = table[type];
  return entries ? findSpec(entries, brand, model, extra) : undefined;
}
