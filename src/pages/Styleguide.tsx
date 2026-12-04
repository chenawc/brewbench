import { useState } from "react";
import { products } from "@/data/products";
import { Badge, Button, Card, Chip } from "@/components/ui";
import { BudgetDonut, CompareBars, FlavorRadar, PriceRange, SeriesKey, SpecMeter } from "@/components/viz";

const swatches = [
  ["cream", "Page"], ["milk", "Cards"], ["oat", "Fills"], ["foam", "Borders"],
  ["espresso", "Text"], ["roast", "Muted text"], ["crema", "Accent"], ["crema-deep", "Accent hover"],
  ["sage", "Good fit"], ["honey", "Highlight"], ["berry", "Heads up"],
] as const;

/** Living style guide: every token and component in one place. Keep in sync with DESIGN.md. */
export function Styleguide() {
  const [range, setRange] = useState<[number, number]>([200, 2000]);
  const compare = products.filter((p) => p.category === "espresso-machine").slice(0, 2);
  return (
    <div className="container-page space-y-16 py-16">
      <header>
        <p className="eyebrow mb-3">Design system</p>
        <h1 className="display">Style guide</h1>
      </header>

      <section className="space-y-4">
        <h2 className="text-2xl">Colour</h2>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-6">
          {swatches.map(([name, use]) => (
            <div key={name} className="overflow-hidden rounded-md border border-foam bg-milk">
              <div className="h-16" style={{ background: `var(--color-${name})` }} />
              <div className="p-3 text-sm">
                <div className="font-semibold">{name}</div>
                <div className="text-roast">{use}</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-2xl">Type</h2>
        <Card className="space-y-4">
          <p className="eyebrow">Eyebrow label</p>
          <p className="display">Display, Fraunces</p>
          <h1 className="text-4xl">Heading one</h1>
          <h2 className="text-3xl">Heading two</h2>
          <h3 className="text-xl font-semibold">Heading three, DM Sans</h3>
          <p>Body text. Short sentences, friendly tone, jargon explained the first time.</p>
          <p className="text-sm text-roast">Small, muted text for captions.</p>
        </Card>
      </section>

      <section className="space-y-4">
        <h2 className="text-2xl">Components</h2>
        <Card className="space-y-6">
          <div className="flex flex-wrap gap-3">
            <Button>Primary</Button>
            <Button variant="secondary">Secondary</Button>
            <Button variant="ghost">Ghost</Button>
          </div>
          <div className="flex flex-wrap gap-2">
            <Chip selected>Selected</Chip>
            <Chip>Chip</Chip>
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge tone="good-fit" />
            <Badge tone="popular" />
            <Badge tone="heads-up" />
          </div>
          <div className="max-w-sm">
            <SpecMeter
              label="Workflow speed"
              value={products[1].specs.workflowSpeed}
              caption="Brew and steam at the same time."
            />
          </div>
        </Card>
      </section>

      <section className="space-y-4">
        <h2 className="text-2xl">Data widgets</h2>
        <p className="text-sm text-roast">Shown with sample data (fictional brands) from src/data/products.ts.</p>
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="space-y-3">
            <h3 className="font-semibold">CompareBars</h3>
            <SeriesKey names={compare.map((p) => p.name)} />
            <CompareBars products={compare} />
          </Card>
          <Card className="space-y-3">
            <h3 className="font-semibold">FlavorRadar</h3>
            <SeriesKey names={compare.map((p) => p.name)} />
            <FlavorRadar series={compare.map((p) => ({ name: p.name, taste: p.taste }))} />
          </Card>
          <Card className="space-y-3">
            <h3 className="font-semibold">BudgetDonut</h3>
            <BudgetDonut
              slices={[
                { label: "Machine", value: 1290 },
                { label: "Grinder", value: 540 },
                { label: "Accessories", value: 160 },
              ]}
            />
          </Card>
          <Card className="space-y-3">
            <h3 className="font-semibold">PriceRange</h3>
            <PriceRange prices={products.map((p) => p.priceUsd)} min={0} max={3000} value={range} onChange={setRange} />
          </Card>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-2xl">Radius</h2>
        <div className="flex flex-wrap gap-4">
          {["sm", "md", "lg", "xl"].map((r) => (
            <div
              key={r}
              className="grid size-24 place-items-center bg-oat text-sm font-semibold"
              style={{ borderRadius: `var(--radius-${r})` }}
            >
              {r}
            </div>
          ))}
          <div className="grid h-24 w-40 place-items-center rounded-full bg-oat text-sm font-semibold">pill</div>
        </div>
      </section>
    </div>
  );
}
