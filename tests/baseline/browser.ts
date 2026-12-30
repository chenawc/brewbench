/**
 * Real-browser checks: the installed Google Chrome, headless, with a throwaway profile, driven over
 * the Chrome DevTools Protocol (Node 24's built-in WebSocket; no extra packages). Your own Chrome
 * profile, tabs and sign-ins are never touched.
 *
 * Covers: every page renders without script errors or failed requests; adding equipment through the
 * form; Explore gear loads picks for saved gear and "Add to cart" updates the cart; Kits loads kits and
 * "Add whole kit" fills the cart; the cart drawer opens; no sideways scrolling at phone width.
 */
import { spawn, type ChildProcess } from "node:child_process";
import { mkdtempSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { flag, checked } from "./lib.ts";

const CHROME = [
  process.env.CHROME_PATH,
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
].find((p) => p && existsSync(p));

const SUITE = "browser";

class Cdp {
  private ws!: WebSocket;
  private id = 0;
  private waiting = new Map<number, { resolve: (v: any) => void; reject: (e: Error) => void }>();
  private listeners: ((method: string, params: any, sessionId?: string) => void)[] = [];
  session?: string;

  async connect(url: string) {
    this.ws = new WebSocket(url);
    await new Promise<void>((res, rej) => {
      this.ws.onopen = () => res();
      this.ws.onerror = () => rej(new Error("couldn't connect to Chrome"));
    });
    this.ws.onmessage = (e) => {
      const msg = JSON.parse(String(e.data));
      if (msg.id !== undefined) {
        const w = this.waiting.get(msg.id);
        this.waiting.delete(msg.id);
        if (msg.error) w?.reject(new Error(msg.error.message));
        else w?.resolve(msg.result);
      } else for (const l of this.listeners) l(msg.method, msg.params, msg.sessionId);
    };
  }
  send(method: string, params: object = {}, session = this.session): Promise<any> {
    const id = ++this.id;
    this.ws.send(JSON.stringify({ id, method, params, ...(session ? { sessionId: session } : {}) }));
    return new Promise((resolve, reject) => {
      this.waiting.set(id, { resolve, reject });
      setTimeout(() => this.waiting.has(id) && (this.waiting.delete(id), reject(new Error(`${method} timed out`))), 60_000);
    });
  }
  on(fn: (method: string, params: any, sessionId?: string) => void) {
    this.listeners.push(fn);
  }
  close() {
    this.ws?.close();
  }
}

async function launch(): Promise<{ chrome: ChildProcess; ws: string; dir: string }> {
  const dir = mkdtempSync(join(tmpdir(), "brewbench-baseline-"));
  const chrome = spawn(CHROME!, ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${dir}`, "--no-first-run", "--no-default-browser-check", "--window-size=1280,900", "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
  const ws = await new Promise<string>((res, rej) => {
    let err = "";
    const t = setTimeout(() => rej(new Error(`Chrome didn't start: ${err.slice(-500)}`)), 20_000);
    chrome.stderr!.on("data", (d) => {
      err += d;
      const m = err.match(/DevTools listening on (ws:\/\/\S+)/);
      if (m) {
        clearTimeout(t);
        res(m[1]);
      }
    });
  });
  return { chrome, ws, dir };
}

