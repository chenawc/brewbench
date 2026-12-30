import { Link } from "react-router-dom";
import { Coffee, Menu } from "lucide-react";
import { site } from "@/config/site";
import { CartButton } from "@/components/cart/CartButton";
import { track } from "@/lib/analytics";

export function Header({ menuOpen, onMenuClick }: { menuOpen: boolean; onMenuClick: () => void }) {
  return (
    <header className="sticky top-0 z-20 border-b border-foam bg-cream/85 backdrop-blur">
      <div className="container-page flex h-16 items-center gap-2">
        <button
          type="button"
          onClick={() => {
            track("menu_open");
            onMenuClick();
          }}
          aria-label="Open menu"
          aria-expanded={menuOpen}
          aria-controls="side-menu"
          className="-ml-2 grid size-11 place-items-center rounded-full transition-colors hover:bg-oat"
        >
          <Menu size={22} aria-hidden />
        </button>
        <Link to="/" className="flex items-center gap-2">
          <span className="grid size-9 place-items-center rounded-[12px] bg-espresso text-cream">
            <Coffee size={18} aria-hidden />
          </span>
          <span className="font-display text-xl">{site.name}</span>
        </Link>
        <CartButton />
      </div>
    </header>
  );
}
