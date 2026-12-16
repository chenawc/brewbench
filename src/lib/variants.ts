/**
 * Which of a store's variants to order. Many products come in sizes (a tamper in 51, 53.3 or 58.5 mm),
 * capacities (a 12 or 20 oz pitcher) or voltages, plus colours. The compatibility rules say what fits
 * the user's gear (Fit.want); this file matches that to the store's own option names, so kit cards,
 * pick cards and the cart can say exactly what to order and link straight to that variant.
 *
 * Shared by the server (choosing the variant to link) and the browser (showing it). Relative imports only.
 */
import type { CatalogProduct, OptionChoice, OrderChoice, ProductOption } from "../types/catalog.ts";
import type { Want } from "./compat/types.ts";
import { MOUNT_LABEL, mountIn, mountsIn } from "./compat/mounts.ts";
import { namedIn } from "./compat/filters.ts";
import { english, optionName } from "./english.ts";

type Unit = keyof Want["units"];
type Found = Partial<Record<Unit, number[]>>;

const UNIT_RE = /(\d+(?:[.,]\d+)?)\s*-?\s*(mm|millimet(?:er|re)s?|grams?|gr|g|fl\.?\s?oz|oz|ml|cl)(?![a-z])/gi;

/**
 * Numbers with units in a label: "53.3mm (Breville)" → { mm: [53.3] }; "600ml" → { oz: [20.3] }.
 * Millimetres only count in the range of basket sizes, so "1.7 mm thick" or "0.25 mm needles" don't.
 * A bare number counts when the option's name gives the unit ("Size (mm)": "58.5").
 */
export function unitsIn(text: string, bareUnit?: Unit): Found {
  const out: Found = {};
  const add = (u: Unit, n: number) => {
    if (u === "mm" && (n < 30 || n > 80)) return;
    (out[u] ??= []).push(n);
  };
  let any = false;
  for (const m of text.matchAll(UNIT_RE)) {
    any = true;
    const n = Number(m[1].replace(",", "."));
    const u = m[2].toLowerCase();
    if (u.startsWith("m") && u !== "ml") add("mm", n);
    else if (u.startsWith("g")) add("g", n);
    else if (u.endsWith("oz")) add("oz", n);
    else if (u === "ml") add("oz", n / 29.5735);
    else if (u === "cl") add("oz", (n * 10) / 29.5735);
  }
  if (!any && bareUnit) for (const m of text.matchAll(/\d+(?:[.,]\d+)?/g)) add(bareUnit, Number(m[0].replace(",", ".")));
  return out;
}

/** A Want from how the spec names the size: "18 g, 58 mm" → { g: 18, mm: 58 }. */
export function wantFromLabel(label: string, why: string): Want {
  const found = unitsIn(label);
  const units: Want["units"] = {};
  for (const u of Object.keys(found) as Unit[]) units[u] = found[u]![0];
  return { units, label, why };
}

const close = (u: Unit, a: number, b: number) => (u === "mm" ? Math.abs(a - b) < 0.05 : u === "g" ? Math.abs(a - b) < 0.6 : Math.abs(a - b) / b < 0.08);

/**
 * Does this text name the wanted size ("match"), a different one ("other"), or no size at all ("silent")?
 * Sizes with units ("58.5 mm") are compared as numbers; sizes without ("02" filter papers) by name.
 */
export function sizeIn(text: string, want: Want, bareUnit?: Unit): "match" | "other" | "silent" {
  const named = want.named ? namedIn(text, want.named) : "silent";
  if (named === "other") return "other";
  const found = unitsIn(text, bareUnit);
  const asked = (Object.keys(want.units) as Unit[]).filter((u) => found[u]?.length);
  if (!asked.length) return named;
  return asked.every((u) => found[u]!.some((n) => close(u, n, want.units[u]!))) ? "match" : "other";
}

const COSMETIC = /colou?r|finish|material|style|design|handle|pattern|wood|edition|look/i;
// …but not burrs or the grinding mechanism, which change how it grinds.
const FUNCTIONAL = /burr|mechanism|grind/i;
const POWER_NAME = /volt|plug|power|electric/i;
const POWER_VALUE = /\b\d{3}\s?v\b|\bvolt|\bplug\b/i;
const US_POWER = /\b1[12]\d\s?v\b|\b110\b|\b120\b|\bus\b|\busa\b|north america|nema/i;
const bareUnitOf = (name: string): Unit | undefined => (/\bmm\b/i.test(name) ? "mm" : /\boz\b/i.test(name) ? "oz" : /\bg(rams?)?\b/i.test(name) ? "g" : undefined);

export interface OrderPlan {
  /** false: this seller doesn't sell the size the user needs (drop the listing). */
  ok: boolean;
  /** Options we chose on purpose (fit or set), to ask the store for that exact variant. */
  select: OptionChoice[];
  /** What to show: one line per option that matters. */
  order: OrderChoice[];
  /** The listing's linked variant isn't the one we chose: fetch the right one. */
  refetch: boolean;
}

/**
 * Plan what to order from one listing, given what fits (want) and the shopper's country rules.
 * Options with one value, and Shopify's placeholder "Title", are ignored.
 *
 * Portafilters (want.mount) must also be the right mount: "58mm Fits Gaggia" is not "58mm Fits E61".
 * A variant that names another mount never counts; a listing whose title names only another mount is
 * dropped; when nothing names a mount we keep it but say which mount to choose on the store's page.
 */
