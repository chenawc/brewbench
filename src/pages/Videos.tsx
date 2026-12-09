import { ArrowUpRight } from "lucide-react";
import { instagramEmbed, videos } from "@/config/videos";

/** Supplemental videos, reached from Resources in the side menu. */
export function Videos() {
  return (
    <div className="container-page space-y-10 py-12 sm:py-16">
      <header>
        <p className="eyebrow mb-3">Resources</p>
        <h1 className="text-4xl sm:text-5xl">Coffee videos</h1>
        <p className="mt-4 max-w-xl text-lg text-roast">Short clips on brewing and gear. More on the way.</p>
      </header>
      <ul className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
        {videos.map((v) => {
          const src = instagramEmbed(v.url);
          return (
            <li key={v.url} className="flex flex-col gap-3">
              {src && (
                <iframe
                  src={src}
                  title={v.title}
                  loading="lazy"
                  allow="autoplay; encrypted-media; picture-in-picture; clipboard-write"
                  allowFullScreen
                  className="h-[640px] w-full max-w-[420px] rounded-xl border border-foam bg-milk"
                />
              )}
              <div>
                <h2 className="font-medium">{v.title}</h2>
                {v.description && <p className="text-sm text-roast">{v.description}</p>}
                <a
                  href={v.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-1 inline-flex items-center gap-1 text-sm text-roast hover:text-espresso"
                >
                  Watch on Instagram <ArrowUpRight size={14} aria-hidden />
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
