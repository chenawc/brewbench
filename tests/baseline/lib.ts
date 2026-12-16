/**
 * Shared pieces of the baseline tests: findings, timing and HTTP helpers.
 * Run with Node 24 (TypeScript type stripping): relative imports with .ts extensions only.
 */
import { spawn, type ChildProcess } from "node:child_process";

/** blocking = must fix before launch; notable = worth a look; info = context, not a problem. */
export type Severity = "blocking" | "notable" | "info";

export interface Finding {
  severity: Severity;
  /** Suite that found it: build, audit, api, scenarios, kits, browser. */
  suite: string;
  /** Short rule id, e.g. "pick.incompatible", so repeat findings group together. */
  rule: string;
  /** Where: a scenario, page or endpoint. */
  where: string;
  message: string;
}

export const findings: Finding[] = [];
/** Checks that ran, per suite, so the report can say how much was covered. */
export const counts: Record<string, number> = {};

export function flag(severity: Severity, suite: string, rule: string, where: string, message: string) {
  findings.push({ severity, suite, rule, where, message });
}
export function checked(suite: string, n = 1) {
  counts[suite] = (counts[suite] ?? 0) + n;
}

/** Run a command, streaming nothing; resolve with its exit code and the tail of its output. */
export function run(cmd: string, args: string[], opts: { cwd: string; env?: NodeJS.ProcessEnv; timeoutMs?: number }): Promise<{ code: number; out: string }> {
  return new Promise((resolve) => {
    const child = spawn(cmd, args, { cwd: opts.cwd, env: { ...process.env, ...opts.env }, stdio: ["ignore", "pipe", "pipe"] });
    let out = "";
    const keep = (d: Buffer) => {
      out = (out + d.toString()).slice(-20_000);
    };
    child.stdout.on("data", keep);
    child.stderr.on("data", keep);
    const timer = setTimeout(() => child.kill("SIGTERM"), opts.timeoutMs ?? 10 * 60_000);
    child.on("close", (code) => {
      clearTimeout(timer);
      resolve({ code: code ?? 1, out });
    });
  });
}

/** Start the production server (built site + API) on a port; resolves once it answers /api/health. */
export async function startServer(cwd: string, port: number): Promise<ChildProcess> {
  const child = spawn(process.execPath, ["--env-file-if-exists=.env", "server/index.ts"], {
    cwd,
    env: { ...process.env, PORT: String(port), HOST: "127.0.0.1" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let log = "";
  child.stdout?.on("data", (d) => (log += d));
  child.stderr?.on("data", (d) => (log += d));
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error(`server exited: ${log.slice(-2000)}`);
    try {
      const r = await fetch(`http://127.0.0.1:${port}/api/health`);
      if (r.ok) return child;
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  child.kill();
  throw new Error(`server didn't start within 30 s: ${log.slice(-2000)}`);
}

export interface Timed<T> {
  status: number;
  ms: number;
  body?: T;
  error?: string;
}

/** JSON request with a timeout; never throws. */
export async function api<T>(base: string, path: string, body?: unknown, timeoutMs = 120_000): Promise<Timed<T>> {
  const t = Date.now();
  try {
    const r = await fetch(base + path, {
      method: body === undefined ? "GET" : "POST",
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
    const text = await r.text();
    let parsed: T | undefined;
    try {
      parsed = JSON.parse(text) as T;
    } catch {
      return { status: r.status, ms: Date.now() - t, error: `not JSON: ${text.slice(0, 120)}` };
    }
    return { status: r.status, ms: Date.now() - t, body: parsed };
  } catch (e) {
    return { status: 0, ms: Date.now() - t, error: (e as Error).message };
  }
}

/** Run tasks with at most `n` at a time (the catalog providers rate-limit). */
export async function pool<T, R>(items: T[], n: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(n, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await fn(items[i]);
      }
    }),
  );
  return out;
}

export const money = (n: number) => `$${n.toFixed(2)}`;
