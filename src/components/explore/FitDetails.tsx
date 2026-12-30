import { AlertTriangle, Check, Info, Ruler, Sparkles, X } from "lucide-react";
import type { Check as CheckT, Fit } from "@/lib/compat/types";
import { cn } from "@/lib/cn";
import { track } from "@/lib/analytics";

/**
 * Short, item-specific reasons it fits, keyed by check id: shown instead of a generic "Great fit",
 * which every recommendation would earn (they're filtered and ranked for fit before you see them).
 */
const FIT_PHRASE: Record<string, string> = {
  "tray-fit": "Fits your drip tray",
  grinder: "Works with your grinder",
  grind: "Works with your grinder",
  kettle: "Works with your kettle",
  "basket-precision": "Fine enough for your basket",
  range: "Espresso and filter",
  "filter-quality": "Even filter grinds",
  spout: "Gooseneck pour",
  capacity: "Holds a full brew",
  response: "Quick enough for shots",
  redundant: "No doubling up",
  "combo-brewer": "Upgrades your brewer's grinder",
};

/** The one reason this item suits the shopper's gear, or undefined when nothing specific applies. */
export function fitReason(fit: Fit): string | undefined {
  if (fit.want?.why) return fit.want.why.charAt(0).toUpperCase() + fit.want.why.slice(1);
  const hit = fit.checks.find((c) => c.critical && c.status === "pass" && FIT_PHRASE[c.id]);
  return hit && FIT_PHRASE[hit.id];
}

/**
 * The fit tag. A problem gets the "Works, with caveats" warning; otherwise, with `reason`, the
 * specific reason it fits ("Fits your 54 mm basket"); otherwise nothing.
 */
export function FitBadge({ fit, reason = false }: { fit: Fit; reason?: boolean }) {
  if (fit.verdict === "caution") {
    const why = fit.checks.find((c) => c.status === "warn" || c.status === "fail");
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-honey/25 px-2.5 py-1 text-xs font-semibold text-[#7a5a12] dark:text-honey" title={why?.text}>
        <AlertTriangle size={12} aria-hidden /> Works, with caveats
      </span>
    );
  }
  const text = reason ? fitReason(fit) : undefined;
  if (!text) return null;
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-sage/15 px-2.5 py-1 text-xs font-medium text-[#4d6649] dark:text-sage">
      <Check size={12} aria-hidden /> {text}
    </span>
  );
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
export function FitDetails({ fit, name }: { fit: Fit; name: string }) {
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
        <details className="group text-[13px]" onToggle={(e) => e.currentTarget.open && track("fit_details_open", { product: name })}>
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
