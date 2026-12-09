import { Boxes, Compass, Home, LayoutGrid, type LucideIcon } from "lucide-react";

export interface NavItem {
  label: string;
  to: string;
  icon: LucideIcon;
  description?: string;
}

/** A Resources link: `href` for another site (opens in a new tab), `to` for a page on this site. */
export type ResourceLink = {
  label: string;
  /** Shown after the label in small type, e.g. who runs the site. */
  note?: string;
} & ({ href: string; to?: never } | { to: string; href?: never });

export const site = {
  name: "Brewbench",
  tagline: "Find the coffee setup that fits your kitchen, budget and taste.",
  /** Side menu, in order. */
  nav: [
    { label: "Home", to: "/", icon: Home },
    { label: "My equipment", to: "/my-equipment", icon: LayoutGrid, description: "What's on your counter" },
    { label: "Explore gear", to: "/explore", icon: Compass, description: "Machines, grinders, comparisons" },
    { label: "Recommended kits", to: "/kits", icon: Boxes, description: "Complete setups at every budget" },
    // The style guide stays reachable at /styleguide but isn't listed in the menu.
  ] satisfies NavItem[],
  /** Supplemental links at the foot of the side menu, kept quiet on purpose: outside the main flow. */
  resources: [
    { label: "Discover local roasters", href: "https://www.bunnybeanz.com", note: "Partner site" },
    { label: "Coffee videos", to: "/videos" },
  ] satisfies ResourceLink[],
} as const;
