import { useEffect, useRef } from "react";
import { NavLink } from "react-router-dom";
import { ArrowUpRight, X } from "lucide-react";
import { site } from "@/config/site";
import { cn } from "@/lib/cn";

interface SideMenuProps {
  open: boolean;
  onClose: () => void;
}

/** Left slide-in navigation drawer with a dimmed backdrop. */
export function SideMenu({ open, onClose }: SideMenuProps) {
  const panelRef = useRef<HTMLDivElement>(null);

  // Close on Escape; move focus into the panel when it opens.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    panelRef.current?.querySelector<HTMLElement>("a, button")?.focus();
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  return (
    <div className={cn("fixed inset-0 z-40", !open && "pointer-events-none")} aria-hidden={!open}>
      <div
        className={cn(
          "absolute inset-0 bg-espresso/30 transition-opacity duration-[var(--dur-base)] dark:bg-black/50",
          open ? "opacity-100" : "opacity-0",
        )}
        onClick={onClose}
      />
      <div
        ref={panelRef}
        id="side-menu"
        role="dialog"
        aria-modal="true"
        aria-label="Main menu"
        className={cn(
          "absolute inset-y-3 left-3 flex w-[min(320px,calc(100vw-24px))] flex-col rounded-xl bg-milk p-4 shadow-lift",
          "transition-[transform,visibility] duration-[var(--dur-base)] ease-[var(--ease-settle)]",
          open ? "visible translate-x-0" : "invisible -translate-x-[calc(100%+24px)]",
        )}
      >
        <div className="mb-4 flex items-center justify-between pl-3">
          <span className="eyebrow">Menu</span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close menu"
            className="grid size-10 place-items-center rounded-full hover:bg-oat"
          >
            <X size={20} aria-hidden />
          </button>
        </div>
        <nav className="flex flex-col gap-1">
          {site.nav.map(({ label, to, icon: Icon, description }) => (
            <NavLink
              key={to}
              to={to}
              end
              onClick={onClose}
              className={({ isActive }) =>
                cn(
                  "flex items-center gap-3 rounded-md px-3 py-3 transition-colors duration-150",
                  isActive ? "bg-espresso text-cream" : "hover:bg-oat",
                )
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    className={cn(
                      "grid size-10 shrink-0 place-items-center rounded-[12px]",
                      isActive ? "bg-crema text-white" : "bg-oat text-espresso",
                    )}
                  >
                    <Icon size={18} aria-hidden />
                  </span>
                  <span className="flex flex-col">
                    <span className="font-medium">{label}</span>
                    {description && (
                      <span className={cn("text-xs", isActive ? "text-cream/70" : "text-roast")}>{description}</span>
                    )}
                  </span>
                </>
              )}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto pt-6">
          <section aria-labelledby="side-menu-resources" className="border-t border-foam px-3 pt-4">
            <h2 id="side-menu-resources" className="text-[11px] font-medium uppercase tracking-wide text-roast/80">
              Resources
            </h2>
            <ul className="mt-2 flex flex-col gap-1">
              {site.resources.map((r) => {
                const style = "group inline-flex items-center gap-1 text-sm text-roast transition-colors hover:text-espresso";
                return (
                  <li key={r.label}>
                    {r.to ? (
                      <NavLink to={r.to} onClick={onClose} className={({ isActive }) => cn(style, isActive && "text-espresso underline")}>
                        {r.label}
                      </NavLink>
                    ) : (
                      <a href={r.href} target="_blank" rel="noopener noreferrer" className={style}>
                        {r.label}
                        <ArrowUpRight size={14} aria-hidden className="opacity-60 group-hover:opacity-100" />
                        <span className="sr-only">(opens in a new tab)</span>
                      </a>
                    )}
                    {r.note && <span className="ml-1.5 text-[11px] text-roast/70">{r.note}</span>}
                  </li>
                );
              })}
            </ul>
          </section>
          <p className="px-3 pt-4 text-xs text-roast">{site.tagline}</p>
        </div>
      </div>
    </div>
  );
}
