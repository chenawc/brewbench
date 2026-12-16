/**
 * Catalog & recommendation audit — repeatable, read-only.
 *
 *   node audit/run.ts                         # full audit, writes audit/reports/audit-<date>.md
 *   node audit/run.ts --brands "La Marzocco,Mahlkönig"   # also trace why those brands do/don't show
 *
 * Measures, against an independent market reference (audit/market-reference.ts):
 *   RECALL     – did we consider the products the market actually offers?
 *   PRECISION  – are the picks we'd show compatible AND well regarded?
 * Exits with code 1 if any threshold fails, so it can run as a check.
 *
 * It mirrors the ranking in server/picks.ts#getPicks without calling the catalog APIs; catalog
 * evidence (listings, ratings) comes from the local cache server/.cache/catalog.json if present.
 * If getPicks' ranking rules change, update `rankPicks` below to match.
 */
import { readFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { curated, specFor, combinedRating, offersFor, type Curated } from "../server/picks.ts";
import { listingsFor } from "../server/listingCheck.ts";
import { evaluate, isCompatible } from "../src/lib/compat/evaluate.ts";
import { allSpecs, findSpec } from "../src/lib/compat/specs.ts";
import { recommend } from "../src/lib/recommend.ts";
import type { AnySpec, GrinderSpec, MachineSpec, ScaleSpec, AccessorySpec, Setup } from "../src/lib/compat/types.ts";
import type { EquipmentItem, EquipmentType } from "../src/types/equipment.ts";
import type { CartItem } from "../src/types/cart.ts";
import type { CatalogProduct } from "../src/types/catalog.ts";
import type { Tier } from "../src/types/picks.ts";
import { market, expectedBrands, type RefModel } from "./market-reference.ts";

/* ---------------- config ---------------- */

const THRESHOLDS = {
  recallConsensus: 0.8, // share of reputation-3 market models we curate
  recallWellRegarded: 0.6, // share of reputation ≥2 market models we curate
  brandRecall: 0.8, // share of expected brands with at least one curated model
  qualityPrecision: 0.9, // share of curated picks that are reputation ≥2 in the reference
  compatViolations: 0, // independent-rule violations in the picks we'd show
  specMismatches: 0, // spec DB values that disagree with the reference
};
const PER_SET = 4;
const TIERS: Tier[] = ["value", "mid", "premium"];
const TYPES: EquipmentType[] = ["espresso-machine", "grinder", "scale", "brewer", "kettle", "accessory"];

const args = process.argv.slice(2);
const brandArg = args.includes("--brands") ? args[args.indexOf("--brands") + 1] : "La Marzocco,Mahlkönig";
const traceBrands = brandArg.split(",").map((s) => s.trim()).filter(Boolean);

/* ---------------- helpers ---------------- */

const compact = (s: string) => s.toLowerCase().normalize("NFKD").replace(/\p{M}/gu, "").replace(/[^a-z0-9]/g, "");
const key = (brand: string, model: string) => `${compact(brand)}|${compact(model)}`;
const pct = (n: number, d: number) => (d ? `${Math.round((n / d) * 100)}%` : "n/a");
const lines: string[] = [];
const out = (s = "") => lines.push(s);
const results: Array<{ metric: string; value: number; threshold: number; pass: boolean; higherIsBetter: boolean }> = [];
const metric = (name: string, value: number, threshold: number, higherIsBetter = true) =>
  results.push({ metric: name, value, threshold, pass: higherIsBetter ? value >= threshold : value <= threshold, higherIsBetter });

const curatedList: Array<Curated & { type: EquipmentType }> = Object.entries(curated).flatMap(([type, list]) =>
  (list ?? []).map((c) => ({ ...c, type: type as EquipmentType })),
);
const curatedByKey = new Map(curatedList.map((c) => [key(c.brand, c.model), c]));
const refByKey = new Map(market.map((r) => [key(r.brand, r.model), r]));
const refFor = (brand: string, model: string) => refByKey.get(key(brand, model));

/** Catalog evidence from the local cache only (no network). */
const cache: Record<string, { value: { results: CatalogProduct[] } }> = existsSync("server/.cache/catalog.json")
  ? JSON.parse(readFileSync("server/.cache/catalog.json", "utf8"))
  : {};
function catalogEvidence(c: { brand: string; model: string; type: EquipmentType }) {
  const hit = cache[`v7|${c.brand}|${c.model}||8`.toLowerCase()];
  if (!hit) return { cached: false, listings: 0, rating: undefined };
  const mine = listingsFor(c.brand, c.model, c.type, hit.value.results);
  // Count only listings a US shopper can buy: that is what decides whether a pick is shown.
  return { cached: true, listings: offersFor(mine, c.type).length, rating: combinedRating(mine, c.type) };
}

/** Mirror of getPicks' candidate ranking (server/picks.ts). */
function rankPicks(type: EquipmentType, focus: "espresso" | "filter" | "both", tier: Tier, setup: Setup) {
  const order: Tier[] = ["value", "mid", "premium"];
  const t = order.indexOf(tier);
  const ranked: Array<{ c: Curated; spec: AnySpec; rank: number; score: number }> = [];
  const excluded: Array<{ c: Curated; why: string }> = [];
  for (const c of curated[type] ?? []) {
    if (!c.focus.includes(focus)) {
      excluded.push({ c, why: `not curated for ${focus} brewing` });
      continue;
    }
    const spec = specFor(type, c);
    if (!spec) continue;
    const fit = evaluate(spec, setup, focus);
    if (!isCompatible(fit)) {
      excluded.push({ c, why: fit.checks.find((x) => x.critical && x.status === "fail")?.text ?? "incompatible" });
      continue;
    }
    const d = order.indexOf(c.tier) - t;
    const penalty = d === 0 ? 0 : d === 1 ? 12 : d === -1 ? 18 : Infinity;
    if (penalty === Infinity) {
      excluded.push({ c, why: `${c.tier} tier is two budget levels from "${tier}"` });
      continue;
    }
    ranked.push({ c, spec, rank: fit.score - penalty, score: fit.score });
  }
  ranked.sort((a, b) => b.rank - a.rank);
  return { shown: ranked.slice(0, PER_SET), ranked, excluded };
}

/* ---------------- scenarios ---------------- */

const own = (type: EquipmentType, brand: string, model: string): EquipmentItem => ({ id: `${brand} ${model}`, type, brand, model, addedAt: "" });
const inCart = (type: EquipmentType, brand: string, model: string): CartItem => ({
  id: `${type}:${brand} ${model}`, type, brand, model, tier: "mid", addedAt: "",
  product: { source: "shopify", id: "audit", title: `${brand} ${model}`, matchScore: 1 },
});
const scenarios: Array<{ name: string; items: EquipmentItem[]; cart?: CartItem[] }> = [
  { name: "Nothing yet", items: [] },
  { name: "Your setup: Lelit Mara X (cart: Eureka Mignon Specialita)", items: [own("espresso-machine", "Lelit", "Mara X")], cart: [inCart("grinder", "Eureka", "Mignon Specialita")] },
  { name: "Breville Bambino Plus", items: [own("espresso-machine", "Breville", "Bambino Plus")] },
  { name: "Gaggia Classic Pro", items: [own("espresso-machine", "Gaggia", "Classic Pro")] },
  { name: "Breville Barista Express (combo)", items: [own("espresso-machine", "Breville", "Barista Express")] },
  { name: "Jura E8 (bean-to-cup)", items: [own("espresso-machine", "Jura", "E8")] },
  { name: "La Marzocco Linea Micra", items: [own("espresso-machine", "La Marzocco", "Linea Micra")] },
  { name: "Niche Zero only", items: [own("grinder", "Niche", "Zero")] },
  { name: "Mahlkönig X54 only", items: [own("grinder", "Mahlkönig", "X54")] },
  { name: "Baratza Encore + Hario V60 (filter)", items: [own("grinder", "Baratza", "Encore"), own("brewer", "Hario", "V60")] },
  { name: "Ninja Luxe Café (espresso + drip)", items: [own("espresso-machine", "Ninja", "Luxe Café")] },
  { name: "De'Longhi Dedica", items: [own("espresso-machine", "De'Longhi", "Dedica")] },
  { name: "Rancilio Silvia", items: [own("espresso-machine", "Rancilio", "Silvia")] },
  { name: "Unknown 58 mm machine", items: [{ ...own("espresso-machine", "Acme", "Brewmaster"), details: { basketSize: "58", basketType: "non-pressurized" } }] },
];

/* ================= REPORT ================= */

const date = new Date().toISOString().slice(0, 10);
out(`# Catalog & recommendation audit — ${date}`);
out();
out(`Reference: ${market.length} market models (${market.filter((m) => m.reputation === 3).length} consensus, ${market.filter((m) => m.reputation === 2).length} well regarded) · Curated picks: ${curatedList.length} · Spec database: ${allSpecs.length} models · Catalog cache entries: ${Object.keys(cache).length}`);
out();

/* ---------- 1. RECALL ---------- */
out(`## 1. Recall — did we consider what the market offers?`);
out();
const consensus = market.filter((m) => m.reputation === 3);
const wellRegarded = market.filter((m) => m.reputation >= 2);
const isCurated = (m: RefModel) => curatedByKey.has(key(m.brand, m.model));
const consensusHit = consensus.filter(isCurated).length;
const wellHit = wellRegarded.filter(isCurated).length;
metric("Recall: consensus models curated", consensusHit / consensus.length, THRESHOLDS.recallConsensus);
metric("Recall: well-regarded models curated", wellHit / wellRegarded.length, THRESHOLDS.recallWellRegarded);
out(`- Consensus models (★★★) curated: **${consensusHit}/${consensus.length} (${pct(consensusHit, consensus.length)})**`);
out(`- Well-regarded models (★★+) curated: **${wellHit}/${wellRegarded.length} (${pct(wellHit, wellRegarded.length)})**`);
out();
out(`| Type | Market (★★+) | Curated | Recall | Missing (★★★ first) |`);
out(`|---|---|---|---|---|`);
for (const type of TYPES) {
  const ref = wellRegarded.filter((m) => m.type === type);
  const hit = ref.filter(isCurated);
  const missing = ref.filter((m) => !isCurated(m)).sort((a, b) => b.reputation - a.reputation);
  out(`| ${type} | ${ref.length} | ${hit.length} | ${pct(hit.length, ref.length)} | ${missing.map((m) => `${m.brand} ${m.model}${m.reputation === 3 ? " ★★★" : ""}`).join(", ") || "—"} |`);
}
out();

// Brand recall
const curatedBrands = new Set(curatedList.map((c) => compact(c.brand)));
const specBrands = new Set(allSpecs.map((s) => compact(s.brand)));
const brandHit = expectedBrands.filter((b) => curatedBrands.has(compact(b)));
metric("Recall: expected brands with a curated model", brandHit.length / expectedBrands.length, THRESHOLDS.brandRecall);
out(`### Brands`);
out(`Expected brands with at least one curated pick: **${brandHit.length}/${expectedBrands.length} (${pct(brandHit.length, expectedBrands.length)})**`);
out();
out(`| Brand | Curated picks | In spec DB (recognised when you own it) |`);
out(`|---|---|---|`);
for (const b of expectedBrands) {
  const picks = curatedList.filter((c) => compact(c.brand) === compact(b));
  out(`| ${b} | ${picks.map((p) => `${p.model} (${p.type}, ${p.tier})`).join(", ") || "**none**"} | ${specBrands.has(compact(b)) ? "yes" : "no"} |`);
}
out();

// Coverage grid: how many options per type × tier × focus
out(`### Choice depth (curated options per type × budget tier × brew style)`);
out(`Fewer than 2 options means users effectively get no choice there.`);
out();
out(`| Type | Tier | espresso | filter | both |`);
out(`|---|---|---|---|---|`);
const thin: string[] = [];
for (const type of TYPES) {
  for (const tier of TIERS) {
    const cell = (f: "espresso" | "filter" | "both") => (curated[type] ?? []).filter((c) => c.tier === tier && c.focus.includes(f)).length;
    const row = [cell("espresso"), cell("filter"), cell("both")];
    row.forEach((n, i) => n < 2 && thin.push(`${type}/${tier}/${["espresso", "filter", "both"][i]} (${n})`));
    out(`| ${type} | ${tier} | ${row.join(" | ")} |`);
  }
}
out();
out(`Thin cells: ${thin.join(", ") || "none"}`);
out();

// Spec DB recognition
const recognised = market.filter((m) => findSpec(allSpecs, m.brand, m.model));
out(`### Spec database recognition`);
out(`Market models our spec DB recognises (so a user who owns one gets exact compatibility): **${recognised.length}/${market.length} (${pct(recognised.length, market.length)})**`);
out();
out(`Not recognised (★★★ first): ${market.filter((m) => !findSpec(allSpecs, m.brand, m.model)).sort((a, b) => b.reputation - a.reputation).map((m) => `${m.brand} ${m.model}`).join(", ")}`);
out();

// Catalog availability of curated picks
out(`### Catalog availability of curated picks (from local cache)`);
const avail = curatedList.map((c) => ({ c, ev: catalogEvidence(c) }));
const notCached = avail.filter((a) => !a.ev.cached);
const noListings = avail.filter((a) => a.ev.cached && a.ev.listings === 0);
out(`- With listings a US shopper can buy: ${avail.filter((a) => a.ev.listings > 0).length}/${curatedList.length}`);
out(`- No listings a US shopper can buy (never shown): ${noListings.map((a) => `${a.c.brand} ${a.c.model}`).join(", ") || "none"}`);
out(`- Not in cache yet (open Explore once to fill it): ${notCached.map((a) => `${a.c.brand} ${a.c.model}`).join(", ") || "none"}`);
out();

/* ---------- 2. PRECISION ---------- */
out(`## 2. Precision — are the picks good?`);
out();

// 2a. Quality / reputation
out(`### 2a. Quality & reputation of every curated pick`);
out();
out(`| Pick | Type | Our tier | Reference | Market price | Buyer rating (catalog) | Flags |`);
out(`|---|---|---|---|---|---|---|`);
let reputable = 0;
const tierBands: Partial<Record<EquipmentType, [number, number]>> = {
  "espresso-machine": [700, 2000], grinder: [250, 800], scale: [60, 160], kettle: [70, 160], brewer: [100, 300],
};
for (const { c, ev } of avail) {
  const r = refFor(c.brand, c.model);
  const flags: string[] = [];
  if (!r) flags.push("not in reference");
  else if (r.reputation < 2) flags.push("low reputation");
  if (r && r.reputation >= 2) reputable++;
  if (ev.rating && ev.rating.value < 4.3) flags.push(`rating ${ev.rating.value}`);
  if (ev.rating && ev.rating.count < 20) flags.push("few reviews");
  if (ev.cached && !ev.rating) flags.push("no ratings");
  const band = tierBands[c.type];
  if (r && band) {
    const expected: Tier = r.priceUsd < band[0] ? "value" : r.priceUsd < band[1] ? "mid" : "premium";
    if (expected !== c.tier) flags.push(`tier looks ${expected} at ~$${r.priceUsd}`);
  }
  out(`| ${c.brand} ${c.model} | ${c.type} | ${c.tier} | ${r ? "★".repeat(r.reputation) : "—"} | ${r ? `~$${r.priceUsd}` : "—"} | ${ev.rating ? `${ev.rating.value} (${ev.rating.count})` : "—"} | ${flags.join("; ") || "ok"} |`);
}
metric("Precision: curated picks well regarded (★★+)", reputable / curatedList.length, THRESHOLDS.qualityPrecision);
out();
out(`Well regarded (★★+): **${reputable}/${curatedList.length} (${pct(reputable, curatedList.length)})**`);
out();

// 2b. Spec accuracy vs reference
out(`### 2b. Spec database accuracy vs reference`);
const mismatches: string[] = [];
for (const r of market) {
  if (!r.ref) continue;
  const hit = findSpec(allSpecs, r.brand, r.model);
  if (!hit) continue;
  const s = hit.spec;
  const name = `${r.brand} ${r.model}`;
  if (s.kind === "espresso-machine") {
    const m = s as MachineSpec;
    if (r.ref.basketSize && m.format === "portafilter" && m.basketSize !== r.ref.basketSize) mismatches.push(`${name}: basket ${m.basketSize} mm (reference ${r.ref.basketSize} mm)`);
    if (r.ref.builtInGrinder !== undefined && m.builtInGrinder !== r.ref.builtInGrinder) mismatches.push(`${name}: built-in grinder ${m.builtInGrinder} (reference ${r.ref.builtInGrinder})`);
    if (r.ref.superAutomatic !== undefined && (m.format === "super-automatic") !== r.ref.superAutomatic) mismatches.push(`${name}: format ${m.format}`);
    if (r.ref.alsoBrews !== undefined && m.alsoBrews !== r.ref.alsoBrews) mismatches.push(`${name}: alsoBrews ${m.alsoBrews}`);
  }
  if (s.kind === "grinder") {
    const g = s as GrinderSpec;
    if (r.ref.burr && g.burr !== r.ref.burr) mismatches.push(`${name}: ${g.burr} burrs (reference ${r.ref.burr})`);
    if (r.ref.burrMm && Math.abs(g.burrMm - r.ref.burrMm) > 2) mismatches.push(`${name}: ${g.burrMm} mm burrs (reference ${r.ref.burrMm} mm)`);
    if (r.ref.espresso !== undefined) {
      const ours = g.espresso === "precise" || g.espresso === "entry";
      if (ours !== r.ref.espresso) mismatches.push(`${name}: espresso-capable ${ours} (${g.espresso}) vs reference ${r.ref.espresso}`);
    }
  }
}
metric("Spec mismatches vs reference", mismatches.length, THRESHOLDS.specMismatches, false);
out(mismatches.length ? mismatches.map((m) => `- ${m}`).join("\n") : "No mismatches.");
out();

// 2c. Compatibility of what we'd actually show, checked with independent rules
out(`### 2c. Compatibility of shown picks (independent rules)`);
out(`For each scenario × set shown × budget tier, the top ${PER_SET} picks are checked with rules written independently of evaluate.ts, using reference specs where known.`);
out();
const violations: string[] = [];
let checked = 0;
const refSpec = (c: Curated) => refFor(c.brand, c.model)?.ref;
for (const sc of scenarios) {
  const rec = recommend(sc.items, sc.cart ?? []);
  const setup = rec.setup;
  const machine = setup.machine?.spec;
  const grinder = setup.grinder?.spec;
  for (const set of rec.sets) {
    for (const tier of TIERS) {
      const { shown } = rankPicks(set.type, rec.focus, tier, set.setup ?? setup);
      for (const p of shown) {
        checked++;
        const where = `[${sc.name} · ${set.type} · ${tier}] ${p.c.brand} ${p.c.model}`;
        const ref = refSpec(p.c);
        // R1: a machine that only takes non-pressurized baskets needs an espresso-capable grinder.
        if (set.type === "grinder" && machine?.format === "portafilter" && machine.basketType === "non-pressurized") {
          const capable = ref?.espresso ?? ["precise", "entry"].includes((p.spec as GrinderSpec).espresso);
          if (!capable) violations.push(`${where}: can't grind for the ${setup.machine!.name}'s non-pressurized baskets`);
        }
        // R2: espresso-focused users never get a filter-only grinder.
        if (set.type === "grinder" && rec.focus === "espresso") {
          const capable = ref?.espresso ?? (p.spec as GrinderSpec).espresso !== "none";
          if (!capable) violations.push(`${where}: filter-only grinder for an espresso setup`);
        }
        // R3: owning a real espresso grinder → no machine with a grinder built in (redundant).
        if (set.type === "espresso-machine" && grinder && ["precise", "entry"].includes(grinder.espresso)) {
          const built = ref?.builtInGrinder ?? (p.spec as MachineSpec).builtInGrinder;
          if (built) violations.push(`${where}: has a built-in grinder but you own ${setup.grinder!.name}`);
        }
        // R4: sized accessories must come in the machine's basket size.
        if (set.type === "accessory" && machine?.format === "portafilter") {
          const a = p.spec as AccessorySpec;
          if (a.sizes?.length && !a.sizes.includes(machine.basketSize)) violations.push(`${where}: not made in ${machine.basketSize} mm`);
        }
        // R5: bean-to-cup machines have no portafilter: no tampers, baskets, funnels, screens.
        if (set.type === "accessory" && machine?.format === "super-automatic") {
          const role = (p.spec as AccessorySpec).role;
          if (["tamper", "distribution", "puck-screen", "funnel", "basket", "portafilter", "knock-box"].includes(role)) violations.push(`${where}: portafilter accessory for a bean-to-cup machine`);
        }
        // R7: bottomless portafilters must fit the machine's mount, and a portafilter sold in several
        // mounts must name the variant to order. An unknown mount is only offered multi-mount ones.
        if (set.type === "accessory" && machine?.format === "portafilter" && (p.spec as AccessorySpec).role === "portafilter") {
          const a = p.spec as AccessorySpec;
          const fam = machine.portafilter;
          if (fam === "unknown") {
            if ((a.families?.length ?? 0) <= 2) violations.push(`${where}: brand-only portafilter offered for an unknown mount`);
          } else if (!a.families?.includes(fam)) violations.push(`${where}: doesn't fit the ${fam} mount`);
          else if ((a.families?.length ?? 0) > 1 && a.variantByFamily && !a.variantByFamily[fam]) violations.push(`${where}: no ${fam} variant named`);
        }
        // R6: compact drip trays need a small scale.
        if (set.type === "scale" && machine?.dripTray === "compact" && (p.spec as ScaleSpec).widthMm > 110) {
          violations.push(`${where}: ${(p.spec as ScaleSpec).widthMm} mm wide for a compact drip tray`);
        }
      }
    }
  }
}
metric("Compatibility violations in shown picks", violations.length, THRESHOLDS.compatViolations, false);
out(`Picks checked: ${checked} · Violations: **${violations.length}**`);
out();
if (violations.length) out(violations.map((v) => `- ${v}`).join("\n"));
out();

/* ---------- 3. BRAND TRACE ---------- */
out(`## 3. Brand trace: ${traceBrands.join(", ")}`);
out();
for (const brand of traceBrands) {
  out(`### ${brand}`);
  const refs = market.filter((m) => compact(m.brand) === compact(brand));
  const picks = curatedList.filter((c) => compact(c.brand) === compact(brand));
  out(`- Market models in reference: ${refs.map((r) => `${r.model} (${r.type}, ~$${r.priceUsd}, ${"★".repeat(r.reputation)})`).join(", ") || "none"}`);
  out(`- Curated picks (the only models that can ever be recommended): ${picks.map((p) => `${p.model} (${p.type}, ${p.tier} tier, focus ${p.focus.join("/")})`).join(", ") || "**none**"}`);
  out(`- In spec DB (recognised when owned): ${allSpecs.filter((s) => compact(s.brand) === compact(brand)).map((s) => s.model).join(", ") || "none"}`);
  for (const p of picks) {
    const ev = catalogEvidence(p);
    out(`- ${p.model}: catalog ${ev.cached ? `${ev.listings} genuine listing(s)${ev.rating ? `, rated ${ev.rating.value} (${ev.rating.count})` : ""}` : "not cached yet"}`);
    for (const sc of scenarios) {
      const rec = recommend(sc.items, sc.cart ?? []);
      const set = rec.sets.find((s) => s.type === p.type);
      if (!set) {
        const why = sc.items.some((i) => i.type === p.type) ? "you already own one" : rec.covered.some((c) => c.type === p.type) ? "covered by your gear" : "not needed for this setup";
        out(`  - ${sc.name}: **${p.type} set not shown** (${why})`);
        continue;
      }
      const same = (c: Curated) => c.brand === p.brand && c.model === p.model;
      const cells = TIERS.map((tier) => {
        const { shown, ranked, excluded } = rankPicks(p.type, rec.focus, tier, set.setup ?? rec.setup);
        const pos = ranked.findIndex((r) => same(r.c));
        if (shown.some((s) => same(s.c))) return `${tier}: shown #${pos + 1}`;
        if (pos >= 0) return `${tier}: ranked #${pos + 1} of ${ranked.length}, below the top ${PER_SET}`;
        return `${tier}: excluded (${excluded.find((e) => same(e.c))?.why ?? "?"})`;
      });
      out(`  - ${sc.name}: ${cells.join(" · ")}`);
    }
  }
  out();
}

/* ---------- SUMMARY ---------- */
out(`## Summary`);
out();
out(`| Check | Value | Threshold | Result |`);
out(`|---|---|---|---|`);
for (const r of results) {
  const v = r.higherIsBetter ? `${Math.round(r.value * 100)}%` : String(r.value);
  const t = r.higherIsBetter ? `≥ ${Math.round(r.threshold * 100)}%` : `≤ ${r.threshold}`;
  out(`| ${r.metric} | ${v} | ${t} | ${r.pass ? "PASS" : "**FAIL**"} |`);
}

mkdirSync("audit/reports", { recursive: true });
const file = `audit/reports/audit-${date}.md`;
writeFileSync(file, lines.join("\n") + "\n");
console.log(lines.slice(lines.indexOf("## Summary")).join("\n"));
console.log(`\nFull report: ${file}`);
process.exitCode = results.every((r) => r.pass) ? 0 : 1;
