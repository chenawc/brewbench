import { PickSets } from "@/components/explore/PickSets";

/** Explore gear: real-product picks for the equipment types the user doesn't own yet. */
export function Explore() {
  return (
    <div className="container-page space-y-10 py-12 sm:py-16">
      <header>
        <p className="eyebrow mb-3">Picks for your setup</p>
        <h1 className="text-4xl sm:text-5xl">Explore gear</h1>
        <p className="mt-4 max-w-xl text-lg text-roast">
          A short list for each piece you're missing, chosen to suit how you brew and what you've spent so far.
        </p>
      </header>
      <PickSets />
    </div>
  );
}
