import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

/**
 * Tiny JSON-file cache so catalog lookups survive server restarts. Not for secrets.
 * keepMs: how long an expired entry is still kept for getStale (default: not at all).
 */
export function createDiskCache<T>(file: string, ttlMs: number, keepMs = ttlMs) {
  let data: Record<string, { at: number; value: T }> = {};
  try {
    data = JSON.parse(readFileSync(file, "utf8"));
  } catch {
    /* first run */
  }
  let timer: ReturnType<typeof setTimeout> | undefined;
  const persist = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      const now = Date.now();
      for (const [k, v] of Object.entries(data)) if (now - v.at > keepMs) delete data[k];
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, JSON.stringify(data));
    }, 500);
  };
  return {
    get(key: string): T | undefined {
      const hit = data[key];
      return hit && Date.now() - hit.at < ttlMs ? hit.value : undefined;
    },
    /** The last known value even if it has expired, for when asking again fails. */
    getStale(key: string): T | undefined {
      const hit = data[key];
      return hit && Date.now() - hit.at < keepMs ? hit.value : undefined;
    },
    set(key: string, value: T) {
      data[key] = { at: Date.now(), value };
      persist();
    },
  };
}
