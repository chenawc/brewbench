/**
 * Baseline tests: run before a launch or a big update.
 *
 *   npm run baseline                                   # build, start the site locally, run everything
 *   npm run baseline -- --url https://brewbench.coffee   # test a deployed site
 *   npm run baseline -- --only scenarios --scenarios gaggia,dedica          # a subset
 *   npm run baseline -- --no-browser
 *
 * Suites: build (type checks + production build), audit (catalog audit), sizes (links when a store's
 * catalog can't be reached), api (endpoints, errors, the
 * built site), scenarios (Explore gear picks for every equipment scenario), kits (kits and budget kits
 * for every scenario), browser (pages and main flows in headless Chrome).
 *
 * Writes tests/baseline/reports/baseline-<date-time>.md (and .json), lists what changed since the last
 * run, and exits with code 1 if anything blocking was found.
 */
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { ChildProcess } from "node:child_process";
import { recommend } from "../../src/lib/recommend.ts";
import { availableRoles } from "../../src/lib/accessoryRoles.ts";
import { buildSetup } from "../../src/lib/compat/resolve.ts";
import type { EquipmentItem, EquipmentType } from "../../src/types/equipment.ts";
import type { AccessoryRole } from "../../src/lib/compat/types.ts";
import type { CartItem } from "../../src/types/cart.ts";
import type { PicksResponse, Tier } from "../../src/types/picks.ts";
import type { CustomKitResponse, KitsResponse, KitStyle } from "../../src/types/kits.ts";
import { scenarios, type Gear, type Scenario } from "./scenarios.ts";
import { api, checked, counts, findings, flag, pool, run, startServer, type Finding } from "./lib.ts";
import { checkFit, checkKit, checkListing, checkPrice, checkSet } from "./rules.ts";
import { browserSuite } from "./browser.ts";

const ROOT = resolve(import.meta.dirname, "../..");
const REPORTS = join(import.meta.dirname, "reports");
const args = process.argv.slice(2);
const arg = (name: string) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
const remote = arg("--url")?.replace(/\/$/, "");
const only = arg("--only")?.split(",");
const pickScenarios = arg("--scenarios")?.split(",");
const want = (suite: string) => (!only || only.includes(suite)) && !(suite === "browser" && args.includes("--no-browser"));
const PORT = Number(arg("--port") ?? 8790);
const started = new Date();
const log = (s: string) => process.stdout.write(`${s}\n`);

/* ---------------- Build and audit ---------------- */

async function buildSuite() {
  log("• build: type checks and production build…");
  const r = await run("npm", ["run", "build"], { cwd: ROOT });
  checked("build");
  if (r.code !== 0) flag("blocking", "build", "build.failed", "npm run build", r.out.split("\n").filter((l) => /error|failed/i.test(l)).slice(0, 15).join("\n") || r.out.slice(-1500));
  const big = r.out.match(/chunks are larger than (\d+) kB/);
  if (big) flag("info", "build", "build.large-chunk", "vite build", "The main script is over 500 kB (slower first load).");
}

async function auditSuite() {
  log("• audit: catalog recall and precision…");
  const r = await run(process.execPath, ["--env-file-if-exists=.env", "audit/run.ts"], { cwd: ROOT });
  checked("audit", 6);
  const failed = r.out.split("\n").filter((l) => /\|\s*FAIL\s*\|/.test(l));
  for (const l of failed) flag("blocking", "audit", "audit.threshold", "audit/run.ts", l.replace(/\s*\|\s*/g, " | ").trim());
  if (r.code !== 0 && !failed.length) flag("blocking", "audit", "audit.crashed", "audit/run.ts", r.out.slice(-1500));
}

/* ---------------- Sizes when a store can't be reached ---------------- */

async function sizesSuite() {
  log("• sizes: links when a store's catalog can't be reached…");
  // In a temporary folder, so its stand-in answers never reach the real caches.
  const r = await run(process.execPath, [join(import.meta.dirname, "sizes.ts")], { cwd: mkdtempSync(join(tmpdir(), "brewbench-sizes-")), timeoutMs: 60_000 });
  const last = r.out.trim().split("\n").at(-1) ?? "";
  if (r.code !== 0 || !last.startsWith("{")) return flag("blocking", "sizes", "sizes.crashed", "tests/baseline/sizes.ts", r.out.slice(-1500));
  const { checks, problems } = JSON.parse(last) as { checks: number; problems: string[] };
  checked("sizes", checks);
  for (const p of problems) flag("blocking", "sizes", "sizes.wrong-variant", p.split(":")[0], p);
}

