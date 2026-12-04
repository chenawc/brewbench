import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { useLocalStorage } from "./useLocalStorage";
import type { CartItem } from "@/types/cart";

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
  const [open, setOpen] = useState(false);

  const api = useMemo<CartApi>(
    () => ({
      items,
      add: (item) => setItems((prev) => (prev.some((i) => i.id === item.id) ? prev : [...prev, item])),
      remove: (id) => setItems((prev) => prev.filter((i) => i.id !== id)),
      update: (id, patch) => setItems((prev) => prev.map((i) => (i.id === id ? { ...i, ...patch, id } : i))),
      has: (id) => items.some((i) => i.id === id),
      clear: () => setItems([]),
      open,
      setOpen,
    }),
    [items, setItems, open],
  );

  return <CartContext.Provider value={api}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used inside <CartProvider>");
  return ctx;
}
