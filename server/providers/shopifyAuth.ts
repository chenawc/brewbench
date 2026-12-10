/**
 * Shopify catalog API key (Dev Dashboard → Catalogs → Get an API key): the client ID and secret are
 * swapped for a bearer token that lasts 60 minutes. Docs: https://shopify.dev/docs/agents/get-started/authentication
 * Optional: without SHOPIFY_CLIENT_ID / SHOPIFY_CLIENT_SECRET, or if the swap fails, catalog calls go
 * keyless (lower limits) rather than failing.
 */
const TOKEN_URL = "https://api.shopify.com/auth/access_token";
const RENEW_EARLY_MS = 5 * 60 * 1000; // renew 5 minutes before it expires
const RETRY_AFTER_FAILURE_MS = 5 * 60 * 1000;

export const shopifyKeyConfigured = () => Boolean(process.env.SHOPIFY_CLIENT_ID && process.env.SHOPIFY_CLIENT_SECRET);

let token: { value: string; expiresAt: number } | undefined;
let pending: Promise<string | undefined> | undefined;
let failedAt = 0;

/** A current bearer token, or undefined to go keyless. Never throws. */
export async function shopifyToken(): Promise<string | undefined> {
  if (!shopifyKeyConfigured()) return undefined;
  if (token && Date.now() < token.expiresAt - RENEW_EARLY_MS) return token.value;
  if (Date.now() - failedAt < RETRY_AFTER_FAILURE_MS) return undefined;
  pending ??= fetchToken().finally(() => (pending = undefined));
  return pending;
}

/** Forget the token (Shopify said it's invalid or expired); the next call gets a new one. */
export function dropShopifyToken() {
  token = undefined;
}

async function fetchToken(): Promise<string | undefined> {
  try {
    const res = await fetch(TOKEN_URL, {
      method: "POST",
      signal: AbortSignal.timeout(10_000),
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ client_id: process.env.SHOPIFY_CLIENT_ID, client_secret: process.env.SHOPIFY_CLIENT_SECRET, grant_type: "client_credentials" }),
    });
    if (!res.ok) throw new Error(`token ${res.status}`);
    const json = (await res.json()) as { access_token?: string; expires_in?: number };
    if (!json.access_token) throw new Error("no access_token in response");
    token = { value: json.access_token, expiresAt: expiry(json.access_token, json.expires_in) };
    return token.value;
  } catch (e) {
    failedAt = Date.now();
    console.warn(`[shopify] couldn't get an API token, using keyless access for now: ${(e as Error).message}`);
    return undefined;
  }
}

/** When the token expires: its own exp claim, else expires_in, else the documented 60 minutes. */
function expiry(jwt: string, expiresIn?: number): number {
  try {
    const exp = JSON.parse(Buffer.from(jwt.split(".")[1] ?? "", "base64url").toString()).exp;
    if (typeof exp === "number") return exp * 1000;
  } catch {
    /* not a JWT */
  }
  return Date.now() + (expiresIn ?? 3600) * 1000;
}
