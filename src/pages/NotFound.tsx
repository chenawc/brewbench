import { Link } from "react-router-dom";

/** Any address the site doesn't have: say so and offer the main pages, instead of a blank page. */
export function NotFound() {
  return (
    <div className="container-page space-y-6 py-16 sm:py-24">
      <p className="eyebrow">Page not found</p>
      <h1 className="text-4xl sm:text-5xl">We couldn't find that page</h1>
      <p className="max-w-xl text-lg text-roast">The link may be old or mistyped. Try one of these instead:</p>
      <ul className="flex flex-wrap gap-3">
        {[
          ["/", "Home"],
          ["/my-equipment", "My equipment"],
          ["/explore", "Explore gear"],
          ["/kits", "Kits"],
        ].map(([to, label]) => (
          <li key={to}>
            <Link to={to} className="inline-flex h-10 items-center rounded-md border border-foam bg-milk px-4 font-medium hover:border-crema">
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