export function planOrder(p: Pick<CatalogProduct, "title" | "options" | "selected">, want?: Want): OrderPlan {
  const order: OrderChoice[] = [];
  const select: OptionChoice[] = [];
  let sized = false;
  const mount = want?.mount && want.mount !== "unknown" && want.mount !== "other" ? want.mount : undefined;
  let mountShown = false;
  const current = (name: string) => p.selected?.find((s) => s.name === name)?.label;

  for (const o of (p.options ?? []).filter((o: ProductOption) => o.values.length > 1 && !/^title$/i.test(o.name))) {
    const now = current(o.name) ?? o.values[0];
    // What we show and test is English ("顏色 = 黑色" → "Color Black"); what we select is the store's own label.
    const name = optionName(o.name, o.values);
    const shown = (v: string) => english(v) ?? "";
    const values = [...new Set(o.values.map(shown).filter(Boolean))];
    const bare = bareUnitOf(name);
    const mounts = mount ? o.values.map((v) => mountIn(v, mount)) : [];
    const namesMount = mounts.some((r) => r !== "silent");
    // Mount options often give the size as a bare number ("Breville 54"); "E61" is a name, not 61 mm.
    const sizes = want ? o.values.map((v) => (namesMount ? sizeIn(v.replace(/\be-?61\b/gi, ""), want, bare ?? "mm") : sizeIn(v, want, bare))) : [];
    // A mount we can't check: when the option is a list of mounts, the shopper must choose, not us.
    if (want?.mount && !mount && o.values.some((v) => mountsIn(v).size)) {
      sized = mountShown = true;
      const left = o.values.filter((v) => sizeIn(v.replace(/\be-?61\b/gi, ""), want, bare ?? "mm") !== "other");
      if (!left.length) return { ok: false, select: [], order: [], refetch: false };
      // The shopper still chooses the mount, but the link shouldn't open a size that can't fit.
      if (!left.includes(now)) select.push({ name: o.name, label: left[0] });
      order.push({ name, label: "", kind: "open", why: "make sure it fits your machine's group", values: [...new Set(left.map(shown).filter(Boolean))] });
      continue;
    }
    if (want && (sizes.some((r) => r !== "silent") || namesMount)) {
      sized = true;
      // When an option names mounts, the mount decides and the size only has to not contradict it
      // ("Gaggia Dedicated" names no size); otherwise the size must match, as before.
      const fits = o.values.filter((_, n) => (namesMount ? mounts[n] === "match" && sizes[n] !== "other" : sizes[n] === "match"));
      if (!fits.length) return { ok: false, select: [], order: [], refetch: false };
      if (namesMount) mountShown = true;
      const label = fits.includes(now) ? now : fits[0];
      select.push({ name: o.name, label });
      order.push({ name, label: shown(label) || want.label, kind: "fit", why: want.why });
    } else if ((POWER_NAME.test(name) || o.values.some((v) => POWER_VALUE.test(v))) && o.values.some((v) => US_POWER.test(v))) {
      const label = US_POWER.test(now) ? now : o.values.find((v) => US_POWER.test(v))!;
      select.push({ name: o.name, label });
      order.push({ name, label: shown(label) || "US plug", kind: "set", why: "for US outlets" });
    } else if (COSMETIC.test(name) && !FUNCTIONAL.test(name)) {
      order.push({ name, label: shown(now), kind: "cosmetic", values });
    } else {
      order.push({ name, label: shown(now), kind: "open", values: values.length ? values : undefined });
    }
  }

  if (want?.mount && !mountShown) {
    // No option named the mount: go by the title ("ECM Bottomless Portafilter" is E61), else ask.
    const t = mount ? mountIn(p.title, mount) : "silent";
    if (t === "other" || (!sized && sizeIn(p.title, want) === "other")) return { ok: false, select: [], order: [], refetch: false };
    const label = mount ? MOUNT_LABEL[mount] : "";
    order.unshift(
      t === "match"
        ? { name: "Fits", label, kind: "fit", why: want.why }
        : { name: "Mount", label, kind: "open", why: mount ? `make sure it's the ${label} version` : "make sure it fits your machine's group" },
    );
  } else if (want && !sized) {
    // No size option: a one-size listing. Its title must not name a different size
    // ("58mm Dosing Funnel" for a 54 mm machine); otherwise say which size to choose.
    const t = sizeIn(p.title, want);
    if (t === "other") return { ok: false, select: [], order: [], refetch: false };
    order.unshift({ name: "Size", label: want.label, kind: t === "match" ? "fit" : "open", why: want.why });
  }
  const refetch = select.some((s) => current(s.name) !== s.label);
  return { ok: true, select, order, refetch };
}

/** "Size 53.3mm · Color Black": the choices worth showing next to a product name. */
export function orderSummary(order?: OrderChoice[]): string | undefined {
  const shown = order?.filter((o) => o.kind !== "open" || !o.values);
  if (!shown?.length) return undefined;
  return shown.map((o) => `${o.name} ${o.label}`.trim()).join(" · ");
}
