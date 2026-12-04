import { AlertTriangle, Check, Info, Ruler, Sparkles, X } from "lucide-react";
import type { Check as CheckT, Fit } from "@/lib/compat/types";
import { cn } from "@/lib/cn";

const verdictStyle: Record<Fit["verdict"], { label: string; cls: string }> = {
  great: { label: "Great fit", cls: "bg-sage/15 text-[#4d6649] dark:text-sage" },
  good: { label: "Good fit", cls: "bg-oat text-espresso" },
  caution: { label: "Works, with caveats", cls: "bg-honey/25 text-[#7a5a12] dark:text-honey" },
};

export function FitBadge({ fit }: { fit: Fit }) {
  const v = verdictStyle[fit.verdict];
  return <span className={cn("inline-flex rounded-full px-2.5 py-1 text-xs font-semibold", v.cls)}>{v.label}</span>;
}

function CheckRow({ c }: { c: CheckT }) {
  const Icon = c.status === "pass" ? Check : c.status === "warn" ? AlertTriangle : c.status === "fail" ? X : Info;
  return (
    <li className="flex gap-2 text-[13px] leading-snug">
      <Icon
        size={14}
        strokeWidth={2.5}
        className={cn(
          "mt-0.5 shrink-0",
          c.status === "pass" ? "text-sage" : c.status === "warn" ? "text-[#b4862a]" : c.status === "fail" ? "text-berry" : "text-roast/70",
        )}
        aria-label={c.status}
      />
      <span>
        <span className="font-medium">{c.label}:</span> <span className="text-roast">{c.text}</span>
      </span>
    </li>
  );
}

/** Key compatibility checks for a pick, with the full list one tap away. */
export function FitDetails({ fit }: { fit: Fit }) {
  // Lead with what must work, then any caveats; up to three rows.
  const key = [
    ...fit.checks.filter((c) => c.critical),
    ...fit.checks.filter((c) => !c.critical && c.status === "warn"),
  ].slice(0, 3);
  const rest = fit.checks.filter((c) => !key.includes(c));

  return (
    <div className="space-y-2.5">
      {fit.variant && (
        <p className="flex items-center gap-2 rounded-sm bg-crema/10 px-2.5 py-1.5 text-[13px] font-medium text-crema-deep dark:text-crema">
          <Ruler size={14} aria-hidden /> {fit.variant}
        </p>
      )}
      {key.length > 0 && <ul className="space-y-1.5">{key.map((c) => <CheckRow key={c.id} c={c} />)}</ul>}
      {fit.splurges.length > 0 && (
        <p className="flex items-start gap-2 text-[13px] text-roast">
          <Sparkles size={14} className="mt-0.5 shrink-0 text-honey" aria-hidden />
          <span>
            <span className="font-medium text-espresso">Splurge-worthy:</span> {fit.splurges.join(" · ")}
          </span>
        </p>
      )}
      {rest.length > 0 && (
        <details className="group text-[13px]">
          <summary className="cursor-pointer list-none font-medium text-roast hover:text-espresso [&::-webkit-details-marker]:hidden">
            <span className="group-open:hidden">All {fit.checks.length} checks</span>
            <span className="hidden group-open:inline">Fewer checks</span>
          </summary>
          <ul className="mt-2 space-y-1.5">{rest.map((c) => <CheckRow key={c.id} c={c} />)}</ul>
        </details>
      )}
    </div>
  );
}
