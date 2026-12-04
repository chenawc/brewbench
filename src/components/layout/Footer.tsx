import { site } from "@/config/site";

export function Footer() {
  return (
    <footer className="mt-24 bg-espresso text-cream dark:bg-milk">
      <div className="container-page flex flex-col gap-2 py-12 sm:flex-row sm:justify-between">
        <span className="font-display text-xl">{site.name}</span>
        <span className="text-sm opacity-70">{site.tagline}</span>
      </div>
    </footer>
  );
}
