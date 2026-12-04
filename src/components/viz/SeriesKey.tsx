import { vizColors } from "@/lib/viz";

/** Inline key for 2–3 series: coloured dot + name. */
export function SeriesKey({ names }: { names: string[] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
      {names.map((n, i) => (
        <li key={n} className="flex items-center gap-2">
          <span className="size-2.5 rounded-full" style={{ background: vizColors[i] }} />
          {n}
        </li>
      ))}
    </ul>
  );
}
