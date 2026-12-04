import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

export interface ChipProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  selected?: boolean;
}

/** Filter chip. Selected = espresso fill. */
export function Chip({ selected, className, ...props }: ChipProps) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={cn(
        "h-10 rounded-full px-4 text-sm font-medium transition-colors duration-150",
        selected ? "bg-espresso text-cream" : "bg-oat text-espresso hover:bg-foam",
        className,
      )}
      {...props}
    />
  );
}
