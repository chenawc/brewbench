import { useEffect, useRef } from "react";
import { useCart } from "@/hooks/useCart";
import { useEquipment } from "@/hooks/useEquipment";
import { cartWants, sizeIsCurrent } from "@/lib/cartCheck";
import type { CatalogProduct } from "@/types/catalog";

/**
 * Keeps sized cart items (tampers, baskets, puck screens, pitchers…) pointed at the variant that fits
 * the user's current gear. Runs when the cart or owned gear changes: an item whose stored listing
 * isn't the size needed (added before sizes were tracked, or the machine changed since) is swapped
 * for the right variant, from the same seller when it has it. Renders nothing.
 */
export function CartSizeSync() {
  const cart = useCart();
  const [owned] = useEquipment();
  // One attempt per item and size, so a size nobody sells doesn't retry forever.
  const tried = useRef(new Set<string>());

  useEffect(() => {
    const wants = cartWants(owned, cart.items);
    for (const item of cart.items) {
      const want = wants[item.id];
      if (!want || sizeIsCurrent(item.product, want)) continue;
      const key = `${item.id}|${want.label}`;
      if (tried.current.has(key)) continue;
      tried.current.add(key);
      fetch("/api/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: item.type, brand: item.brand, model: item.model, want, seller: item.product.seller }),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((j: { product: CatalogProduct | null } | null) => {
          if (j?.product) cart.update(item.id, { product: j.product });
        })
        .catch(() => {
          /* offline: the cart still shows which size to choose */
        });
    }
  }, [owned, cart]);

  return null;
}
