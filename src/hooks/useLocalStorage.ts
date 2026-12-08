import { useCallback, useSyncExternalStore } from "react";

/**
 * useState that persists to localStorage, shared by every component that uses the same key and kept
 * in step across browser tabs. One store per key: when My equipment, the cart drawer, Explore gear or
 * Recommended kits change the cart or equipment, all of them see the change at once, and so does any
 * other open tab (via the browser's "storage" event). Falls back to memory if storage is unavailable.
 */

type Setter<T> = (next: T | ((prev: T) => T)) => void;

interface Store<T> {
  value: T;
  /** The stored JSON the value came from, to ignore no-op storage events. */
  raw: string | null;
  listeners: Set<() => void>;
}

const stores = new Map<string, Store<unknown>>();

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function parse<T>(raw: string | null, initial: T): T {
  if (!raw) return initial;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return initial;
  }
}

function storeFor<T>(key: string, initial: T): Store<T> {
  let s = stores.get(key) as Store<T> | undefined;
  if (!s) {
    const raw = read(key);
    s = { value: parse(raw, initial), raw, listeners: new Set() };
    stores.set(key, s as Store<unknown>);
  }
  return s;
}

function emit(s: Store<unknown>) {
  s.listeners.forEach((l) => l());
}

// Another tab changed the cart or equipment: take its value.
if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => {
    if (e.storageArea !== localStorage || !e.key) return;
    const s = stores.get(e.key);
    if (!s || e.newValue === s.raw) return;
    s.raw = e.newValue;
    s.value = parse(e.newValue, Array.isArray(s.value) ? [] : s.value);
    emit(s);
  });
}

export function useLocalStorage<T>(key: string, initial: T) {
  const s = storeFor(key, initial);
  const subscribe = useCallback(
    (listener: () => void) => {
      s.listeners.add(listener);
      return () => s.listeners.delete(listener);
    },
    [s],
  );
  const value = useSyncExternalStore(subscribe, () => s.value);

  const setValue = useCallback<Setter<T>>(
    (next) => {
      const value = typeof next === "function" ? (next as (prev: T) => T)(s.value) : next;
      if (Object.is(value, s.value)) return;
      s.value = value;
      try {
        s.raw = JSON.stringify(value);
        localStorage.setItem(key, s.raw);
      } catch {
        /* storage blocked: keep in memory */
      }
      emit(s as Store<unknown>);
    },
    [key, s],
  );

  return [value, setValue] as const;
}
