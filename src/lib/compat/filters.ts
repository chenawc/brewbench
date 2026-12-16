/**
 * Paper filter sizes within a type: a V60 02 dripper needs 02 papers, a Kalita Wave 155 needs 155s,
 * a 3-cup Chemex needs the small papers. Stores name the size in a variant or the title in many ways
 * ("02", "VCF-02", "1-4 cups", "Cup4"), so each size lists what names it and what names another.
 * Shared by the app and the API server: relative imports only.
 */
import type { FilterFit, FilterSize, Want } from "./types.ts";

/** How we say it: "size 02 (1–4 cups)". */
export const FILTER_SIZE_LABEL: Record<FilterSize, string> = {
  "01": "size 01 (1–2 cups)",
  "02": "size 02 (1–4 cups)",
  "03": "size 03 (1–6 cups)",
  "155": "155 size",
  "185": "185 size",
  "6-cup": "6-cup and larger size",
  "3-cup": "3-cup size",
  basket: "8–12 cup basket size",
  "cone-4": "#4 cone size",
};

/** The sizes each filter type comes in, for "check which your dripper takes". */
export const SIZES_OF: Partial<Record<FilterFit, FilterSize[]>> = {
  v60: ["01", "02", "03"],
  "kalita-185": ["155", "185"],
  chemex: ["6-cup", "3-cup"],
  basket: ["basket", "cone-4"],
};

const V60_CUPS: Record<string, string> = { "01": "1\\s*[-–~]\\s*2\\s*cups?", "02": "1\\s*[-–~]\\s*4\\s*cups?", "03": "1\\s*[-–~]\\s*6\\s*cups?" };
const V60_CAFEC: Record<string, string> = { "01": "\\bcup\\s*1\\b", "02": "\\bcup\\s*4\\b" };
// "02", "VCF-02", "Size 2", "1-4 cups", CAFEC's "Cup4"; never part of a longer number ("1002", "0.02").
const v60 = (n: "01" | "02" | "03") => [`(?<![\\d.])${n}(?![\\d.])`, `\\bsize\\s*0?${n[1]}\\b`, V60_CUPS[n], V60_CAFEC[n]].filter(Boolean) as string[];

const TERMS: Record<FilterSize, string[]> = {
  "01": v60("01"),
  "02": v60("02"),
  "03": v60("03"),
  "155": ["(?<!\\d)155(?!\\d)"],
  "185": ["(?<!\\d)185(?!\\d)"],
  // Chemex's own codes: FS-100, FC-100, FP-1 and FSU-100 fit 6 cups and up; the 3-cup takes FP-2.
  "6-cup": ["\\b(?:6|six)\\s*(?:(?:[-–]|to)\\s*(?:8|10|13)\\s*)?-?\\s*cups?\\b", "\\bfs-?100\\b", "\\bfc-?100\\b", "\\bfsu-?100\\b", "\\bfp-?1\\b"],
  "3-cup": ["\\b(?:3|three)\\s*-?\\s*cups?\\b", "\\bfp-?2\\b"],
  basket: ["\\bbasket\\b", "8\\s*[-–]\\s*12\\s*cups?", "flat[- ]bottom"],
  "cone-4": ["#\\s*4\\b", "\\bno\\.?\\s*4\\b", "\\bsize\\s*4\\b", "\\b1x4\\b"],
};

/** What a store must name to be this size: its own words, and every other size of the same type. */
export function filterWant(fit: FilterFit, size: FilterSize, why: string): Want {
  const others = (SIZES_OF[fit] ?? []).filter((s) => s !== size);
  return { units: {}, label: FILTER_SIZE_LABEL[size].replace(/^size | size$/, ""), why, named: { match: TERMS[size], other: others.flatMap((s) => TERMS[s]) } };
}

/** Does this text name the wanted size ("match"), another ("other"), or neither ("silent")? */
export function namedIn(text: string, named: NonNullable<Want["named"]>): "match" | "other" | "silent" {
  const hit = (srcs: string[]) => srcs.some((r) => new RegExp(r, "i").test(text));
  if (hit(named.match)) return "match";
  return hit(named.other) ? "other" : "silent";
}
