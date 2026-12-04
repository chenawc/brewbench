import { Check, Flame, Info } from "lucide-react";
import { cn } from "@/lib/cn";

type Tone = "good-fit" | "popular" | "heads-up";

const tones: Record<Tone, { cls: string; label: string; Icon: typeof Check }> = {
  "good-fit": { cls: "bg-sage/15 text-[#4d6649] dark:text-sage", label: "Good fit", Icon: Check },
  popular: { cls: "bg-honey/25 text-[#7a5a12] dark:text-honey", label: "Popular", Icon: Flame },
  "heads-up": { cls: "bg-berry/12 text-berry", label: "Heads up", Icon: Info },
};

export function Badge({ tone, children }: { tone: Tone; children?: React.ReactNode }) {
  const { cls, label, Icon } = tones[tone];
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold", cls)}>
      <Icon size={12} strokeWidth={2.5} aria-hidden />
      {children ?? label}
    </span>
  );
}
