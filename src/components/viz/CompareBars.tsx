import { Bar, BarChart, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Product } from "@/types/product";
import { axisTick, tooltipStyle, vizColors } from "@/lib/viz";

const specLabels: Record<keyof Product["specs"], string> = {
  easeOfUse: "Ease of use",
  workflowSpeed: "Speed",
  quietness: "Quietness",
  footprint: "Compactness",
};

/** Side-by-side bars for 2–3 products across shared specs. */
export function CompareBars({ products, height = 260 }: { products: Product[]; height?: number }) {
  const data = (Object.keys(specLabels) as Array<keyof Product["specs"]>).map((k) => ({
    spec: specLabels[k],
    ...Object.fromEntries(products.map((p) => [p.name, p.specs[k]])),
  }));

  return (
    <div style={{ height }} role="img" aria-label={`Comparison of ${products.map((p) => p.name).join(" and ")}`}>
      <ResponsiveContainer>
        <BarChart data={data} barGap={4} barCategoryGap="28%">
          <XAxis dataKey="spec" tick={axisTick} axisLine={false} tickLine={false} />
          <YAxis domain={[0, 5.6]} hide />
          <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "var(--color-oat)", radius: 12 }} />
          {products.map((p, i) => (
            <Bar key={p.id} dataKey={p.name} fill={vizColors[i]} radius={[6, 6, 6, 6]} animationDuration={400}>
              <LabelList dataKey={p.name} position="top" style={{ fill: "var(--color-roast)", fontSize: 11 }} />
            </Bar>
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
