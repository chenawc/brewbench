import { Link } from "react-router-dom";
import { ArrowRight, Boxes, Check, Compass, Info, LayoutGrid, Star, Store, ShieldCheck, Quote } from "lucide-react";
import { Card, buttonStyles } from "@/components/ui";
import { BudgetDonut } from "@/components/viz";
import { CounterIllustration } from "@/components/landing/CounterIllustration";
import { cn } from "@/lib/cn";

/* Example content for the mock-ups. Wording mirrors what the app really shows. */
const exampleChecks = [
  { ok: true, text: "Grinds fine and evenly enough for your 58 mm baskets." },
  { ok: true, text: "About 35 cm tall: fits under standard kitchen cabinets." },
  { ok: false, text: "Hopper-fed: convenient if you mostly drink one coffee." },
];

// Measured across the curated picks in December 2026 (new, from US stores): 273 stores in all,
// 4.6 per pick on average. Re-measure before raising these.
const STORE_COUNT = "270+";

// Illustrative prices (the card says so); the stores are real ones Brewbench compares.
const exampleRetailers = [
  { seller: "Whole Latte Love", price: "$649" },
  { seller: "Seattle Coffee Gear", price: "$629", best: true },
  { seller: "Best Buy", price: "$559", tag: "Open box" },
];

// Stores that turn up most often in our listings (Dec 2026).
const stores = [
  "Whole Latte Love", "Seattle Coffee Gear", "Sur La Table", "Williams Sonoma", "Clive Coffee", "Target",
  "Best Buy", "Crate & Barrel", "iDrinkCoffee.com", "Chris' Coffee", "Cook's Warehouse", "Breville",
];

const steps = [
  {
    icon: LayoutGrid,
    title: "Add what you own",
    body: "Your machine, grinder, scale or kettle. We recognise the model and its specs, from basket size to burr type.",
    to: "/my-equipment",
    cta: "My equipment",
  },
  {
    icon: Compass,
    title: "See what fits",
    body: "Picks for each gap in your setup, at your budget, each one checked against the gear you already have.",
    to: "/explore",
    cta: "Explore gear",
  },
  {
    icon: Boxes,
    title: "Or start from a kit",
    body: "Complete setups at three budgets that update as you add gear, so you only buy what's missing.",
    to: "/kits",
    cta: "Recommended kits",
  },
];

const brands = [
  "La Marzocco", "Lelit", "Rocket", "Profitec", "Rancilio", "Gaggia", "Breville", "De'Longhi",
  "Mahlkönig", "Eureka", "Niche", "Baratza", "1Zpresso", "Comandante", "Fellow", "Hario",
  "Acaia", "Timemore", "Moccamaster", "Chemex", "AeroPress", "Kalita",
];

export function Landing() {
  return (
    <>
      <Hero />
      <Features />
      <HowItWorks />
      <BrandBand />
      <ClosingCta />
    </>
  );
}

/* ---------------- Hero ---------------- */

