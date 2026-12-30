import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useLocalStorage } from "./useLocalStorage";
import type { CartItem } from "@/types/cart";
import { pageName, track, trackItems } from "@/lib/analytics";

interface CartApi {
  items: CartItem[];
  add: (item: CartItem) => void;
  remove: (id: string) => void;
  /** Change an item already in the cart (e.g. buy it from a different retailer). */
  update: (id: string, patch: Partial<CartItem>) => void;
  has: (id: string) => boolean;
  clear: () => void;
  /** Cart drawer visibility, so any page can open it. */
  open: boolean;
  setOpen: (open: boolean) => void;
}

const CartContext = createContext<CartApi | null>(null);

/** One cart for the whole app (header icon, drawer, Explore picks), saved in the browser. */
export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useLocalStorage<CartItem[]>("brewbench.cart", []);
  const [open, setOpenState] = useState(false);
  // setOpen must stay the same function between renders (the drawer's focus effect depends on it),
  // so it reads the latest cart from a ref.
  const latest = useRef({ items, open });
  useEffect(() => {
    latest.current = { items, open };
  });
  const setOpen = useCallback((next: boolean) => {
    const now = latest.current;
    if (next && !now.open) trackItems("view_cart", now.items, { item_count: now.items.length, click_location: pageName() });
    setOpenState(next);
  }, []);

  const api = useMemo<CartApi>(() => {
    // Every cart change goes through here, so this is the one place cart events are sent.
    const where = () => ({ click_location: open ? "cart" : pageName() });
    return {
      items,
      add: (item) => {
        if (!items.some((i) => i.id === item.id)) trackItems("add_to_cart", [item], where());
        setItems((prev) => (prev.some((i) => i.id === item.id) ? prev : [...prev, item]));
      },
      remove: (id) => {
        const gone = items.filter((i) => i.id === id);
        if (gone.length) trackItems("remove_from_cart", gone, where());
        setItems((prev) => prev.filter((i) => i.id !== id));
      },
      update: (id, patch) => setItems((prev) => prev.map((i) => (i.id === id ? { ...i, ...patch, id } : i))),
      has: (id) => items.some((i) => i.id === id),
      clear: () => {
        track("cart_clear", { item_count: items.length });
        setItems([]);
      },
      open,
      setOpen,
    };
  }, [items, setItems, open, setOpen]);

  return <CartContext.Provider value={api}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used inside <CartProvider>");
  return ctx;
}
