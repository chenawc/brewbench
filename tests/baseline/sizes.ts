/**
 * What happens to sized products when a store's catalog can't be reached. Runs on its own with the
 * network replaced by a stand-in, in a temporary folder (so it never touches the real caches):
 *
 *   npm run baseline -- --only sizes
 *
 * The rule: a listing's link either opens the variant that fits, or the listing isn't shown. It must
 * never open the store's default size. Prints one JSON line: { checks, problems }.
 */
import type { CatalogProduct, ProductOption } from "../../src/types/catalog.ts";
import type { Want } from "../../src/lib/compat/types.ts";

for (const k of Object.keys(process.env)) if (/^(SHOPIFY|CHANNEL3)_/.test(k)) delete process.env[k];
process.env.CHANNEL3_API_KEY = "test";

const { withVariants, failedLookups } = await import("../../server/variants.ts");
const { wantFromLabel } = await import("../../src/lib/variants.ts");

interface Case {
  name: string;
  option: ProductOption;
  /** The variant that fits; the listing arrives pointing at the first value. */
  right: string;
  want?: Want;
  source?: "channel3";
}
const mm = (label: string) => wantFromLabel(label, "fits");
const cases: Case[] = [
  { name: "puck screen, option name in Chinese", option: { name: "尺寸", values: ["51mm", "53.3mm", "58.5mm"] }, right: "58.5mm", want: mm("58.5 mm") },
  { name: "tamper", option: { name: "Size", values: ["58.5mm", "53.3mm", "51mm"] }, right: "53.3mm", want: mm("53.3 mm") },
  { name: "dosing funnel", option: { name: "Size", values: ["51mm", "54mm", "58mm"] }, right: "58mm", want: mm("58 mm") },
  { name: "basket", option: { name: "Size", values: ["54mm 18g", "58mm 18g"] }, right: "58mm 18g", want: mm("18 g, 58 mm") },
  { name: "bottomless portafilter", option: { name: "Model", values: ["58mm Fits E61", "58mm Fits Gaggia"] }, right: "58mm Fits Gaggia", want: { ...mm("58 mm"), mount: "gaggia" } },
  { name: "milk pitcher", option: { name: "Size", values: ["20oz", "12oz"] }, right: "12oz", want: mm("12 oz") },
  { name: "grinder voltage", option: { name: "Voltage", values: ["230V", "120V"] }, right: "120V" },
  { name: "grinder voltage from Channel3", option: { name: "Voltage", values: ["230V", "120V"] }, right: "120V", source: "channel3" },
];

const problems: string[] = [];
let checks = 0;
const expect = (ok: boolean, what: string) => {
  checks++;
  if (!ok) problems.push(what);
};

const link = (id: string, label: string) => `https://store.example/${id}?variant=${encodeURIComponent(label)}`;
const listing = (c: Case, id: string): CatalogProduct => ({
  source: c.source ?? "shopify",
  id,
  title: `Test ${c.name.split(",")[0]}`,
  price: { amount: 20, currency: "USD" },
  url: link(id, c.option.values[0]),
  seller: "Store",
  domain: "store.example",
  options: [c.option],
  selected: [{ name: c.option.name, label: c.option.values[0] }],
  matchScore: 1,
});

/** The stand-in network: fails the next `failing` requests, else answers with the variant asked for. */
let failing = 0;
let requests = 0;
globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
  requests++;
  if (failing-- > 0) throw new Error("store unreachable (test)");
  const url = new URL(String(input));
  if (init?.method === "POST") {
    const { id, selected } = JSON.parse(String(init.body)).params.arguments.catalog;
    const variant = { url: link(id, selected[0].label), options: selected, seller: { name: "Store", url: "https://store.example" }, price: { amount: 2000, currency: "USD" } };
    return Response.json({ result: { structuredContent: { product: { variants: [variant] } } } });
  }
  throw new Error(`unexpected request ${url.pathname}`);
}) as typeof fetch;

await Promise.all(
  cases.map(async (c, n) => {
    failing = Infinity;
    const before = failedLookups();
    const out = await withVariants([listing(c, `down-${n}`)], c.want);
    const wrong = out.find((p) => p.selected?.[0]?.label !== c.right);
    expect(!wrong, `${c.name}: with the store's catalog down, the link opens "${wrong?.selected?.[0]?.label}" instead of "${c.right}".`);
    expect(failedLookups() > before, `${c.name}: a failed lookup isn't reported, so the response would be cached.`);
  }),
);

const c = cases[0];
const labelOf = (out: CatalogProduct[]) => out[0]?.selected?.[0]?.label;

failing = 1;
let out = await withVariants([listing(c, "blip")], c.want);
expect(labelOf(out) === c.right && out[0].url === link("blip", c.right), `One failed request: expected a retry to find "${c.right}", got "${labelOf(out)}".`);

// A store that needs no lookup stays while the unreachable one is left out.
failing = Infinity;
const ready = { ...listing(c, "ready"), selected: [{ name: c.option.name, label: c.right }], url: link("ready", c.right) };
out = await withVariants([listing(c, "down"), ready], c.want);
expect(out.length === 1 && out[0].id === "ready", `One store unreachable: expected only the other store, got ${out.map((p) => p.id).join(", ") || "none"}.`);

// Several shoppers wanting the same variant at once is one request.
failing = 0;
requests = 0;
await Promise.all(Array.from({ length: 5 }, () => withVariants([listing(c, "shared")], c.want)));
expect(requests === 1, `Five requests for one variant asked the store ${requests} times.`);

// Yesterday's answer has expired, but it's still the right size: use it when the store can't be reached.
// (Last, because the rate limiter reads the clock too.)
failing = 0;
await withVariants([listing(c, "known")], c.want);
const realNow = Date.now;
Date.now = () => realNow() + 25 * 60 * 60 * 1000;
failing = Infinity;
out = await withVariants([listing(c, "known")], c.want);
expect(labelOf(out) === c.right, `Store unreachable a day later: expected the last known "${c.right}", got "${labelOf(out)}".`);

console.log(JSON.stringify({ checks, problems }));
process.exit(0);
