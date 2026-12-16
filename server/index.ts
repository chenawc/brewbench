import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { EquipmentType } from "../src/types/equipment.ts";
import type { BrewFocus, Tier } from "../src/types/picks.ts";
import type { Setup } from "../src/lib/compat/types.ts";
import { channel3Configured } from "./providers/channel3.ts";
import { shopifyKeyConfigured } from "./providers/shopifyAuth.ts";
import { searchCatalog } from "./catalog.ts";
import { curated, getPicks, orderFor } from "./picks.ts";
import type { Want } from "../src/lib/compat/types.ts";
import { getCustomKit, getKits } from "./kits.ts";
import type { KitStyle } from "../src/types/kits.ts";
import { hasBuiltSite, serveStatic } from "./static.ts";
import { isAccessoryRole } from "../src/lib/accessoryRoles.ts";
import { getInventory } from "./inventory.ts";

/**
 * Small API server. Keeps provider keys off the browser; Vite proxies /api here in development.
 * In production (npm run build && npm start) it also serves the built site from dist/.
 *   GET /api/catalog/search?brand=Breville&model=Barista%20Express&year=2021
 *   POST /api/picks  { type, focus, tier, setup, role? }   (setup = resolved specs of what the user owns;
 *                    role = one accessory type, e.g. "tamper", for type "accessory")
 *   GET  /api/inventory?type=…[&refresh=1]   (debug: every pick with its spec and listings)
 *   POST /api/kits   { style, setup, ownedTypes, exclude }   (setup/ownedTypes include the cart)
 *   POST /api/kits/custom   { ...same, budget }   (one kit built to the user's budget in USD)
 */
// Hosts like Railway assign PORT; API_PORT is the local-dev setting Vite's proxy also reads.
const PORT = Number(process.env.PORT ?? process.env.API_PORT ?? 8787);
const HOST = process.env.HOST ?? "0.0.0.0";
const FOCUSES: BrewFocus[] = ["espresso", "filter", "both"];
const TIERS: Tier[] = ["value", "mid", "premium"];

/** Read a small JSON body (setups are a few KB at most). */
/** A request the client got wrong: answered with 400, not logged as a server error. */
class BadRequest extends Error {}

async function readJson(req: IncomingMessage): Promise<any> {
  let raw = "";
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 32_000) throw new BadRequest("body too large");
  }
  try {
    return raw ? JSON.parse(raw) : undefined;
  } catch {
    throw new BadRequest("invalid JSON");
  }
}

const send = (res: ServerResponse, status: number, body: unknown) => {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(body));
};

createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", `http://${req.headers.host}`);
  const q = url.searchParams;

  try {
    if (req.method === "GET" && url.pathname === "/api/catalog/search") {
      const brand = (q.get("brand") ?? "").trim().slice(0, 80);
      const model = (q.get("model") ?? "").trim().slice(0, 120);
      const yearRaw = Number(q.get("year"));
      const year = Number.isInteger(yearRaw) && yearRaw > 1900 ? yearRaw : undefined;
      const typeRaw = q.get("type") as EquipmentType | null;
      const type = typeRaw && /^[a-z-]{2,30}$/.test(typeRaw) ? typeRaw : undefined;
      if (model.length < 2) return send(res, 400, { error: "model is required" });
      return send(res, 200, await searchCatalog(brand, model, year, 6, type));
    }

    // Debug only: everything we can recommend, with listings. Backs the unlinked /inventory page.
    if (req.method === "GET" && url.pathname === "/api/inventory") {
      const type = q.get("type") as EquipmentType;
      if (!curated[type]) return send(res, 400, { error: "invalid type" });
      return send(res, 200, await getInventory(type, q.get("refresh") === "1"));
    }

    if (req.method === "POST" && url.pathname === "/api/picks") {
      const body = await readJson(req);
      const type = body?.type as EquipmentType;
      const focus = (body?.focus ?? "both") as BrewFocus;
      const tier = (body?.tier ?? "mid") as Tier;
      if (!curated[type] || !FOCUSES.includes(focus) || !TIERS.includes(tier)) {
        return send(res, 400, { error: "invalid type, focus or tier" });
      }
      const setup = (body?.setup && typeof body.setup === "object" ? body.setup : {}) as Setup;
      const role = type === "accessory" && isAccessoryRole(body?.role) ? body.role : undefined;
      return send(res, 200, await getPicks(type, focus, tier, setup, role));
    }

    if (req.method === "POST" && url.pathname === "/api/kits") {
      const body = await readJson(req);
      const style = (body?.style ?? "espresso") as KitStyle;
      if (!FOCUSES.includes(style)) return send(res, 400, { error: "invalid style" });
      const setup = (body?.setup && typeof body.setup === "object" ? body.setup : {}) as Setup;
      const ownedTypes = (Array.isArray(body?.ownedTypes) ? body.ownedTypes : []).filter((t: unknown) => typeof t === "string" && t in curated) as EquipmentType[];
      const exclude = (Array.isArray(body?.exclude) ? body.exclude : [])
        .filter((e: unknown) => typeof e === "string" && e.length <= 120)
        .slice(0, 50) as string[];
      return send(res, 200, await getKits(style, setup, ownedTypes, exclude));
    }

    if (req.method === "POST" && url.pathname === "/api/kits/custom") {
      const body = await readJson(req);
      const style = (body?.style ?? "espresso") as KitStyle;
      const budget = Number(body?.budget);
      if (!FOCUSES.includes(style)) return send(res, 400, { error: "invalid style" });
      if (!Number.isFinite(budget) || budget < 10 || budget > 50_000) return send(res, 400, { error: "budget must be 10 to 50,000 USD" });
      const setup = (body?.setup && typeof body.setup === "object" ? body.setup : {}) as Setup;
      const ownedTypes = (Array.isArray(body?.ownedTypes) ? body.ownedTypes : []).filter((t: unknown) => typeof t === "string" && t in curated) as EquipmentType[];
      const exclude = (Array.isArray(body?.exclude) ? body.exclude : [])
        .filter((e: unknown) => typeof e === "string" && e.length <= 120)
        .slice(0, 50) as string[];
      return send(res, 200, await getCustomKit(style, setup, ownedTypes, exclude, Math.round(budget)));
    }

    // The listing to order for one cart item, in the variant that fits (see orderFor).
    if (req.method === "POST" && url.pathname === "/api/order") {
      const body = await readJson(req);
      const type = body?.type as EquipmentType;
      const str = (v: unknown, max: number) => (typeof v === "string" && v.length <= max ? v : undefined);
      const brand = str(body?.brand, 80);
      const model = str(body?.model, 120);
      if (!curated[type] || !brand || !model) return send(res, 400, { error: "invalid type, brand or model" });
      const w = body?.want;
      const units: Want["units"] = {};
      for (const u of ["mm", "g", "oz"] as const) if (typeof w?.units?.[u] === "number" && Number.isFinite(w.units[u])) units[u] = w.units[u];
      const want: Want | undefined = Object.keys(units).length ? { units, label: str(w?.label, 60) ?? "", why: str(w?.why, 120) ?? "" } : undefined;
      const product = await orderFor(type, brand, model, want, str(body?.seller, 120));
      return send(res, 200, { product: product ?? null });
    }

    if (url.pathname === "/api/health") {
      return send(res, 200, { ok: true, channel3: channel3Configured() ? "configured" : "missing CHANNEL3_API_KEY", shopify: shopifyKeyConfigured() ? "api key" : "keyless" });
    }

    if (!url.pathname.startsWith("/api/") && serveStatic(req, res, url.pathname)) return;

    send(res, 404, { error: "not found" });
  } catch (e) {
    if (e instanceof BadRequest) return send(res, 400, { error: e.message });
    console.error(e);
    send(res, 500, { error: "server error" });
  }
}).listen(PORT, HOST, () => {
  const site = hasBuiltSite() ? " + site from dist/" : "";
  console.log(`API${site} on http://localhost:${PORT}  (Channel3: ${channel3Configured() ? "on" : "off — set CHANNEL3_API_KEY"}; Shopify: ${shopifyKeyConfigured() ? "API key" : "keyless — set SHOPIFY_CLIENT_ID and SHOPIFY_CLIENT_SECRET"})`);
});
