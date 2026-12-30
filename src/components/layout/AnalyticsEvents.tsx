import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { pageName, track } from "@/lib/analytics";

/** Which part of the screen a link is in: "menu", "cart", "header", "footer", or the page's own name. */
function areaOf(el: Element): string {
  if (el.closest("#side-menu")) return "menu";
  if (el.closest("#cart-drawer")) return "cart";
  if (el.closest("header.sticky")) return "header";
  if (!el.closest("main")) return "footer";
  return pageName() ?? "internal";
}

/**
 * Site-wide events: one per page opened ("explore_page_view") and one per link followed within the
 * site or from the side menu ("nav_click"). Store and video links send their own events. Renders nothing.
 */
export function AnalyticsEvents() {
  const { pathname } = useLocation();
  const last = useRef<string>(undefined);

  useEffect(() => {
    if (last.current === pathname) return;
    last.current = pathname;
    const page = pageName(pathname);
    if (page) track(`${page}_page_view`);
  }, [pathname]);

  useEffect(() => {
    // Capture phase: read the page and area before the click changes them.
    const onClick = (e: MouseEvent) => {
      const a = e.target instanceof Element ? e.target.closest("a") : null;
      if (!a || !pageName()) return;
      const internal = a.origin === window.location.origin;
      const area = areaOf(a);
      if (!internal && area !== "menu") return;
      track("nav_click", { click_location: area, destination: internal ? a.pathname : a.hostname });
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  return null;
}
