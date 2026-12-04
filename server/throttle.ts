/**
 * Run async jobs with limited concurrency and a minimum gap between starts,
 * retrying on HTTP 429 with backoff. Keeps us inside keyless rate limits.
 */
export class RateLimitError extends Error {
  retryAfterMs: number;
  constructor(retryAfterMs: number) {
    super("rate limited");
    this.retryAfterMs = retryAfterMs;
  }
}

export function createThrottle({ concurrency = 2, minGapMs = 300, retries = 3 } = {}) {
  let active = 0;
  let lastStart = 0;
  const queue: Array<() => void> = [];

  const next = () => {
    if (active >= concurrency || !queue.length) return;
    const wait = Math.max(0, lastStart + minGapMs - Date.now());
    if (wait) return void setTimeout(next, wait);
    active++;
    lastStart = Date.now();
    queue.shift()!();
  };

  return async function run<T>(job: () => Promise<T>): Promise<T> {
    for (let attempt = 0; ; attempt++) {
      await new Promise<void>((resolve) => {
        queue.push(resolve);
        next();
      });
      try {
        return await job();
      } catch (e) {
        if (!(e instanceof RateLimitError) || attempt >= retries) throw e;
        await new Promise((r) => setTimeout(r, e.retryAfterMs || 1000 * 2 ** attempt));
      } finally {
        active--;
        next();
      }
    }
  };
}
