import { useEffect } from "react";
import { ArrowUpRight } from "lucide-react";
import { videoEmbed, videosByDate } from "@/config/videos";
import { track } from "@/lib/analytics";

const published = (d: string) =>
  new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });

/** Supplemental videos, reached from Resources in the side menu. */
export function Videos() {
  // The players are other sites' iframes, so we can't see "play". Clicking into one takes focus from
  // our page, which we can see: count that once per player.
  useEffect(() => {
    const seen = new Set<string>();
    const onBlur = () => {
      const el = document.activeElement;
      if (!(el instanceof HTMLIFrameElement) || seen.has(el.title)) return;
      seen.add(el.title);
      track("video_click", { video: el.title, method: "player" });
    };
    window.addEventListener("blur", onBlur);
    return () => window.removeEventListener("blur", onBlur);
  }, []);

  return (
    <div className="container-page space-y-10 py-12 sm:py-16">
      <header>
        <p className="eyebrow mb-3">Resources</p>
        <h1 className="text-4xl sm:text-5xl">Coffee videos</h1>
        <p className="mt-4 max-w-xl text-lg text-roast">Short clips on brewing and gear. More on the way.</p>
      </header>
      <ul className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
        {videosByDate().map((v) => {
          const embed = videoEmbed(v.url);
          return (
            <li key={v.url} className="flex flex-col gap-3">
              {embed && (
                <iframe
                  src={embed.src}
                  title={v.title}
                  loading="lazy"
                  allow="autoplay; encrypted-media; picture-in-picture; clipboard-write"
                  allowFullScreen
                  referrerPolicy="strict-origin-when-cross-origin"
                  className={
                    embed.source === "youtube"
                      ? "aspect-video w-full rounded-xl border border-foam bg-milk"
                      : "h-[640px] w-full max-w-[420px] rounded-xl border border-foam bg-milk"
                  }
                />
              )}
              <div>
                <h2 className="font-medium">{v.title}</h2>
                <p className="text-sm text-roast">
                  <time dateTime={v.date}>{published(v.date)}</time>
                  {v.description && <> · {v.description}</>}
                </p>
                <a
                  href={v.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => track("video_click", { video: v.title, method: "link" })}
                  className="mt-1 inline-flex items-center gap-1 text-sm text-roast hover:text-espresso"
                >
                  Watch on {embed?.source === "youtube" ? "YouTube" : "Instagram"} <ArrowUpRight size={14} aria-hidden />
                  <span className="sr-only">(opens in a new tab)</span>
                </a>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