function Hero() {
  return (
    <section className="container-page grid items-center gap-10 pt-12 pb-16 sm:pt-20 lg:grid-cols-[1fr_1.25fr] lg:gap-14 sm:pb-36">
      <div>
        <p className="eyebrow mb-4">Coffee gear, matched to your counter</p>
        <h1 className="display max-w-xl">Buy the gear that fits what you already own.</h1>
        <p className="mt-6 max-w-lg text-lg text-roast">
          Tell us your machine and grinder. Brewbench checks every pick against them, shows honest takes and real buyer
          ratings, and compares prices across {STORE_COUNT} stores, so you can buy wherever it's cheapest.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link to="/my-equipment" className={buttonStyles({ size: "lg" })}>
            Add my equipment <ArrowRight size={18} aria-hidden />
          </Link>
          <Link to="/explore" className={buttonStyles({ size: "lg", variant: "secondary" })}>
            Explore gear
          </Link>
        </div>
        <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-roast">
          {["100+ hand-picked models", "Compatibility checked", `Prices from ${STORE_COUNT} stores`].map((t) => (
            <li key={t} className="flex items-center gap-1.5">
              <Check size={15} className="text-sage" strokeWidth={2.5} aria-hidden />
              {t}
            </li>
          ))}
        </ul>
      </div>

      <div className="relative">
        <div className="overflow-hidden rounded-xl shadow-card">
          <CounterIllustration className="block h-auto w-full" />
        </div>
        {/* Floating example cards: overlap the image from sm up, stack below it on phones. */}
        <div className="mt-4 grid gap-3 sm:mt-0">
          <Card className="p-4 sm:absolute sm:-left-6 sm:-bottom-28 sm:w-[290px] lg:-left-12">
            <ExampleFit />
          </Card>
          <Card className="hidden p-3.5 sm:absolute sm:-right-3 sm:-top-6 sm:block sm:w-[210px]">
            <p className="eyebrow">You own</p>
            <p className="mt-1 font-semibold">Gaggia Classic Pro</p>
            <div className="mt-2 flex flex-wrap gap-1.5 text-xs">
              {["58 mm basket", "Single boiler", "Steam wand"].map((c) => (
                <span key={c} className="rounded-full bg-oat px-2 py-0.5 text-roast">{c}</span>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </section>
  );
}

function ExampleFit() {
  return (
    <div aria-label="Example: how a grinder pick is checked against your machine">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="eyebrow">Grinder pick · example</p>
          <p className="mt-1 font-semibold leading-snug">Eureka Mignon Specialita</p>
        </div>
        <span className="shrink-0 rounded-full bg-sage/15 px-2.5 py-1 text-xs font-semibold text-[#4d6649] dark:text-sage">
          Good fit
        </span>
      </div>
      <ul className="mt-3 space-y-1.5 text-sm">
        {exampleChecks.map((c) => (
          <li key={c.text} className="flex gap-2">
            {c.ok ? (
              <Check size={15} className="mt-0.5 shrink-0 text-sage" strokeWidth={2.75} aria-label="Pass" />
            ) : (
              <Info size={15} className="mt-0.5 shrink-0 text-roast" aria-label="Note" />
            )}
            <span className="text-roast">{c.text}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ---------------- Features ---------------- */

function Features() {
  return (
    <section className="container-page mt-16 sm:mt-24">
      <p className="eyebrow mb-3">Why Brewbench</p>
      <h2 className="max-w-2xl text-3xl sm:text-4xl">Everything you'd ask a good barista before you buy.</h2>
      <div className="mt-10 grid gap-6 md:grid-cols-2">
        <Feature
          icon={ShieldCheck}
          title="Checked against your gear"
          body="Basket size, grind fineness, drip-tray room, built-in grinders: we flag what won't work before you find out the hard way."
        >
          <div className="rounded-md bg-milk p-4 shadow-card">
            <p className="text-xs text-roast">For your Gaggia Classic Pro</p>
            <ul className="mt-2 space-y-2 text-sm">
              <FitRow tone="pass" label="Espresso fineness" text="Grinds fine enough for 58 mm baskets" />
              <FitRow tone="pass" label="Accessories" text="Tamper and funnel made in 58 mm" />
              <FitRow tone="fail" label="Drip tray" text="This scale is too wide to fit under the cup" />
            </ul>
          </div>
        </Feature>

        <Feature
          icon={Star}
          title="Honest takes and real ratings"
          body="Every pick comes with a one-line verdict, trade-offs included, and buyer ratings combined across stores."
        >
          <div className="rounded-md bg-milk p-4 shadow-card">
            <div className="flex items-baseline justify-between gap-3">
              <p className="font-semibold">Lelit Mara X</p>
              <Stars value={4.7} />
            </div>
            <p className="mt-2 flex gap-2 text-sm text-roast">
              <Quote size={14} className="mt-1 shrink-0 text-crema" aria-hidden />
              <span>
                <span className="font-medium text-espresso">Our take:</span> Compact, smart and fast to heat; a heat
                exchanger, so you can't fine-tune brew temperature.
              </span>
            </p>
          </div>
        </Feature>

        <Feature
          icon={Store}
          title="Compare stores in one place"
          body="Each pick is sold by 4 to 5 stores on average. See every store's price with shipping, new or open box, and buy wherever you like. Listings that are really parts or accessories are filtered out."
        >
          <div className="rounded-md bg-milk p-2 shadow-card">
            <p className="eyebrow px-2.5 pb-1 pt-1">Example prices</p>
            <ul className="space-y-1">
              {exampleRetailers.map((r) => (
                <li key={r.seller} className={cn("flex items-center gap-2 rounded-sm px-2.5 py-2 text-sm", r.best && "bg-oat/70")}>
                  <span className={cn("grid size-4 place-items-center rounded-full border-2", r.best ? "border-crema bg-crema" : "border-foam")} aria-hidden />
                  <span className="min-w-0 flex-1">{r.seller}</span>
                  {r.tag && <span className="rounded-full bg-honey/25 px-2 py-0.5 text-[11px] font-medium text-[#7a5a12] dark:text-honey">{r.tag}</span>}
                  {r.best && <span className="rounded-full bg-sage/15 px-2 py-0.5 text-[11px] font-medium text-[#4d6649] dark:text-sage">Best price</span>}
                  <span className="num">{r.price}</span>
                </li>
              ))}
            </ul>
          </div>
        </Feature>

        <Feature
          icon={Boxes}
          title="Complete kits at every budget"
          body="Starter, sweet spot or no compromises. Kits skip what you already own and show where the money goes."
        >
          <div className="rounded-md bg-milk p-4 shadow-card">
            <BudgetDonut
              size={128}
              slices={[
                { label: "Grinder", value: 629 },
                { label: "Machine", value: 449 },
                { label: "Scale + tools", value: 140 },
              ]}
            />
          </div>
        </Feature>
      </div>
    </section>
  );
}

function Feature({ icon: Icon, title, body, children }: { icon: typeof Star; title: string; body: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-5 rounded-lg bg-oat p-6 sm:p-8">
      <div>
        <span className="grid size-11 place-items-center rounded-[14px] bg-milk text-crema">
          <Icon size={20} aria-hidden />
        </span>
        <h3 className="mt-4 text-xl font-semibold">{title}</h3>
        <p className="mt-2 text-roast">{body}</p>
      </div>
      <div className="mt-auto" aria-hidden>
        {children}
      </div>
    </div>
  );
}

function FitRow({ tone, label, text }: { tone: "pass" | "fail"; label: string; text: string }) {
  return (
    <li className="flex items-start gap-2.5">
      <span
        className={cn(
          "mt-0.5 grid size-5 shrink-0 place-items-center rounded-full text-white",
          tone === "pass" ? "bg-sage" : "bg-berry",
        )}
      >
        {tone === "pass" ? <Check size={12} strokeWidth={3} /> : <span className="text-xs font-bold leading-none">×</span>}
      </span>
      <span>
        <span className="font-medium">{label}</span>
        <span className="text-roast"> · {text}</span>
      </span>
    </li>
  );
}

function Stars({ value }: { value: number }) {
  return (
    <span className="flex shrink-0 items-center gap-1 text-sm">
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} size={13} className={i <= Math.round(value) ? "fill-honey text-honey" : "text-foam"} aria-hidden />
      ))}
      <span className="num ml-1">{value}</span>
    </span>
  );
}

/* ---------------- How it works ---------------- */

function HowItWorks() {
  return (
    <section className="container-page mt-20 sm:mt-28">
      <p className="eyebrow mb-3">How it works</p>
      <h2 className="mb-8 text-3xl sm:text-4xl">Start with your counter, not a catalog.</h2>
      <ol className="grid gap-6 md:grid-cols-3">
        {steps.map(({ icon: Icon, title, body, to, cta }, i) => (
          <li key={title}>
            <Card className="flex h-full flex-col gap-3">
              <div className="flex items-center gap-3">
                <span className="grid size-11 place-items-center rounded-[14px] bg-oat text-crema">
                  <Icon size={20} aria-hidden />
                </span>
                <span className="num text-sm text-roast">0{i + 1}</span>
              </div>
              <h3 className="text-lg font-semibold">{title}</h3>
              <p className="flex-1 text-sm text-roast">{body}</p>
              <Link to={to} className="inline-flex items-center gap-1 text-sm font-medium text-crema hover:text-crema-deep">
                {cta} <ArrowRight size={14} aria-hidden />
              </Link>
            </Card>
          </li>
        ))}
      </ol>
    </section>
  );
}

/* ---------------- Brand band ---------------- */

function BrandBand() {
  return (
    <section className="container-page mt-20 sm:mt-28">
      <div className="rounded-xl bg-oat px-6 py-12 sm:px-12 sm:py-16">
        <div className="grid gap-10 lg:grid-cols-[1fr_1.4fr] lg:items-center">
          <div>
            <p className="eyebrow">From pour-over to prosumer</p>
            <h2 className="mt-3 text-3xl sm:text-4xl">The gear coffee people actually recommend.</h2>
            <p className="mt-4 text-roast">
              Over a hundred machines, grinders, brewers, scales and kettles, chosen for reputation and checked against
              real listings, from a $25 dripper to a café-grade espresso machine.
            </p>
          </div>
          <ul className="flex flex-wrap gap-x-5 gap-y-3" aria-label="Some of the brands we cover">
            {brands.map((b) => (
              <li key={b} className="font-display text-xl text-espresso/85 sm:text-2xl">
                {b}
              </li>
            ))}
          </ul>
        </div>
        <div className="mt-10 border-t border-espresso/10 pt-8">
          <p className="eyebrow">Prices from {STORE_COUNT} stores, including</p>
          <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2" aria-label="Some of the stores we compare">
            {stores.map((st) => (
              <li key={st} className="text-base font-medium text-espresso/80 sm:text-lg">
                {st}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

/* ---------------- Closing CTA ---------------- */

function ClosingCta() {
  return (
    <section className="container-page mt-20 mb-8 text-center sm:mt-28">
      <h2 className="mx-auto max-w-2xl text-3xl sm:text-4xl">What's on your counter?</h2>
      <p className="mx-auto mt-4 max-w-lg text-roast">
        Add your gear in a minute. No account needed; it stays in your browser.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link to="/my-equipment" className={buttonStyles({ size: "lg" })}>
          Add my equipment <ArrowRight size={18} aria-hidden />
        </Link>
        <Link to="/kits" className={buttonStyles({ size: "lg", variant: "secondary" })}>
          See recommended kits
        </Link>
      </div>
    </section>
  );
}
