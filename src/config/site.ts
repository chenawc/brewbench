import { Boxes, Compass, Home, LayoutGrid, type LucideIcon } from "lucide-react";

export interface NavItem {
  label: string;
  to: string;
  icon: LucideIcon;
  description?: string;
}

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
} as const;
