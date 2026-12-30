import { useCallback, useState } from "react";
import { Outlet } from "react-router-dom";
import { Header } from "./Header";
import { Footer } from "./Footer";
import { SideMenu } from "./SideMenu";
import { AnalyticsEvents } from "./AnalyticsEvents";
import { CartDrawer } from "@/components/cart/CartDrawer";
import { CartSizeSync } from "@/components/cart/CartSizeSync";

export function Layout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = useCallback(() => setMenuOpen(false), []);

  return (
    <div className="flex min-h-dvh flex-col">
      <Header menuOpen={menuOpen} onMenuClick={() => setMenuOpen(true)} />
      <SideMenu open={menuOpen} onClose={closeMenu} />
      <CartDrawer />
      <CartSizeSync />
      <AnalyticsEvents />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}
