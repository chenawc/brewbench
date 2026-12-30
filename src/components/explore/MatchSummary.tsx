import { useState } from "react";
import { ChevronDown, ShieldCheck, Sparkles } from "lucide-react";
import type { Dimension, SetSummary } from "@/lib/compat/types";
import { cn } from "@/lib/cn";
import { track } from "@/lib/analytics";

function DimensionList({ items }: { items: Dimension[] }) {
  return (
    <ul className="space-y-3">
      {items.map((d) => (
        <li key={d.id} className="text-sm">
          <span className="font-medium">{d.label}</span>
          {d.assumed && (
            <span className="ml-2 rounded-full bg-honey/25 px-2 py-0.5 text-[11px] font-semibold text-[#7a5a12] dark:text-honey">
              assumed
            </span>
          )}
          <p className="mt-0.5 text-roast">{d.explanation}</p>
        </li>
      ))}
    </ul>
  );
}

const sectionTitle = "mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-roast";

/**
 * "How we matched these", revealed in steps so it never overwhelms:
 * closed → "Must work" (critical checks, what was left out) → "Preferences & splurges".
 */
export function MatchSummary({ summary }: { summary: SetSummary }) {
  const critical = summary.dimensions.filter((d) => d.critical);
  const prefs = summary.dimensions.filter((d) => !d.critical);
  const anyAssumed = summary.dimensions.some((d) => d.assumed);
  const [showPrefs, setShowPrefs] = useState(false);

  return (
    <details
      className="group rounded-lg bg-milk shadow-card [&_summary::-webkit-details-marker]:hidden"
      onToggle={(e) => e.currentTarget.open && track("match_summary_open")}
    >
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4">
        <span className="text-sm">
          <span className="font-semibold">How we matched these</span>
          {summary.matchedAgainst.length > 0 && <span className="text-roast"> to your {summary.matchedAgainst.join(", ")}</span>}
        </span>
        <ChevronDown size={18} className="shrink-0 text-roast transition-transform duration-150 group-open:rotate-180" aria-hidden />
      </summary>

      <div className="space-y-5 border-t border-foam px-5 py-5">
        {/* Step 1: what must work */}
        {critical.length > 0 && (
          <section>
            <h3 className={sectionTitle}>
              <ShieldCheck size={14} className="text-sage" aria-hidden /> Must work · checked on every pick
            </h3>
            <DimensionList items={critical} />
          </section>
        )}

        {(summary.excluded.length > 0 || anyAssumed) && (
          <div className="space-y-2 text-sm text-roast">
            {summary.excluded.length > 0 && (
              <p>
                <span className="font-medium text-espresso">Left out: </span>
                {summary.excluded.map((e, i) => (
                  <span key={e.name}>
                    {i > 0 && "; "}
                    {e.name} <span className="opacity-80">({e.reason.replace(/\.$/, "").toLowerCase()})</span>
                  </span>
                ))}
                .
              </p>
            )}
            {anyAssumed && (
              <p>
                Items marked <em>assumed</em> use the safest guess because we don't know your model. Add its details in My
                equipment for an exact match.
              </p>
            )}
          </div>
        )}

        {/* Step 2: preferences & splurges, on request */}
        {prefs.length > 0 && (
          <section className={cn(critical.length > 0 && "border-t border-foam pt-4")}>
            <button
              type="button"
              onClick={() => {
                if (!showPrefs) track("preferences_open");
                setShowPrefs(!showPrefs);
              }}
              aria-expanded={showPrefs}
              aria-controls="match-prefs"
              className="flex w-full items-center justify-between gap-3 rounded-md text-left"
            >
              <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-roast">
                <Sparkles size={14} className="text-honey" aria-hidden /> Preferences &amp; splurges
                <span className="font-normal normal-case tracking-normal">· {prefs.length} more, used for ranking</span>
              </span>
              <span className="flex shrink-0 items-center gap-1 text-sm font-medium text-crema hover:text-crema-deep">
                {showPrefs ? "Hide" : "Show"}
                <ChevronDown size={16} className={cn("transition-transform duration-150", showPrefs && "rotate-180")} aria-hidden />
              </span>
            </button>
            {showPrefs && (
              <div id="match-prefs" className="mt-4">
                <DimensionList items={prefs} />
              </div>
            )}
          </section>
        )}
      </div>
    </details>
  );
}
