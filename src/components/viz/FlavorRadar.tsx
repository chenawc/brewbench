import { PolarAngleAxis, PolarGrid, Radar, RadarChart, ResponsiveContainer, Tooltip } from "recharts";
import type { TasteProfile } from "@/types/product";
import { axisTick, tooltipStyle, vizColors } from "@/lib/viz";

interface Series {
  name: string;
  taste: TasteProfile;
}

const axes: Array<{ key: keyof TasteProfile; label: string }> = [
  { key: "body", label: "Body" },
  { key: "sweetness", label: "Sweetness" },
  { key: "clarity", label: "Clarity" },
  { key: "acidity", label: "Acidity" },
  { key: "crema", label: "Crema" },
];

/** Taste profile a setup favours. Up to 3 series overlaid. */
export function FlavorRadar({ series, height = 280 }: { series: Series[]; height?: number }) {
  const data = axes.map(({ key, label }) => ({
    axis: label,
    ...Object.fromEntries(series.map((s) => [s.name, s.taste[key]])),
  }));
  const summary = series.map((s) => `${s.name}: ${axes.map((a) => `${a.label} ${s.taste[a.key]}`).join(", ")}`).join("; ");

  return (
    <div role="img" aria-label={`Flavor profile. ${summary}`} style={{ height }}>
      <ResponsiveContainer>
        <RadarChart data={data} outerRadius="72%">
          <PolarGrid stroke="var(--viz-grid)" />
          <PolarAngleAxis dataKey="axis" tick={axisTick} />
          <Tooltip contentStyle={tooltipStyle} />
          {series.map((s, i) => (
            <Radar
              key={s.name}
              name={s.name}
              dataKey={s.name}
              stroke={vizColors[i]}
              strokeWidth={2}
              fill={vizColors[i]}
              fillOpacity={0.2}
              animationDuration={400}
            />
          ))}
        </RadarChart>
      </ResponsiveContainer>
    </div>
  );
}