/* ---------------- API and the built site ---------------- */

async function apiSuite(base: string) {
  log("• api: endpoints, errors and the built site…");
  const where = (p: string) => p;
  const expectStatus = async (path: string, body: unknown, status: number, label: string) => {
    const r = await api(base, path, body, 60_000);
    checked("api");
    if (r.status !== status) flag(r.status >= 500 || r.status === 0 ? "blocking" : "notable", "api", "api.status", where(path), `${label}: expected HTTP ${status}, got ${r.status || r.error}.`);
    return r;
  };
  const health = await expectStatus("/api/health", undefined, 200, "Health check");
  const h = health.body as { channel3?: string; shopify?: string } | undefined;
  if (h?.channel3?.startsWith("missing")) flag("notable", "api", "api.channel3-off", "/api/health", "Channel3 isn't configured, so only Shopify stores are searched.");
  if (h?.shopify === "keyless") flag("info", "api", "api.shopify-keyless", "/api/health", "Shopify runs keyless (lower rate limits).");

  await expectStatus("/api/picks", { type: "toaster" }, 400, "Unknown equipment type");
  await expectStatus("/api/picks", { type: "grinder", focus: "tea" }, 400, "Unknown brew focus");
  await expectStatus("/api/kits", { style: "tea" }, 400, "Unknown kit style");
  await expectStatus("/api/kits/custom", { style: "espresso", budget: 5 }, 400, "Budget below the minimum");
  await expectStatus("/api/catalog/search?model=a", undefined, 400, "Search with no model");
  await expectStatus("/api/nope", undefined, 404, "Unknown API path");
  await expectStatus("/api/order", { type: "accessory", brand: "Normcore" }, 400, "Order with no model");

  // Malformed JSON must be a 4xx, never a server error.
  checked("api");
  const bad = await fetch(base + "/api/picks", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{not json" }).then((r) => r.status, () => 0);
  if (bad >= 500 || bad === 0) flag("blocking", "api", "api.bad-json", "/api/picks", `Malformed JSON gave HTTP ${bad}.`);

  // Catalog search for a well-known model.
  const search = await expectStatus("/api/catalog/search?brand=Breville&model=Bambino%20Plus&type=espresso-machine", undefined, 200, "Catalog search");
  const results = (search.body as { results?: { title: string }[] } | undefined)?.results ?? [];
  checked("api");
  if (!results.length) flag("blocking", "api", "api.search-empty", "/api/catalog/search", "No results for Breville Bambino Plus.");
  else if (!results.some((r) => /bambino/i.test(r.title))) flag("notable", "api", "api.search-off", "/api/catalog/search", `Results for Bambino Plus don't mention it: ${results.slice(0, 3).map((r) => r.title).join("; ")}.`);

  // The cart's "order this variant" call picks the right size.
  const order = await expectStatus("/api/order", { type: "accessory", brand: "Normcore", model: "Tamper", want: { units: { mm: 58.5 }, label: "58.5 mm", why: "test" } }, 200, "Order lookup");
  const product = (order.body as { product?: any } | undefined)?.product;
  checked("api");
  if (!product) flag("notable", "api", "api.order-empty", "/api/order", "No listing returned for a 58.5 mm Normcore tamper.");
  else if (/\b5[0-4](\.\d)?\s?mm/i.test(JSON.stringify(product.selected ?? []))) flag("blocking", "api", "api.order-size", "/api/order", `Asked for 58.5 mm, got ${JSON.stringify(product.selected)}.`);

  // The built site: pages, deep links, scripts, missing files, no escaping the site folder.
  const page = async (path: string) => {
    checked("api");
    try {
      const r = await fetch(base + path, { signal: AbortSignal.timeout(20_000) });
      return { status: r.status, type: r.headers.get("content-type") ?? "", text: await r.text() };
    } catch (e) {
      return { status: 0, type: "", text: (e as Error).message };
    }
  };
  const home = await page("/");
  if (home.status !== 200 || !/<div id="root">/.test(home.text)) {
    flag("blocking", "api", "site.home", "/", `Home page isn't served (HTTP ${home.status}). Locally, the build suite must run first.`);
    return;
  }
  for (const path of ["/explore", "/kits", "/my-equipment", "/videos"]) {
    const r = await page(path);
    if (r.status !== 200 || !/<div id="root">/.test(r.text)) flag("blocking", "api", "site.deep-link", path, `Refreshing ${path} doesn't load the app (HTTP ${r.status}).`);
  }
  for (const src of [...home.text.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((m) => m[1])) {
    const r = await page(src);
    if (r.status !== 200) flag("blocking", "api", "site.asset", src, `Script or style missing (HTTP ${r.status}).`);
  }
  const missing = await page("/assets/does-not-exist.js");
  if (missing.status !== 404) flag("notable", "api", "site.missing-file", "/assets/does-not-exist.js", `A missing file gives HTTP ${missing.status}, not 404.`);
  for (const path of ["/../package.json", "/%2e%2e/package.json", "/..%2fserver/index.ts", "/.env"]) {
    const r = await page(path);
    if (/"private": true|createServer|API_KEY|SECRET/.test(r.text)) flag("blocking", "api", "site.traversal", path, "Serves a file from outside the built site.");
  }
}

/* ---------------- Equipment scenarios ---------------- */

const item = (g: Gear, i: number): EquipmentItem => ({ id: `t${i}`, type: g.type, brand: g.brand, model: g.model, details: g.details, addedAt: "2026-01-01T00:00:00.000Z" });
const cartItem = (g: Gear): CartItem => ({
  id: `${g.type}:${g.brand} ${g.model}`,
  type: g.type,
  brand: g.brand,
  model: g.model,
  tier: "mid",
  addedAt: "2026-01-01T00:00:00.000Z",
  product: { source: "shopify", id: "test", title: `${g.brand} ${g.model}`, url: "https://example.com", matchScore: 1, price: { amount: 1, currency: "USD" } } as any,
});

interface ScenarioResult {
  id: string;
  name: string;
  focus: string;
  tier: string;
  sets: string[];
  picks: number;
  kits: number;
}

async function scenarioSuite(base: string, s: Scenario): Promise<ScenarioResult> {
  const owned = s.owned.map(item);
  const cart = (s.cart ?? []).map(cartItem);
  const rec = recommend(owned, cart, s.focus);
  const W = (x: string) => `${s.id} · ${x}`;
  const result: ScenarioResult = { id: s.id, name: s.name, focus: rec.focus, tier: rec.tier, sets: [], picks: 0, kits: 0 };

  // What Explore offers.
  checked("scenarios");
  const offered = rec.sets.map((x) => x.type);
  const ownedTypes = new Set(owned.map((i) => i.type));
  for (const t of offered) if (ownedTypes.has(t) && t !== "accessory") flag("blocking", "scenarios", "sets.owned", W("Explore"), `Offers ${t}s although the shopper owns one.`);
  for (const t of s.expect?.sets ?? []) if (!offered.includes(t)) flag("blocking", "scenarios", "sets.missing", W("Explore"), `Doesn't offer ${t}s.`);
  for (const t of s.expect?.noSets ?? []) if (offered.includes(t)) flag("blocking", "scenarios", "sets.unexpected", W("Explore"), `Offers ${t}s, which this setup doesn't need.`);
  if (rec.focus === "filter" && rec.sets.find((x) => x.type === "espresso-machine")?.essential) flag("blocking", "scenarios", "sets.essential", W("Explore"), "Marks an espresso machine essential for a filter-only shopper.");
  for (const t of s.expect?.essential ?? []) if (!rec.sets.find((x) => x.type === t)?.essential) flag("notable", "scenarios", "sets.not-essential", W("Explore"), `${t} isn't marked essential.`);

  for (const set of rec.sets) {
    const roles: (AccessoryRole | undefined)[] = set.type === "accessory" ? availableRoles(set.setup, rec.focus) : [undefined];
    if (set.type === "accessory") {
      for (const r of s.expect?.roles ?? []) if (!roles.includes(r)) flag("blocking", "scenarios", "roles.missing", W("accessories"), `Doesn't offer ${r}s.`);
      for (const r of s.expect?.noRoles ?? []) if (roles.includes(r)) flag("blocking", "scenarios", "roles.unexpected", W("accessories"), `Offers ${r}s, which don't fit this setup.`);
    }
    for (const role of roles) {
      const label = role ? `accessory/${role}` : set.type;
      result.sets.push(label);
      const r = await api<PicksResponse>(base, "/api/picks", { type: set.type, focus: rec.focus, tier: rec.tier, setup: set.setup, role });
      if (r.status !== 200 || !r.body) {
        flag("blocking", "scenarios", "api.picks", W(label), `Picks request failed: HTTP ${r.status} ${r.error ?? ""}`);
        continue;
      }
      const picks = r.body.picks ?? [];
      result.picks += picks.length;
      checkSet("scenarios", W(label), picks, set.essential, r.ms, set.type === "scale" ? set.setup : undefined);
      for (const p of picks) {
        const where = W(`${label} · ${p.brand} ${p.model}`);
        checkListing("scenarios", where, p.product, p.offers);
        checkPrice("scenarios", where, set.type, p.brand, p.model, p.product);
        checkFit("scenarios", where, set.type, p.brand, p.model, p.product, p.fit?.checks ?? [], set.setup, rec.focus);
        if (role && s.expect?.roleCheck?.role === role) {
          const said = [p.fit?.variant ?? "", ...(p.fit?.checks ?? []).map((c) => c.text), ...(p.product?.order ?? []).map((o) => o.label)].join(" ");
          if (!s.expect.roleCheck.text.test(said)) flag("blocking", "scenarios", "expect.role-text", where, `Expected ${s.expect.roleCheck.text} in what we tell the shopper; got: ${said.slice(0, 200)}`);
        }
      }
    }
  }
  if (s.expect?.roleCheck && !result.sets.includes(`accessory/${s.expect.roleCheck.role}`)) {
    flag("blocking", "scenarios", "expect.role-missing", W("accessories"), `Expected ${s.expect.roleCheck.role} picks to check, but none are offered.`);
  }

  // Other budgets for the first essential item: they should have picks too.
  const main = rec.sets.find((x) => x.essential && x.type !== "accessory");
  if (main) {
    for (const tier of (["value", "mid", "premium"] as Tier[]).filter((t) => t !== rec.tier)) {
      const r = await api<PicksResponse>(base, "/api/picks", { type: main.type, focus: rec.focus, tier, setup: main.setup });
      checked("scenarios");
      if (r.status !== 200) flag("blocking", "scenarios", "api.picks", W(`${main.type} @ ${tier}`), `Picks request failed: HTTP ${r.status}.`);
      else if (!r.body?.picks?.length) flag("notable", "scenarios", "set.empty-tier", W(`${main.type} @ ${tier}`), "No picks at this budget.");
    }
  }

  // Kits, as the Kits page asks for them.
  const coveredTypes = [...new Set([...owned.map((i) => i.type), ...cart.filter((c) => c.type !== "accessory").map((c) => c.type)])] as EquipmentType[];
  const exclude = cart.map((c) => `${c.brand} ${c.model}`);
  const hasMachine = coveredTypes.includes("espresso-machine");
  const hasFilter = coveredTypes.includes("brewer") || coveredTypes.includes("kettle") || !!rec.setup.machine?.spec.alsoBrews;
  const style: KitStyle = s.focus ?? (hasMachine ? (hasFilter ? "both" : "espresso") : hasFilter ? "filter" : "espresso");
  const kr = await api<KitsResponse>(base, "/api/kits", { style, setup: rec.setup, ownedTypes: coveredTypes, exclude }, 180_000);
  checked("kits");
  if (kr.status !== 200 || !kr.body) {
    flag("blocking", "kits", "api.kits", W(`kits/${style}`), `Kits request failed: HTTP ${kr.status} ${kr.error ?? ""}`);
    return result;
  }
  const kits = kr.body.kits ?? [];
  result.kits = kits.length;
  if (!kits.length) flag("blocking", "kits", "kits.none", W(`kits/${style}`), "No kits.");
  if (kr.ms > 60_000) flag("notable", "kits", "perf.slow", W(`kits/${style}`), `Took ${(kr.ms / 1000).toFixed(0)} s.`);
  const signatures = new Set<string>();
  for (const kit of kits) {
    const where = W(`kit "${kit.name}"`);
    checkKit("kits", where, kit, coveredTypes, exclude);
    const sig = kit.items.map((i) => `${i.brand} ${i.model}`).sort().join("|");
    if (signatures.has(sig)) flag("notable", "kits", "kits.identical", where, "Same items as another kit.");
    signatures.add(sig);
    for (const t of s.expect?.kitNoTypes ?? []) if (kit.items.some((i) => i.type === t)) flag("blocking", "kits", "expect.kit-type", where, `Includes a ${t}, which this setup doesn't need.`);
    // Each item against the shopper's gear plus the rest of the kit.
    const withKit = buildSetup([...owned, ...cart.map((c, i) => item(c, 100 + i)), ...kit.items.filter((i) => i.type !== "accessory").map((i, n) => item(i, 200 + n))]);
    for (const it of kit.items) {
      const w = `${where} · ${it.brand} ${it.model}`;
      checkListing("kits", w, it.product);
      checkFit("kits", w, it.type, it.brand, it.model, it.product, it.fit?.checks ?? [], withKit, style);
    }
    if (withKit.machine?.spec.builtInGrinder && withKit.machine.spec.format === "portafilter" && kit.items.some((i) => i.type === "grinder") && style === "espresso") {
      flag("notable", "kits", "kits.extra-grinder", where, `Adds a grinder although ${withKit.machine.name} has one built in.`);
    }
  }
  const totals = kits.map((k) => k.total.amount);
  if (totals.some((t, i) => i && t < totals[i - 1])) flag("notable", "kits", "kits.order", W(`kits/${style}`), `Kits aren't in price order: ${totals.map((t) => Math.round(t)).join(", ")}.`);

  // A kit to the shopper's own budget, set at the middle kit's price: it should fit.
  if (kits.length) {
    const budget = Math.round([...totals].sort((a, b) => a - b)[Math.floor(totals.length / 2)]) + 5;
    const cr = await api<CustomKitResponse>(base, "/api/kits/custom", { style, setup: rec.setup, ownedTypes: coveredTypes, exclude, budget }, 180_000);
    checked("kits");
    if (cr.status !== 200 || !cr.body) flag("blocking", "kits", "api.custom-kit", W(`custom $${budget}`), `Budget kit request failed: HTTP ${cr.status}.`);
    else if (!cr.body.kit) flag("blocking", "kits", "custom.none", W(`custom $${budget}`), "No kit at a budget an existing kit fits.");
    else {
      if (cr.body.overBudget) flag("notable", "kits", "custom.over", W(`custom $${budget}`), `Says over budget although a $${Math.round(budget - 5)} kit exists.`);
      if (!cr.body.overBudget && cr.body.kit.total.amount > budget + 1) flag("blocking", "kits", "custom.total", W(`custom $${budget}`), `Kit costs $${Math.round(cr.body.kit.total.amount)}, over the $${budget} budget, without saying so.`);
      checkKit("kits", W(`custom $${budget}`), cr.body.kit, coveredTypes, exclude);
    }
  }
  return result;
}

/* ---------------- Report ---------------- */

function previous(): Finding[] | undefined {
  try {
    const last = readdirSync(REPORTS).filter((f) => f.endsWith(".json")).sort().at(-1);
    return last ? (JSON.parse(readFileSync(join(REPORTS, last), "utf8")).findings as Finding[]) : undefined;
  } catch {
    return undefined;
  }
}

function report(target: string, results: ScenarioResult[], ran: string[]) {
  const key = (f: Finding) => `${f.severity}|${f.rule}|${f.where}`;
  const before = previous();
  const was = new Set((before ?? []).map(key));
  const now = new Set(findings.map(key));
  const added = before ? findings.filter((f) => !was.has(key(f))) : [];
  const fixed = before ? before.filter((f) => !now.has(key(f))) : [];
  const by = (s: string) => findings.filter((f) => f.severity === s);
  const blocking = by("blocking").length;
  const L: string[] = [];
  L.push(`# Baseline test report`, ``);
  L.push(`- **Run:** ${started.toISOString().replace("T", " ").slice(0, 16)} UTC, ${Math.round((Date.now() - started.getTime()) / 1000)} s`);
  L.push(`- **Site:** ${target}`);
  L.push(`- **Suites:** ${ran.join(", ")}`);
  L.push(`- **Result:** ${blocking ? `**FAIL**: ${blocking} blocking` : "**PASS**: nothing blocking"} · ${by("notable").length} notable · ${by("info").length} info`);
  L.push(`- **Checks run:** ${Object.entries(counts).map(([s, n]) => `${s} ${n}`).join(", ")}`, ``);
  if (before) {
    L.push(`## Since the last run`, ``);
    L.push(added.length ? `**New (${added.length}):**` : "No new findings.");
    for (const f of added) L.push(`- ${f.severity.toUpperCase()} · ${f.where}: ${f.message}`);
    if (fixed.length) L.push(``, `**Gone (${fixed.length}):** ${fixed.slice(0, 30).map((f) => `${f.rule} @ ${f.where}`).join("; ")}${fixed.length > 30 ? " …" : ""}`);
    L.push(``);
  }
  for (const sev of ["blocking", "notable", "info"] as const) {
    const list = by(sev);
    if (!list.length) continue;
    L.push(`## ${sev[0].toUpperCase() + sev.slice(1)} (${list.length})`, ``);
    const rules = [...new Set(list.map((f) => f.rule))];
    for (const r of rules) {
      const fs = list.filter((f) => f.rule === r);
      L.push(`### ${r} (${fs.length})`);
      for (const f of fs.slice(0, 40)) L.push(`- **${f.where}**: ${f.message.replace(/\n/g, " ")}`);
      if (fs.length > 40) L.push(`- …and ${fs.length - 40} more (see the .json report)`);
      L.push(``);
    }
  }
  if (results.length) {
    L.push(`## Scenarios`, ``, `| Scenario | Focus · budget | Sets checked | Picks | Kits | Findings |`, `|---|---|---|---|---|---|`);
    for (const r of results) {
      const n = findings.filter((f) => f.where.startsWith(`${r.id} ·`));
      const b = n.filter((f) => f.severity === "blocking").length;
      L.push(`| ${r.name} (\`${r.id}\`) | ${r.focus} · ${r.tier} | ${r.sets.length} | ${r.picks} | ${r.kits} | ${b ? `**${b} blocking**, ` : ""}${n.length - b} other |`);
    }
    L.push(``);
  }
  L.push(`Severity: **blocking** = must fix before launch (wrong or broken for shoppers); **notable** = worth a look (thin choice, slow, odd prices, warnings); **info** = context.`);
  mkdirSync(REPORTS, { recursive: true });
  const stamp = started.toISOString().slice(0, 19).replace(/[:T]/g, "-");
  const md = join(REPORTS, `baseline-${stamp}.md`);
  writeFileSync(md, L.join("\n") + "\n");
  writeFileSync(join(REPORTS, `baseline-${stamp}.json`), JSON.stringify({ started, target, ran, counts, findings, scenarios: results }, null, 2));
  return { md, blocking, added: added.length };
}

/* ---------------- Main ---------------- */

let server: ChildProcess | undefined;
const ran: string[] = [];
const results: ScenarioResult[] = [];
let target = remote ?? `http://127.0.0.1:${PORT} (local build)`;
try {
  if (!remote && want("build")) {
    ran.push("build");
    await buildSuite();
  }
  if (!remote && want("audit")) {
    ran.push("audit");
    await auditSuite();
  }
  if (!remote && want("sizes")) {
    ran.push("sizes");
    await sizesSuite();
  }
  const needsSite = ["api", "scenarios", "kits", "browser"].some(want);
  let base = remote ?? `http://127.0.0.1:${PORT}`;
  if (needsSite && !remote) {
    log(`• starting the site on port ${PORT}…`);
    server = await startServer(ROOT, PORT);
  }
  if (want("api")) {
    ran.push("api");
    await apiSuite(base);
  }
  if (want("scenarios") || want("kits")) {
    ran.push("scenarios", "kits");
    const list = scenarios.filter((s) => !pickScenarios || pickScenarios.includes(s.id));
    log(`• scenarios: ${list.length} equipment setups (picks and kits)…`);
    let done = 0;
    results.push(
      ...(await pool(list, 3, async (s) => {
        const r = await scenarioSuite(base, s).catch((e) => {
          flag("blocking", "scenarios", "scenario.crash", s.id, (e as Error).stack ?? String(e));
          return { id: s.id, name: s.name, focus: "-", tier: "-", sets: [], picks: 0, kits: 0 };
        });
        log(`  ${++done}/${list.length} ${s.id}`);
        return r;
      })),
    );
  }
  if (want("browser")) {
    ran.push("browser");
    log("• browser: pages and flows in headless Chrome…");
    const gaggia = scenarios.find((s) => s.id === "gaggia")!;
    await browserSuite(base, { gear: gaggia.owned.map(item) });
  }
} catch (e) {
  flag("blocking", "runner", "runner.crash", "-", (e as Error).stack ?? String(e));
} finally {
  server?.kill();
}

const { md, blocking, added } = report(target, results, ran);
const sum = (s: string) => findings.filter((f) => f.severity === s).length;
log(`\n${blocking ? "FAIL" : "PASS"}: ${sum("blocking")} blocking, ${sum("notable")} notable, ${sum("info")} info${added ? ` (${added} new since last run)` : ""}`);
for (const f of findings.filter((f) => f.severity === "blocking").slice(0, 15)) log(`  ✗ ${f.where}: ${f.message.split("\n")[0]}`);
log(`Report: ${md}`);
process.exit(blocking ? 1 : 0);
