import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { formatPrice } from "@/lib/format";
import { tooltipStyle, vizColors } from "@/lib/viz";

interface Slice {
  label: string;
  value: number;
}

/** How a total budget splits across machine / grinder / accessories. */
export function BudgetDonut({ slices, size = 220 }: { slices: Slice[]; size?: number }) {
  const total = slices.reduce((s, x) => s + x.value, 0);
  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row sm:gap-8">
      <div className="relative" style={{ width: size, height: size }}>
        <ResponsiveContainer>
          <PieChart>
            <Pie
              data={slices}
              dataKey="value"
              nameKey="label"
              innerRadius="68%"
              outerRadius="100%"
              paddingAngle={3}
              cornerRadius={8}
              stroke="none"
              animationDuration={400}
            >
              {slices.map((s, i) => (
                <Cell key={s.label} fill={vizColors[i % vizColors.length]} />
              ))}
            </Pie>
            <Tooltip contentStyle={tooltipStyle} formatter={(v: number) => formatPrice(v)} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="eyebrow">Total</span>
          <span className="num font-display text-2xl">{formatPrice(total)}</span>
        </div>
      </div>
      <ul className="space-y-2 text-sm">
        {slices.map((s, i) => (
          <li key={s.label} className="flex items-center gap-3">
            <span className="size-3 rounded-full" style={{ background: vizColors[i % vizColors.length] }} />
            <span className="w-28">{s.label}</span>
            <span className="num text-roast">{formatPrice(s.value)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