export async function browserSuite(base: string, seed: { gear: object[] }) {
  if (!CHROME) {
    flag("notable", SUITE, "browser.unavailable", "-", "Google Chrome not found, so browser checks were skipped (set CHROME_PATH).");
    return;
  }
  const { chrome, ws, dir } = await launch();
  const cdp = new Cdp();
  const origin = new URL(base).origin;
  let page = "";
  const problems: { kind: string; text: string; page: string }[] = [];
  try {
    await cdp.connect(ws);
    const { targetId } = await cdp.send("Target.createTarget", { url: "about:blank" });
    cdp.session = (await cdp.send("Target.attachToTarget", { targetId, flatten: true })).sessionId;
    cdp.on((method, p) => {
      if (method === "Runtime.exceptionThrown") problems.push({ kind: "script error", text: p.exceptionDetails?.exception?.description ?? p.exceptionDetails?.text, page });
      if (method === "Runtime.consoleAPICalled" && p.type === "error") problems.push({ kind: "console error", text: p.args?.map((a: any) => a.value ?? a.description).join(" "), page });
      if (method === "Network.responseReceived" && p.response.url.startsWith(origin) && p.response.status >= 400) problems.push({ kind: `HTTP ${p.response.status}`, text: p.response.url, page });
      if (method === "Network.loadingFailed" && !p.canceled && !p.blockedReason && p.type !== "Ping") problems.push({ kind: "request failed", text: `${p.errorText} (${p.type})`, page });
    });
    await cdp.send("Page.enable");
    await cdp.send("Runtime.enable");
    await cdp.send("Network.enable");
    // Test clicks must not count as real visits in Google Analytics.
    await cdp.send("Network.setBlockedURLs", { urls: ["*://*.googletagmanager.com/*", "*://*.google-analytics.com/*"] });

    const evaluate = async <T>(expr: string): Promise<T> => {
      const r = await cdp.send("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
      return r.result.value as T;
    };
    const waitFor = async (expr: string, ms: number): Promise<boolean> => {
      const end = Date.now() + ms;
      while (Date.now() < end) {
        if (await evaluate<boolean>(`!!(${expr})`).catch(() => false)) return true;
        await new Promise((r) => setTimeout(r, 400));
      }
      return false;
    };
    const go = async (path: string) => {
      page = path;
      const loaded = new Promise<void>((res) => cdp.on((m) => m === "Page.loadEventFired" && res()));
      await cdp.send("Page.navigate", { url: base + path });
      await Promise.race([loaded, new Promise((r) => setTimeout(r, 30_000))]);
      await waitFor(`document.querySelector("main")`, 10_000);
    };
    // Clicks the first button whose text or label matches, as a person would.
    const click = (pattern: string) =>
      evaluate<boolean>(`(() => { const re = new RegExp(${JSON.stringify(pattern)}, "i");
        const el = [...document.querySelectorAll("button, a, [role=tab], [role=radio]")].find((b) => re.test(b.getAttribute("aria-label") || "") || re.test(b.textContent || ""));
        if (!el) return false; el.scrollIntoView({ block: "center" }); el.click(); return true; })()`);
    const type = (placeholder: string, value: string) =>
      evaluate<boolean>(`(() => { const el = document.querySelector('input[placeholder=${JSON.stringify(placeholder)}]'); if (!el) return false;
        const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set; set.call(el, ${JSON.stringify(value)});
        el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true })); return true; })()`);
    const cartCount = () => evaluate<number>(`(() => { const b = document.querySelector('[aria-label^="Cart, "]'); return b ? Number(b.getAttribute("aria-label").match(/\\d+/)[0]) : -1; })()`);
    const step = (where: string, ok: boolean, message: string, severity: "blocking" | "notable" = "blocking") => {
      checked(SUITE);
      if (!ok) flag(severity, SUITE, "flow", where, message);
      return ok;
    };

    /* ---- 1. Every page renders ---- */
    for (const path of ["/", "/my-equipment", "/explore", "/kits", "/videos", "/no-such-page"]) {
      await go(path);
      const text = await evaluate<string>(`document.body.innerText`);
      step(path, text.trim().length > 80, `Page is blank or nearly blank (${text.trim().length} characters).`);
      step(path, !/something went wrong|cannot read propert|undefined is not/i.test(text), `Page shows an error: "${text.match(/.{0,80}(something went wrong|cannot read propert|undefined is not).{0,80}/i)?.[0]}"`);
      const h1 = await evaluate<number>(`document.querySelectorAll("h1").length`);
      if (path !== "/no-such-page") step(path, h1 === 1, `Expected one main heading (h1), found ${h1}.`, "notable");
    }

    /* ---- 2. Add equipment through the form ---- */
    await go("/my-equipment");
    await evaluate(`localStorage.clear()`);
    await go("/my-equipment");
    if (step("/my-equipment", await click("^Add equipment$"), `No "Add equipment" button.`)) {
      await waitFor(`document.querySelector('input[placeholder="e.g. Breville"]')`, 5000);
      await click("^Espresso machine$");
      const typed = (await type("e.g. Breville", "Breville")) && (await type("e.g. Barista Express", "Bambino Plus"));
      if (step("/my-equipment", typed, "Couldn't fill in brand and model.")) {
        await new Promise((r) => setTimeout(r, 800));
        await click("^(Add to my equipment|Add this product)$");
        const saved = await waitFor(`(JSON.parse(localStorage.getItem("brewbench.equipment") || "[]")).some((i) => /bambino/i.test(i.model))`, 8000);
        step("/my-equipment", saved, "Saving the form didn't store the machine.");
        step("/my-equipment", await waitFor(`/Bambino Plus/.test(document.querySelector("main").innerText)`, 5000), "The saved machine isn't shown on My equipment.");
      }
    }

    /* ---- 3. Explore gear with saved gear: picks load, Add to cart works ---- */
    await evaluate(`localStorage.setItem("brewbench.equipment", ${JSON.stringify(JSON.stringify(seed.gear))}); localStorage.removeItem("brewbench.cart")`);
    await go("/explore");
    const loaded = await waitFor(`[...document.querySelectorAll("button")].some((b) => /^Add to cart$/.test(b.textContent.trim()))`, 120_000);
    if (step("/explore", loaded, "No picks with an \"Add to cart\" button appeared within 2 minutes.")) {
      const prices = await evaluate<number>(`(document.querySelector("main").innerText.match(/\\$\\d/g) || []).length`);
      step("/explore", prices >= 2, "Picks show no prices.");
      const before = await cartCount();
      await click("^Add to cart$");
      step("/explore", await waitFor(`Number(document.querySelector('[aria-label^="Cart, "]')?.getAttribute("aria-label").match(/\\d+/)[0]) === ${before + 1}`, 5000), "\"Add to cart\" didn't change the cart count.");
      // Every tab loads.
      const tabs = await evaluate<string[]>(`[...document.querySelectorAll('[role=tab]')].map((t) => t.textContent.trim())`);
      for (const t of tabs) {
        await click(`^${t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`);
        const ok = await waitFor(`!document.querySelector('[role=status][aria-label="Finding picks"]') && /\\$\\d/.test(document.querySelector('[role=tabpanel]')?.innerText || "")`, 120_000);
        step(`/explore · ${t}`, ok, `Tab "${t}" showed no priced picks within 2 minutes.`, "notable");
      }
    }

    /* ---- 4. Cart drawer opens and lists the item ---- */
    if (await click("^Cart, ")) {
      const listed = await waitFor(`(() => { const d = document.querySelector("#cart-drawer"); return d && d.parentElement.getAttribute("aria-hidden") !== "true" && /\\$\\d/.test(d.innerText); })()`, 5000);
      step("cart", listed, "The cart drawer didn't open or shows no prices.");
      await evaluate(`document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))`);
    }

    /* ---- 5. Kits load and "Add whole kit" fills the cart ---- */
    await evaluate(`localStorage.removeItem("brewbench.cart")`);
    await go("/kits");
    const kits = await waitFor(`/Add whole kit/.test(document.querySelector("main").innerText)`, 120_000);
    if (step("/kits", kits, "No kit with \"Add whole kit\" appeared within 2 minutes.")) {
      const before = await cartCount();
      await click("Add whole kit");
      step("/kits", await waitFor(`Number(document.querySelector('[aria-label^="Cart, "]')?.getAttribute("aria-label").match(/\\d+/)[0]) > ${before}`, 5000), "\"Add whole kit\" didn't add anything to the cart.");
    }

    /* ---- 6. Phone width: no sideways scrolling ---- */
    await cdp.send("Emulation.setDeviceMetricsOverride", { width: 375, height: 812, deviceScaleFactor: 2, mobile: true });
    for (const path of ["/", "/my-equipment", "/explore", "/kits"]) {
      await go(path);
      await new Promise((r) => setTimeout(r, 1500));
      const over = await evaluate<number>(`document.documentElement.scrollWidth - window.innerWidth`);
      step(`${path} (phone)`, over <= 1, `Page scrolls sideways at phone width (${over} px too wide).`, "notable");
    }
    await cdp.send("Emulation.clearDeviceMetricsOverride");
  } catch (e) {
    flag("blocking", SUITE, "browser.crash", page || "-", `Browser checks stopped: ${(e as Error).message}`);
  } finally {
    cdp.close();
    chrome.kill();
    await new Promise((r) => setTimeout(r, 500));
    rmSync(dir, { recursive: true, force: true });
  }

  // Script errors and failed requests, grouped per page.
  const seen = new Set<string>();
  for (const p of problems) {
    const key = `${p.page}|${p.kind}|${p.text}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const severity = p.kind === "script error" ? "blocking" : "notable";
    flag(severity, SUITE, `page.${p.kind.replace(/\s+/g, "-").toLowerCase()}`, p.page, String(p.text).slice(0, 300));
  }
}
