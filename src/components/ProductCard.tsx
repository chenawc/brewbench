import { Coffee } from "lucide-react";
import type { Product } from "@/types/product";
import { Badge, Card } from "@/components/ui";
import { SpecMeter } from "@/components/viz";
import { formatPrice } from "@/lib/format";

export function ProductCard({ product }: { product: Product }) {
  return (
    <Card interactive className="flex flex-col gap-5 p-4">
      <div className="relative grid aspect-[4/3] place-items-center rounded-md bg-oat text-roast/50">
        <Coffee size={48} strokeWidth={1.25} aria-hidden />
        {product.tags?.[0] && (
          <div className="absolute left-3 top-3">
            <Badge tone={product.tags[0]} />
          </div>
        )}
      </div>
      <div className="space-y-1 px-2">
        <p className="eyebrow">{product.brand}</p>
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="text-lg font-semibold">{product.name}</h3>
          <span className="num">{formatPrice(product.priceUsd)}</span>
        </div>
        <p className="text-sm text-roast">{product.summary}</p>
      </div>
      <div className="space-y-3 px-2 pb-2">
        <SpecMeter label="Ease of use" value={product.specs.easeOfUse} />
        <SpecMeter label="Quietness" value={product.specs.quietness} />
      </div>
    </Card>
  );
}
