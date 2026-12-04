import { ShoppingBag } from "lucide-react";
import { useCart } from "@/hooks/useCart";

/** Top-right cart icon with a count badge; opens the cart drawer. */
export function CartButton() {
  const cart = useCart();
  const n = cart.items.length;
  return (
    <button
      type="button"
      onClick={() => cart.setOpen(true)}
      aria-label={`Cart, ${n} item${n === 1 ? "" : "s"}`}
      aria-expanded={cart.open}
      aria-controls="cart-drawer"
      className="relative -mr-2 ml-auto grid size-11 place-items-center rounded-full transition-colors hover:bg-oat"
    >
      <ShoppingBag size={22} aria-hidden />
      {n > 0 && (
        <span className="num absolute right-0.5 top-0.5 grid min-w-5 place-items-center rounded-full bg-crema px-1 text-[11px] leading-5 text-white ring-2 ring-cream">
          {n}
        </span>
      )}
    </button>
  );
}
