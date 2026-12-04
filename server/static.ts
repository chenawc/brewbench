import { createReadStream, existsSync, statSync } from "node:fs";
import { extname, join, resolve, sep } from "node:path";
import type { IncomingMessage, ServerResponse } from "node:http";

/**
 * Serves the built site (dist/) in production, so one Node service hosts both pages and /api.
 * Unknown paths get index.html so client-side routes (/explore, /kits) survive a refresh.
 * In development Vite serves the pages and dist/ may be missing or stale; nothing here runs then
 * unless dist/ exists and a request reaches this server directly.
 */
const DIST = resolve(import.meta.dirname, "..", "dist");
const INDEX = join(DIST, "index.html");

const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
  ".map": "application/json",
};

export const hasBuiltSite = () => existsSync(INDEX);

/** Returns true if it handled the request. */
export function serveStatic(req: IncomingMessage, res: ServerResponse, pathname: string): boolean {
  if (req.method !== "GET" && req.method !== "HEAD") return false;
  if (!hasBuiltSite()) return false;

  let file: string | undefined;
  try {
    const candidate = resolve(DIST, "." + decodeURIComponent(pathname));
    // Stay inside dist/ (no ../ escapes).
    if ((candidate === DIST || candidate.startsWith(DIST + sep)) && existsSync(candidate) && statSync(candidate).isFile()) {
      file = candidate;
    }
  } catch {
    /* malformed URI: fall through to index.html */
  }

  // A missing file with an extension (e.g. /assets/old-hash.js) is a real 404, not a page route.
  if (!file && extname(pathname)) return false;
  const target = file ?? INDEX;
  const isHtml = target.endsWith(".html");

  res.writeHead(200, {
    "Content-Type": TYPES[extname(target).toLowerCase()] ?? "application/octet-stream",
    "Content-Length": statSync(target).size,
    // Vite fingerprints everything in /assets, so it can be cached forever; pages must revalidate.
    "Cache-Control": isHtml ? "no-cache" : pathname.startsWith("/assets/") ? "public, max-age=31536000, immutable" : "public, max-age=3600",
    "X-Content-Type-Options": "nosniff",
  });
  if (req.method === "HEAD") res.end();
  else createReadStream(target).pipe(res);
  return true;
}
