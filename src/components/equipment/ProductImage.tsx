import { useState } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";

/**
 * Product photo on a white tile (catalog shots are usually on white), with an icon fallback
 * if there's no image or it fails to load.
 */
export function ProductImage({
  src,
  alt,
  fallbackIcon: Icon,
  className,
  iconSize = 28,
}: {
  src?: string;
  alt: string;
  fallbackIcon: LucideIcon;
  className?: string;
  iconSize?: number;
}) {
  const [failed, setFailed] = useState(false);
  const show = src && !failed;
  return (
    <div className={cn("grid place-items-center overflow-hidden", show ? "bg-white" : "bg-oat text-crema", className)}>
      {show ? (
        <img
          src={src}
          alt={alt}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="size-full object-contain p-[8%]"
        />
      ) : (
        <Icon size={iconSize} aria-hidden />
      )}
    </div>
  );
}
