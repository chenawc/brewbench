import { wantFromLabel } from "../variants.ts";
import { MOUNT_LABEL } from "./mounts.ts";
import type {
  AccessorySpec,
  AnySpec,
  BrewerSpec,
  Check,
  CheckStatus,
  Dimension,
  Fit,
  GrinderSpec,
  KettleSpec,
  MachineSpec,
  Want,
  ScaleSpec,
  SetSummary,
  Setup,
} from "./types.ts";
import { inTheBox, inTheBoxSentence, tamperNoun } from "./included.ts";
import { FILTER_SIZE_LABEL, SIZES_OF, filterWant } from "./filters.ts";

/**
 * Compatibility rules between what the user owns and a candidate pick.
 *
 * Critical checks decide whether it works at all (a fail removes the pick).
 * Non-critical checks are preferences and "splurge" extras that only nudge the ranking.
 * Every rule writes a plain-language sentence, so the UI can show exactly why.
 */

type Focus = "espresso" | "filter" | "both";

const chk = (id: string, label: string, critical: boolean, status: CheckStatus, text: string): Check => ({
  id,
  label,
  critical,
  status,
  text,
});

const COMPACT_TRAY_MAX_MM = 110;
/** The shortest espresso cups are about 55–60 mm tall. */
const CUP_MM = 55;
/** Room under the spout left after the scale: a cup needs this much; less fits only a short cup. */
const ROOM_OK_MM = 65;
/** A hand grinder holds about this much coffee per load. */
const HAND_GRINDER_G = 35;

/**
 * Room under the spout for a cup once the scale is on the drip tray. undefined = we don't know, or
 * there's plenty. Shared by the scale picks and the machine picks.
 */
function cupRoom(m: MachineSpec, sc: ScaleSpec, mName: string, scName: string): Check | undefined {
  if (m.cupRoomMm === undefined || sc.heightMm === undefined) return undefined;
  const left = m.cupRoomMm - sc.heightMm;
  const where = `with ${scName} (about ${sc.heightMm} mm thick) on ${mName}'s drip tray`;
  return left < CUP_MM
    ? chk("cup-room", "Room for a cup", true, "fail", `Too tall: ${where}, about ${left} mm is left for a cup, less than an espresso cup needs.`)
    : left < ROOM_OK_MM
      ? chk("cup-room", "Room for a cup", true, "warn", `Tight: ${where}, about ${left} mm is left for a cup, so only a short espresso cup fits.`)
      : chk("cup-room", "Room for a cup", true, "pass", `Leaves about ${left} mm under the spout for your cup.`);
}
const CABINET_SAFE_CM = 40; // ~45 cm under-cabinet clearance, minus room to lift a lid or hopper

const basketWords = (m: MachineSpec) =>
  m.basketType === "both"
    ? `${m.basketSize} mm pressurized and single-wall baskets`
    : `${m.basketSize} mm ${m.basketType} basket`;

/* ---------------- Grinders ---------------- */

function grinderChecks(g: GrinderSpec, s: Setup, focus: Focus, splurges: string[]): Check[] {
  const out: Check[] = [];
  const mName = s.machine?.name;
  const filterGear = focus !== "espresso" || !!s.brewer || !!s.kettle;

  // Bean-to-cup machines grind internally; an external grinder can only serve filter brewing.
  if (s.machine?.spec.format === "super-automatic") {
    if (!filterGear) {
      out.push(chk("combo", "Your machine", true, "fail", `Your ${mName} grinds its own beans and can't use an external grinder.`));
      return out;
    }
    out.push(chk("combo", "Your machine", false, "info", `Your ${mName} grinds its own beans for espresso, so this is for filter coffee.`));
  }
  // Espresso checks only apply to portafilter machines.
  const m = s.machine?.spec.format === "portafilter" ? s.machine.spec : undefined;

  // Grind-and-brew owners: a standalone grinder is an upgrade over the built-in one.
  const gb = s.brewer?.spec.builtInGrinder ? s.brewer : undefined;
  if (gb) {
    out.push(
      gb.spec.grinderType === "blade"
        ? chk("combo-brewer", "Your brewer", false, "pass", `A big step up from your ${gb.name}'s blade grinder: even grounds, better cups.`)
        : chk("combo-brewer", "Your brewer", false, "info", `Your ${gb.name} already grinds for drip; this adds better grind quality and range.`),
    );
  }

  if (m) {
    // 1. Can it grind fine enough for the basket? (critical)
    if (m.basketType === "non-pressurized") {
      out.push(
        g.espresso === "precise"
          ? chk("basket-precision", "Espresso fineness", true, "pass", `Grinds fine and evenly enough for your ${basketWords(m)}.`)
          : g.espresso === "entry"
            ? chk("basket-precision", "Espresso fineness", true, "warn", `Reaches espresso, but only just: expect fiddly dialling-in with a ${m.basketSize} mm non-pressurized basket.`)
            : chk("basket-precision", "Espresso fineness", true, "fail", `Can't grind fine enough for a non-pressurized basket.`),
      );
    } else if (m.basketType === "both") {
      out.push(
        g.espresso === "precise" || g.espresso === "entry"
          ? chk("basket-precision", "Espresso fineness", true, "pass", `Fine enough for the single-wall baskets that came with your ${mName}, not just the pressurized ones.`)
          : g.espresso === "pressurized"
            ? chk("basket-precision", "Espresso fineness", true, "warn", `Only works with the pressurized basket; you'd miss the better shots the single-wall basket gives.`)
            : chk("basket-precision", "Espresso fineness", true, "fail", `Made for filter coffee; it can't grind for espresso.`),
      );
    } else {
      out.push(
        g.espresso !== "none"
          ? chk("basket-precision", "Espresso fineness", true, "pass", `Your pressurized basket is forgiving, so this is plenty.`)
          : chk("basket-precision", "Espresso fineness", true, "fail", `Made for filter coffee; it can't grind for espresso.`),
      );
    }

    // 2. Adjustment precision: critical for non-pressurized, a splurge otherwise.
    const needsFine = m.basketType !== "pressurized" && g.espresso !== "pressurized" && g.espresso !== "none";
    const fineAdj = g.adjustment !== "stepped";
    const adjText =
      g.adjustment === "stepless"
        ? "Stepless adjustment: any setting you like, ideal for dialling in."
        : g.adjustment === "stepped-fine"
          ? "Micro-steps in the espresso range: small enough changes to dial in."
          : "Fixed steps: simple, but can be too coarse to fine-tune espresso.";
    out.push(chk("adjustment", "Adjustment", needsFine && m.basketType === "non-pressurized", fineAdj ? "pass" : needsFine ? "warn" : "info", adjText));
    if (g.adjustment === "stepless" && m.basketType !== "non-pressurized") splurges.push("Stepless adjustment");

    // 3. Built-in grinder: separate grinder is an upgrade.
    if (m.builtInGrinder) {
      out.push(chk("built-in", "Built-in grinder", false, "info", `Your ${mName} has a built-in grinder; this is an upgrade for more consistent shots, not a must.`));
    }

    // 4. Balance: does the grinder hold the machine back?
    if ((m.class === "prosumer" || m.class === "commercial") && g.espresso !== "precise") {
      out.push(chk("balance", "Matched to machine", false, "warn", `Your ${mName} can pull better shots than this grinder can feed it.`));
    } else if (m.class !== "entry" && g.espresso === "precise") {
      out.push(chk("balance", "Matched to machine", false, "pass", `Precise enough to get the best from a ${m.class === "commercial" ? "café-grade" : "prosumer"} machine.`));
    }
  }

  // 5. Grind range: espresso and filter from one grinder?
  const brewsFilter = filterGear;
  // Espresso to grind for: their portafilter machine, or one they'll buy (no machine yet, not filter-only).
  const brewsEspresso = !!m || (focus !== "filter" && !s.machine);
  if (brewsFilter && brewsEspresso) {
    out.push(
      g.filter === "none"
        ? chk("range", "Espresso + filter", true, "warn", "Espresso only: you'd need a second grinder for filter coffee.")
        : g.espresso === "none"
          ? chk("range", "Espresso + filter", true, "warn", "Filter only: you'd need a second grinder for espresso.")
        : !g.switchFriendly
          ? chk("range", "Espresso + filter", true, "warn", "Does filter too, but switching back loses your espresso setting.")
          : chk("range", "Espresso + filter", true, "pass", `Switches between espresso and ${g.filter === "excellent" ? "excellent " : ""}filter without losing your place.`),
    );
  } else if (brewsFilter) {
    out.push(
      g.filter === "none"
        ? chk("filter-quality", "Filter grind", true, "fail", "Built for espresso; not suited to filter coffee.")
        : chk("filter-quality", "Filter grind", true, "pass", g.filter === "excellent" ? "Excellent, even filter grinds for clear, sweet cups." : "Good, even grinds for filter coffee."),
    );
    if (g.filter === "excellent") splurges.push("Top-tier filter clarity");
  }

  // Minor: a grind-into-portafilter holder is often sized for 58 mm.
  if (m && g.power !== "manual" && m.basketSize !== 58 && s.machine?.spec.format !== "super-automatic") {
    out.push(chk("holder", "Portafilter holder", false, "info", `If you grind straight into the portafilter, check its holder takes your ${mName}'s ${m.basketSize} mm portafilter; a dosing cup works with any.`));
  }
  // Minor: a hand grinder holds one small load; a big brew means grinding twice.
  if (g.power === "manual" && s.brewer && !s.brewer.spec.builtInGrinder && s.brewer.spec.maxBrewMl / 16 > HAND_GRINDER_G + 5) {
    out.push(chk("load", "Grinds per brew", false, "warn", `Holds about ${HAND_GRINDER_G} g of beans: a full ${s.brewer.name} brew (about ${Math.round(s.brewer.spec.maxBrewMl / 16)} g) takes two loads.`));
  }

  // 6. Burr geometry: a taste choice, not a compatibility rule.
  out.push(
    chk(
      "burr",
      "Burr type",
      false,
      "info",
      g.burr === "conical"
        ? `Conical ${g.burrMm} mm burrs: more body, forgiving; lovely with milk drinks and medium-dark roasts.`
        : `Flat ${g.burrMm} mm burrs: more clarity and separation; shines with light roasts${m?.flowControl ? " and pairs well with your flow control" : ""}.`,
    ),
  );
  if (g.burr === "flat" && g.burrMm >= 64) splurges.push(`${g.burrMm} mm flat burrs`);

  // 7. Workflow: single-dose and retention.
  out.push(
    g.singleDose && g.retention === "low"
      ? chk("workflow", "Workflow", false, "pass", "Single-dose, low retention: easy to switch beans, little waste.")
      : chk("workflow", "Workflow", false, "info", "Hopper-fed: convenient if you mostly drink one coffee."),
  );

  // 8. Height clearance under cabinets.
  out.push(
    g.power === "manual"
      ? chk("height", "Size", false, "pass", "Hand grinder: tucks into a drawer.")
      : g.heightCm <= CABINET_SAFE_CM
        ? chk("height", "Height", false, "pass", `About ${g.heightCm} cm tall: fits under standard kitchen cabinets.`)
        : chk("height", "Height", false, "warn", `About ${g.heightCm} cm tall: measure under your cabinets first.`),
  );

  // 9. Power / duty cycle.
  if (g.power === "manual") {
    out.push(chk("power", "Power", false, brewsEspresso ? "warn" : "info", brewsEspresso ? "Hand-cranked: about 30–60 s of effort per espresso dose." : "Hand-cranked: quiet, a minute or so per cup."));
  } else if (g.power === "heavy") {
    out.push(chk("power", "Motor", false, "pass", "Commercial-grade motor: back-to-back drinks without strain."));
    splurges.push("Commercial-grade motor");
  } else {
    out.push(chk("power", "Motor", false, "pass", "Home motor: right for a few drinks a day."));
  }
  return out;
}

/* ---------------- Espresso machines ---------------- */

function machineChecks(m: MachineSpec, s: Setup, focus: Focus, splurges: string[]): Check[] {
  const out: Check[] = [];
  const g = s.grinder?.spec;
  const gName = s.grinder?.name;

  if (g) {
    const cap = g.espresso;
    if (m.builtInGrinder) {
      // Combination machine: only worth it if their grinder can't already do espresso.
      out.push(
        cap === "precise" || cap === "entry"
          ? chk("redundant", "No doubling up", true, "fail", `Has a built-in grinder, but your ${gName} already grinds for espresso, so you'd pay for two.`)
          : cap === "pressurized"
            ? chk("redundant", "No doubling up", true, "pass", `Its built-in grinder takes over espresso from your ${gName}, which can only manage pressurized baskets.`)
            : chk("redundant", "No doubling up", true, "pass", `Has its own grinder, so your ${gName} (filter-only) isn't a problem.`),
      );
    } else if (cap === "none") {
      out.push(chk("grinder", "Your grinder", true, "fail", `Your ${gName} can't grind for espresso, and this machine has no built-in grinder.`));
    } else if (cap === "pressurized") {
      out.push(
        m.basketType === "non-pressurized"
          ? chk("grinder", "Your grinder", true, "fail", `Needs a finer grind than your ${gName} can make.`)
          : chk("grinder", "Your grinder", true, "warn", `Works with the pressurized basket; your ${gName} can't feed its single-wall basket.`),
      );
    } else if (cap === "entry" && m.class !== "entry") {
      out.push(chk("grinder", "Your grinder", true, "warn", `Your ${gName} will work, but it will hold this machine back.`));
    } else {
      out.push(chk("grinder", "Your grinder", true, "pass", `Your ${gName} grinds fine enough for this machine's baskets.`));
    }
  } else {
    out.push(
      m.builtInGrinder
        ? chk("grinder", "Grinder", false, "pass", "Built-in grinder: no separate grinder needed.")
        : chk("grinder", "Grinder", false, "info", "You'll also need an espresso-capable grinder (see Grinders)."),
    );
  }

  if (m.alsoBrews) {
    out.push(
      s.brewer
        ? chk("also-brews", "Drip coffee too", false, "warn", `Also makes drip coffee, which doubles up on your ${s.brewer.name}.`)
        : chk("also-brews", "Drip coffee too", false, "pass", "Also brews drip and cold brew: one machine instead of two."),
    );
    if (!s.brewer) splurges.push("Espresso + drip in one");
  }

  out.push(
    chk(
      "basket",
      m.format === "super-automatic" ? "How it works" : "Baskets",
      false,
      "info",
      m.format === "super-automatic"
        ? "Bean-to-cup: grinds, doses and brews at a button press. No tamping or dialling in, less control."
        : m.basketType === "both"
        ? `Comes with pressurized baskets to start and single-wall ${m.basketSize} mm baskets to grow into.`
        : m.basketType === "pressurized"
          ? `Pressurized ${m.basketSize} mm baskets: forgiving with any grinder, lower ceiling.`
          : `Single-wall ${m.basketSize} mm baskets: needs a good grinder, rewards it.`,
    ),
  );

  if (s.scale && m.format === "portafilter") {
    const w = s.scale.spec.widthMm;
    out.push(
      m.dripTray === "compact" && w > COMPACT_TRAY_MAX_MM
        ? chk("scale-fit", "Your scale", false, "warn", `Your ${s.scale.name} (${w} mm) may not fit on this compact drip tray.`)
        : chk("scale-fit", "Your scale", false, "pass", `Your ${s.scale.name} fits on the drip tray.`),
    );
    // Not critical here: you can buy the machine and use a thinner scale or take the tray out.
    const room = cupRoom(m, s.scale.spec, "this machine", `your ${s.scale.name}`);
    if (room && room.status !== "pass") out.push({ ...room, critical: false });
  }

  out.push(chk("steam", "Milk", false, "info", m.steamWand === "auto" ? "Automatic milk frothing: easy lattes at the press of a button." : m.steamWand === "manual" ? "Manual steam wand: full control over milk texture." : "No steam wand: espresso only."));
  if (m.flowControl) {
    out.push(chk("flow", "Flow control", false, "pass", "Flow control: shape each shot for lighter roasts."));
    splurges.push("Flow control");
  }
  if (m.class === "commercial") splurges.push("Café-grade build");
  if (focus === "filter") out.push(chk("adds", "Your setup", false, "info", "Adds espresso and milk drinks to your filter setup."));
  return out;
}

/* ---------------- Scales ---------------- */

function scaleChecks(sc: ScaleSpec, s: Setup, focus: Focus, splurges: string[]): Check[] {
  const out: Check[] = [];
  const superAuto = s.machine?.spec.format === "super-automatic";
  if (superAuto) out.push(chk("combo", "Your machine", false, "info", `Your ${s.machine!.name} doses by itself; a scale is for pour-over or weighing beans.`));
  const m = superAuto ? undefined : s.machine?.spec;
  if (m) {
    const max = m.dripTray === "compact" ? COMPACT_TRAY_MAX_MM : 160;
    out.push(
      sc.widthMm <= max
        ? chk("tray-fit", "Fits drip tray", true, "pass", `${sc.widthMm} mm wide: fits your ${s.machine!.name}'s ${m.dripTray} drip tray.`)
        : // A scale that won't sit under the cup can't do its job for espresso, so this rules it out.
          chk("tray-fit", "Fits drip tray", true, "fail", `${sc.widthMm} mm wide: too big for your ${s.machine!.name}'s ${m.dripTray} drip tray (≈ ${max} mm max).`),
    );
    const room = cupRoom(m, sc, `your ${s.machine!.name}`, "this scale");
    if (room) out.push(room);
    out.push(
      sc.fastResponse
        ? chk("response", "Shot timing", true, "pass", "Updates fast enough to track a shot as it pours.")
        : chk("response", "Shot timing", true, "warn", "Slow to update: fine for pour-over, laggy for espresso."),
    );
  }
  const b = s.brewer;
  if (b && b.spec.method !== "batch" && sc.maxG !== undefined) {
    // Brewer, carafe and water together: a full Chemex is about 1.5 kg.
    const load = b.spec.maxBrewMl + 600;
    if (load > sc.maxG) out.push(chk("capacity", "Weighs enough", false, "warn", `Weighs up to ${sc.maxG / 1000} kg; a full ${b.name} brew with its carafe is about ${(load / 1000).toFixed(1)} kg.`));
  }
  if (s.brewer || focus === "filter") {
    out.push(
      sc.widthMm >= 120
        ? chk("carafe", "Brewing on top", false, "pass", "Wide enough for a carafe or Chemex without hiding the display.")
        : chk("carafe", "Brewing on top", false, "info", "Compact: a big carafe may cover the display."),
    );
  }
  out.push(
    sc.autoTimer
      ? chk("timer", "Timer", false, "pass", "Starts timing automatically when the first drops land.")
      : sc.timer
        ? chk("timer", "Timer", false, "pass", "Built-in timer.")
        : chk("timer", "Timer", false, "warn", "No timer: you'll need your phone."),
  );
  if (sc.autoTimer) splurges.push("Auto-start timer");
  if (sc.waterResistant) {
    out.push(chk("water", "Water resistance", false, "pass", "Water-resistant: survives drips and rinsing."));
    splurges.push("Water-resistant");
  } else if (m) {
    out.push(chk("water", "Water resistance", false, "info", "Not water-resistant: wipe spills quickly."));
  }
  if (sc.bluetooth) splurges.push("App connection");
  return out;
}

/* ---------------- Kettles ---------------- */

function kettleChecks(k: KettleSpec, s: Setup, _focus: Focus, splurges: string[]): Check[] {
  const out: Check[] = [];
  const b = s.brewer?.spec;
  const bName = s.brewer?.name;
  if (b) {
    out.push(
      b.needsGooseneck
        ? k.gooseneck
          ? chk("spout", "Pour control", true, "pass", `Gooseneck spout for the slow, controlled pour your ${bName} needs.`)
          : chk("spout", "Pour control", true, "fail", `Your ${bName} needs a gooseneck for an even pour.`)
        : chk("spout", "Pour control", false, "info", `Your ${bName} doesn't need a gooseneck; handy for pour-over or tea.`),
    );
    const need = b.maxBrewMl + 100; // brew water plus rinsing the paper filter
    if (b.method !== "batch") {
      out.push(
        k.capacityMl >= need
          ? chk("capacity", "Capacity", true, "pass", `${k.capacityMl} ml: enough for a full ${bName} brew plus rinsing the filter.`)
          : k.capacityMl >= b.maxBrewMl
            ? chk("capacity", "Capacity", true, "warn", `${k.capacityMl} ml: just enough for a full brew, little left for rinsing.`)
            : chk("capacity", "Capacity", true, "warn", `${k.capacityMl} ml: too small for a full ${b.maxBrewMl} ml ${bName} brew.`),
      );
    }
  } else if (s.machine) {
    out.push(chk("use", "Your setup", false, "info", "For pour-over or tea alongside your espresso."));
  }
  out.push(
    k.tempControl
      ? chk("temp", "Temperature", false, "pass", "Set an exact temperature: hotter for light roasts, cooler for dark.")
      : chk("temp", "Temperature", false, "info", "No temperature control: let it rest ~30 s off the boil."),
  );
  if (k.tempControl) splurges.push("Exact temperature");
  out.push(chk("power", "Heating", false, "info", k.electric ? "Electric: heats on its own base." : "Stovetop: check it suits your hob (induction?)."));
  return out;
}

/* ---------------- Brewers ---------------- */

function brewerChecks(b: BrewerSpec, s: Setup, focus: Focus, _splurges: string[]): Check[] {
  const out: Check[] = [];
  const g = s.grinder;
  if (b.builtInGrinder) {
    // Grind-and-brew combo: redundant if they already own a grinder that does filter.
    if (g && g.spec.filter !== "none") {
      out.push(chk("redundant", "No doubling up", true, "fail", `Has a built-in grinder, but your ${g.name} already grinds for filter.`));
    } else {
      out.push(chk("redundant", "Grinder", true, "pass", g ? `Grinds its own beans, which your ${g.name} (espresso-only) can't do for filter.` : "Grinds its own beans: no separate grinder needed."));
    }
    if (b.grinderType === "blade") out.push(chk("grind-quality", "Grind quality", false, "warn", "Blade grinder: uneven grounds; a burr grinder brews noticeably better."));
  } else if (g) {
    if (g.spec.filter === "none") {
      out.push(chk("grind", "Your grinder", true, "fail", `Your ${g.name} is built for espresso and can't grind for this.`));
    } else if (!g.spec.switchFriendly && s.machine) {
      out.push(chk("grind", "Your grinder", true, "warn", `Your ${g.name} can do it, but you'd re-dial espresso every time you switch.`));
    } else {
      out.push(chk("grind", "Your grinder", true, "pass", `Your ${g.name} grinds well for this.`));
    }
  } else {
    out.push(chk("grind", "Grinder", false, "info", "You'll need a grinder that does filter (see Grinders)."));
  }

  if (b.method === "batch") {
    out.push(chk("kettle", "Water", false, "pass", "Heats its own water: no kettle needed."));
  } else if (s.kettle) {
    const k = s.kettle;
    if (b.needsGooseneck) {
      out.push(
        k.spec.gooseneck
          ? chk("kettle", "Your kettle", true, "pass", `Your ${k.name}'s gooseneck gives the controlled pour this needs.`)
          : chk("kettle", "Your kettle", true, "warn", `Pour-over works best with a gooseneck; your ${k.name} has a regular spout.`),
      );
    }
    if (k.spec.capacityMl < b.maxBrewMl) {
      out.push(chk("kettle-size", "Kettle size", true, "warn", `Your ${k.name} holds less than a full ${b.maxBrewMl} ml brew.`));
    }
  } else {
    out.push(
      b.needsGooseneck
        ? chk("kettle", "Kettle", false, "info", "Pour-over: you'll want a gooseneck kettle (see Kettles).")
        : chk("kettle", "Kettle", false, "pass", "Any kettle works."),
    );
  }

  out.push(
    chk(
      "method",
      "Style",
      false,
      "info",
      b.method === "pour-over"
        ? "Pour-over: bright, clean cups; a little hands-on."
        : b.method === "immersion"
          ? "Immersion: forgiving and full-bodied."
          : "Batch brewer: press a button, walk away.",
    ),
  );
  out.push(chk("size", "Batch size", false, "info", `Up to ${b.maxBrewMl} ml (about ${Math.max(1, Math.round(b.maxBrewMl / 250))} mug${b.maxBrewMl >= 375 ? "s" : ""}).`));
  if (s.machine?.spec.alsoBrews) {
    out.push(
      b.method === "batch"
        ? chk("overlap", "No doubling up", true, "fail", `Your ${s.machine.name} already makes drip coffee, so a drip machine doubles up.`)
        : chk("overlap", "Your machine", false, "info", `Your ${s.machine.name} makes drip coffee; this adds a different style.`),
    );
  } else if (focus === "espresso") out.push(chk("adds", "Your setup", false, "info", "A change of pace from espresso."));
  return out;
}

/* ---------------- Accessories ---------------- */

function accessoryChecks(a: AccessorySpec, s: Setup, focus: Focus, _splurges: string[], fit: { variant?: string; want?: Want }): Check[] {
  const out: Check[] = [];
  const m = s.machine?.spec;
  const mName = s.machine?.name;
  const sizeAssumed = !!s.machine?.assumed.includes("basket size");
  const espressoOnly = ["tamper", "distribution", "puck-screen", "funnel", "basket", "portafilter", "pitcher", "knock-box", "towel"].includes(a.role);

  if (espressoOnly && !m) {
    // Filter only: espresso tools don't apply. Espresso (or both) with no machine added yet: still
    // worth showing, but we can't check the size, so say how to choose it.
    if (focus === "filter") {
      out.push(chk("needs-machine", "Espresso machine", true, "fail", "For espresso machines."));
    } else {
      out.push(
        chk(
          "needs-machine",
          "Espresso machine",
          false,
          "info",
          a.sizes?.length
            ? "Choose the size for your machine on the store's page: most take 58 mm, most Breville 54 mm. Add your machine and we'll pick it for you."
            : "For espresso. Add your machine and we'll check it against it.",
        ),
      );
    }
    return out;
  }
  // Bean-to-cup machines have no portafilter, so portafilter tools don't apply.
  if (m?.format === "super-automatic" && a.role !== "pitcher" && a.role !== "towel" && espressoOnly) {
    out.push(chk("no-portafilter", "Portafilter", true, "fail", `Your ${mName} is bean-to-cup, with no portafilter to use this with.`));
    return out;
  }

  if (m && a.sizes?.length) {
    if (a.sizes.includes(m.basketSize)) {
      // Portafilters: one diameter comes in several mounts, so name the mount's variant when we know it.
      const size = (a.role === "portafilter" ? a.variantByFamily?.[m.portafilter] : undefined) ?? a.variantBySize?.[m.basketSize];
      fit.variant = size ? `Order the ${size} ${a.role === "portafilter" ? "version" : "size"}` : undefined;
      fit.want = size ? wantFromLabel(size, `fits your ${m.basketSize} mm basket`) : undefined;
      out.push(
        sizeAssumed
          ? chk("size", "Basket size", true, "warn", `We assumed a ${m.basketSize} mm basket; check your machine before ordering.`)
          : chk("size", "Basket size", true, "pass", `Fits your ${m.basketSize} mm basket${fit.variant && a.role !== "portafilter" ? `: ${fit.variant.toLowerCase()}` : ""}.`),
      );
    } else {
      out.push(chk("size", "Basket size", true, "fail", `Not made for ${m.basketSize} mm baskets.`));
    }
  }

  if (m && a.role === "portafilter") {
    const fam = m.portafilter;
    const label = MOUNT_LABEL[fam];
    const guessed = !!s.machine?.assumed.includes("portafilter mount");
    // The store's variant (or title) must name this mount; see planOrder in lib/variants.ts.
    const size = `${m.basketSize} mm`;
    fit.want = { ...(fit.want ?? wantFromLabel(size, `fits your ${size} basket`)), mount: fam };
    if (fam === "unknown") {
      out.push(
        // Only multi-brand portafilters (sold in many mounts) are worth suggesting blind.
        (a.families?.length ?? 0) > 2
          ? chk("mount", "Portafilter mount", true, "warn", `We don't know which mount your ${mName} has: choose your machine's version on the store's page, or tell us the mount in your equipment.`)
          : chk("mount", "Portafilter mount", true, "fail", `Made only for ${(a.families ?? []).map((f) => MOUNT_LABEL[f]).join(" and ")} groups. Tell us your ${mName}'s mount and we'll check.`),
      );
    } else if (!a.families?.includes(fam)) {
      out.push(
        guessed
          ? chk("mount", "Portafilter mount", true, "fail", `Probably doesn't fit: we assumed your ${mName} has a${/^[aeiou]/i.test(label) ? "n" : ""} ${label} group. Tell us the mount in your equipment if that's wrong.`)
          : chk("mount", "Portafilter mount", true, "fail", fam === "other" ? `Your ${mName} takes its own portafilter; this one isn't made for it.` : `Not made for your ${mName}'s ${label} group.`),
      );
    } else {

      out.push(
        guessed
          ? chk("mount", "Portafilter mount", true, "warn", `We assumed your ${mName} has a${/^[aeiou]/i.test(label) ? "n" : ""} ${label} group: check before ordering.`)
          : chk("mount", "Portafilter mount", true, "pass", fit.variant ? `Fits your ${mName}: ${fit.variant[0].toLowerCase()}${fit.variant.slice(1)}.` : `Fits your ${mName}'s ${label} group.`),
      );
    }
  }

  // A bottomless portafilter needs a single-wall basket, and a single-wall basket needs an espresso grinder.
  if (m && a.role === "portafilter" && m.format === "portafilter") {
    const g = s.grinder;
    const fine = g?.spec.espresso === "entry" || g?.spec.espresso === "precise";
    const only = m.basketType === "pressurized";
    if (g && !fine && !m.builtInGrinder) {
      out.push(chk("single-wall", "Single-wall basket", true, "fail", `Needs a single-wall basket and a grinder that grinds fine enough for it; your ${g.name} can't.`));
    } else if (only) {
      out.push(
        chk("single-wall", "Single-wall basket", true, "warn",
          `Your ${mName} comes with pressurized baskets only. Use this with a single-wall ${m.basketSize} mm basket (most come with one; check the listing)${g ? "" : " and an espresso grinder"}.`),
      );
    } else if (!g && !m.builtInGrinder) {
      out.push(chk("single-wall", "Single-wall basket", false, "info", "Use it with a single-wall basket and an espresso grinder: a bottomless portafilter shows every flaw in the grind."));
    }
  }

  // Minor: things that rarely stop it working, but are worth knowing before buying.
  if (m && a.role === "funnel") {
    out.push(chk("rim", "Fit on the portafilter", false, "info", `Check it sits inside the basket rim rather than around the portafilter, or it may catch on your ${mName}'s portafilter ears.`));
  }
  if (m && a.role === "puck-screen") {
    out.push(chk("headroom", "Room above the coffee", false, "info", "Adds about 1.7 mm on top of the coffee: if it touches the shower screen, use a gram or so less coffee."));
  }
  if (m && a.role === "basket" && a.sizes?.includes(m.basketSize)) {
    out.push(
      (m.portafilter === "breville-54" || m.portafilter === "breville-58") && !/breville/i.test(fit.variant ?? "")
        ? chk("depth", "Basket depth", false, "warn", `Breville portafilters take Breville-style baskets: make sure this is the version made for your ${mName}, and that its dose suits your portafilter's depth.`)
        : chk("depth", "Basket depth", false, "info", "Deeper, higher-dose baskets (20 g and up) can sit low in some portafilters: the 18 g size fits nearly all."),
    );
  }

  if (m && a.role === "tamper") {
    out.push(
      m.basketType === "pressurized"
        ? chk("need", "Do you need it?", false, "info", "Pressurized baskets don't need a precise tamp; a nice upgrade, not essential.")
        : m.includedTamper !== "none"
          ? m.includedTamper === "built-in"
            ? chk("need", "Do you need it?", false, "info", `Your ${mName} tamps for you, so you won't need one.`)
            : chk("need", "Do you need it?", false, "info", `Your ${mName} came with a ${tamperNoun(m.includedTamper)}; this is an upgrade for level, repeatable pressure, not a must.`)
          : chk("need", "Do you need it?", false, "pass", `Your ${mName} came without a tamper, so you'll need one.`),
    );
  }

  if (m && (a.role === "distribution" || a.role === "puck-screen")) {
    out.push(
      m.basketType === "pressurized"
        ? chk("need", "Do you need it?", false, "info", "Less useful with pressurized baskets.")
        : chk("need", "Do you need it?", false, "pass", a.role === "distribution" ? "Breaks up clumps for more even extraction in a single-wall basket." : "Keeps the group head cleaner and the water spread even."),
    );
  }

  if (m && a.role === "basket") {
    const g = s.grinder?.spec;
    out.push(
      g?.espresso === "precise"
        ? chk("grinder", "Your grinder", false, "pass", `Your ${s.grinder!.name} is precise enough to get the most from a precision basket.`)
        : chk("grinder", "Your grinder", false, "warn", "Precision baskets reward a precise grinder; a basic one may struggle."),
    );
  }

  if (m && a.role === "pitcher") {
    out.push(
      m.steamWand === "none"
        ? chk("steam", "Steam wand", true, "fail", "Your machine has no steam wand.")
        : m.steamWand === "auto"
          ? chk("steam", "Steam wand", true, "pass", "Your machine came with a jug for its auto-frother; this is a spare for latte art.")
          : chk("steam", "Steam wand", true, "pass", `For your ${mName}'s steam wand; a 12 oz (350 ml) size suits one or two drinks.`),
    );
    fit.variant ??= m.class === "entry" ? "12 oz suits this steam wand" : "12 oz for one drink, 20 oz for two";
    fit.want ??= { units: { oz: 12 }, label: "12 oz (350 ml)", why: "suits one or two milk drinks" };
  }

  if (a.role === "filters") {
    const b = s.brewer;
    const sold = a.filterSizes ?? [];
    const names = sold.map((z) => FILTER_SIZE_LABEL[z].replace(/^size | size$| \(.*\)/g, ""));
    const soldWords = names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : (names[0] ?? "");
    if (!b) {
      out.push(chk("filter-fit", "Filter fit", true, "warn", `For ${a.filterFit?.toUpperCase()} brewers${sold.length > 1 ? `, in ${soldWords}: choose your dripper's size` : ""}.`));
    } else if (b.spec.filter === "unknown") {
      out.push(chk("filter-fit", "Filter fit", true, "warn", `Check your ${b.name} takes these.`));
    } else if (b.spec.filter !== a.filterFit) {
      out.push(chk("filter-fit", "Filter fit", true, "fail", `Doesn't fit your ${b.name}.`));
    } else if (!sold.length || !SIZES_OF[b.spec.filter]) {
      out.push(chk("filter-fit", "Filter fit", true, "pass", `The right paper for your ${b.name}.`));
    } else if (!b.spec.filterSize) {
      // Right type, size unknown: the shopper picks it on the store's page.
      out.push(chk("filter-fit", "Filter size", true, "warn", `The right type for your ${b.name}; it comes in ${soldWords}. Choose your dripper's size, or add it in your equipment.`));
    } else if (!sold.includes(b.spec.filterSize)) {
      out.push(chk("filter-fit", "Filter size", true, "fail", `Made in ${soldWords} only, and your ${b.name} takes the ${FILTER_SIZE_LABEL[b.spec.filterSize]}.`));
    } else {
      const label = FILTER_SIZE_LABEL[b.spec.filterSize];
      if (sold.length > 1) fit.variant = `Order the ${label}`;
      fit.want = filterWant(b.spec.filter, b.spec.filterSize, `fits your ${b.name}`);
      out.push(chk("filter-fit", "Filter size", true, "pass", `The right paper for your ${b.name}: the ${label}.`));
    }
  }

  // Anything else that came in the box (a milk jug, filter papers) makes this an upgrade, not a must.
  const box = a.role !== "tamper" ? inTheBox(s)[a.role] : undefined;
  if (box) out.push(chk("in-box", "Do you need it?", false, "info", `Your ${box.by} came with a ${box.noun}; this is an upgrade, not a must.`));

  if (a.role === "storage") out.push(chk("universal", "Fit", false, "pass", "Works with any setup: keeps beans fresh for longer."));
  return out;
}

/* ---------------- Scoring ---------------- */

/** Evaluate one candidate against the user's setup. */
export function evaluate(spec: AnySpec, setup: Setup, focus: Focus): Fit {
  const splurges: string[] = [];
  const extra: { variant?: string; want?: Want } = {};
  const checks =
    spec.kind === "grinder"
      ? grinderChecks(spec, setup, focus, splurges)
      : spec.kind === "espresso-machine"
        ? machineChecks(spec, setup, focus, splurges)
        : spec.kind === "scale"
          ? scaleChecks(spec, setup, focus, splurges)
          : spec.kind === "kettle"
            ? kettleChecks(spec, setup, focus, splurges)
            : spec.kind === "brewer"
              ? brewerChecks(spec, setup, focus, splurges)
              : accessoryChecks(spec, setup, focus, splurges, extra);

  let score = 100;
  for (const c of checks) {
    if (c.status === "fail") score -= c.critical ? 100 : 15;
    else if (c.status === "warn") score -= c.critical ? 22 : 8;
  }
  score = Math.max(0, Math.min(100, score + Math.min(splurges.length, 3) * 2));

  const criticalWarn = checks.some((c) => c.critical && c.status === "warn");
  const verdict: Fit["verdict"] = criticalWarn || score < 70 ? "caution" : score >= 90 ? "great" : "good";
  // Show critical checks first, then warnings, then the rest.
  const rank = (c: Check) => (c.critical ? 0 : 2) + (c.status === "fail" || c.status === "warn" ? 0 : 1);
  checks.sort((a, b) => rank(a) - rank(b));
  return { score, verdict, checks, variant: extra.variant, want: extra.want, splurges };
}

export const isCompatible = (fit: Fit) => !fit.checks.some((c) => c.critical && c.status === "fail");

/* ---------------- Set summary ---------------- */

/** What we accounted for when picking a set, in plain language. */
export function summarize(type: string, s: Setup, focus: Focus): Omit<SetSummary, "excluded"> {
  const superAuto = s.machine?.spec.format === "super-automatic";
  // Portafilter-specific reasoning only applies to portafilter machines.
  const m = superAuto ? undefined : s.machine;
  const dims: Dimension[] = [];
  const against = [s.machine, s.grinder, s.scale, s.brewer, s.kettle].filter((x) => x).map((x) => x!.name);
  const assumedNote = (o?: { assumed: string[] }, field?: string) => !!o && (field ? o.assumed.includes(field) : o.assumed.length > 0);
  let headline = "";

  if (type === "grinder") {
    if (superAuto) {
      headline = `Your ${s.machine!.name} grinds its own beans for espresso, so these are for filter coffee.`;
      dims.push({ id: "combo", label: "Your built-in grinder", critical: true, explanation: "Bean-to-cup machines grind internally and can't use an external grinder for espresso, so we only check these for filter brewing." });
    } else if (s.brewer?.spec.builtInGrinder && !m) {
      headline = `Your ${s.brewer.name} already grinds for drip; a standalone grinder ${s.brewer.spec.grinderType === "blade" ? "replaces its blade grinder with even burr grinding" : "adds grind quality and range"}.`;
      dims.push({ id: "combo-brewer", label: "Your grind-and-brew machine", critical: false, explanation: "Its built-in grinder covers the basics, so a grinder is an optional upgrade here, not a must." });
    }
    if (m) {
      const ms = m.spec;
      headline =
        ms.builtInGrinder
          ? `Your ${m.name} has a grinder built in, so these are upgrades for more consistent shots.`
          : ms.basketType === "non-pressurized"
            ? `Your ${m.name} uses ${ms.basketSize} mm non-pressurized baskets, so you need a grinder that grinds fine and adjusts in small steps.`
            : ms.basketType === "both"
              ? `Your ${m.name} comes with pressurized and single-wall baskets: any espresso grinder works with the first, a precise one unlocks the second.`
              : `Your ${m.name} uses pressurized baskets, which are forgiving, so you don't need an expensive grinder.`;
      dims.push({
        id: "basket-precision",
        label: "Espresso fineness for your basket",
        critical: true,
        explanation:
          ms.basketType === "non-pressurized"
            ? "Non-pressurized baskets rely on the grind alone to create resistance, so the grinder must reach a fine, even espresso grind. Filter-only grinders are excluded."
            : ms.basketType === "both"
              ? "Pressurized baskets work with almost any espresso-range grind; single-wall baskets need a finer, more even one. We favour grinders that handle both."
              : "Pressurized baskets build pressure themselves, so any grinder that reaches espresso range works.",
        assumed: assumedNote(m, "basket type"),
      });
      dims.push({
        id: "adjustment",
        label: "Adjustment precision",
        critical: ms.basketType === "non-pressurized",
        explanation:
          ms.basketType === "non-pressurized"
            ? "Dialling in a single-wall basket needs tiny changes: stepless or micro-step grinders pass; coarse fixed steps get a warning."
            : "Stepless adjustment is a nice-to-have here, so it's marked as a splurge rather than required.",
      });
      if (ms.class !== "entry") {
        dims.push({ id: "balance", label: "Matched to your machine", critical: false, explanation: `A ${ms.class === "commercial" ? "café-grade" : "prosumer"} machine is only as good as its grinder, so entry-level espresso grinders are ranked lower.` });
      }
    } else if (!headline) {
      headline = focus === "filter" ? "For filter coffee you need even, medium grinds; espresso ability is optional." : "Everyone needs a good grinder. These handle espresso and filter.";
    }
    if (focus !== "espresso" || s.brewer || s.kettle) {
      dims.push({
        id: "range",
        label: m ? "Espresso and filter from one grinder" : "Filter grind quality",
        critical: true,
        explanation: m
          ? "You brew filter too, so we check the grinder covers both ranges and can switch without losing your espresso setting."
          : "We check each grinder makes even, medium grinds for filter brewing.",
      });
    }
    dims.push({ id: "burr", label: "Burr type (taste, not compatibility)", critical: false, explanation: "No machine requires conical or flat burrs. Conical gives more body (great for milk drinks); flat gives more clarity (great for light roasts). Shown as a preference." });
    dims.push({ id: "workflow", label: "Single-dose and retention", critical: false, explanation: "Single-dose grinders with low retention make switching beans easy; hopper grinders suit one daily coffee." });
    dims.push({ id: "height", label: "Height under cabinets", critical: false, explanation: `Grinders over ~${CABINET_SAFE_CM} cm may not fit under standard (~45 cm) cabinet clearance.` });
    dims.push({ id: "power", label: "Motor duty and effort", critical: false, explanation: "Home motors suit a few drinks a day; commercial-grade motors handle back-to-back drinks; hand grinders take 30–60 s of cranking per espresso dose." });
  }

  if (type === "espresso-machine") {
    const g = s.grinder;
    const redundant = g && (g.spec.espresso === "precise" || g.spec.espresso === "entry");
    headline = redundant
      ? `${g!.name.endsWith("(in your cart)") ? "You're getting" : "You already have"} a ${g!.name}, so we left out machines with a built-in grinder; you'd be paying for two.`
      : g
      ? g.spec.espresso === "none"
        ? `Your ${g.name} can't grind for espresso, so we only suggest machines with a built-in grinder.`
        : g.spec.espresso === "pressurized"
          ? `Your ${g.name} suits pressurized baskets, so we favour machines that include them.`
          : `Matched to what your ${g.name} can grind.`
      : "Matched to your budget; each one says what grinder it will need.";
    dims.push({ id: "grinder", label: "What your grinder can feed it", critical: !!g, explanation: g ? "Machines with single-wall baskets need an espresso-capable grinder; if yours can't, only machines with pressurized baskets or a built-in grinder qualify." : "Machines without a built-in grinder need a separate espresso grinder; we note this on each pick.", assumed: assumedNote(g, "espresso capability") });
    dims.push({
      id: "redundant",
      label: "No doubling up on grinders",
      critical: !!g,
      explanation: g
        ? redundant
          ? `Combination machines (Breville Barista and Oracle, De'Longhi La Specialista, Ninja Luxe…) and bean-to-cup machines have their own grinder. Your ${g.name} already grinds for espresso, so they're left out.`
          : `Your ${g.name} can't fully handle espresso, so machines with a built-in grinder are a sensible choice and are kept.`
        : "Machines with a built-in grinder save buying a separate one; we mark which ones include it.",
      assumed: assumedNote(g, "espresso capability"),
    });
    if (s.brewer) dims.push({ id: "also-brews", label: "Drip overlap", critical: false, explanation: `Some combination machines also brew drip coffee; with your ${s.brewer.name}, that doubles up, so they rank lower.` });
    dims.push({ id: "basket", label: "Basket type and size", critical: false, explanation: "Pressurized baskets are forgiving; single-wall baskets reward a good grinder. Size decides which tampers and accessories fit." });
    if (s.scale) dims.push({ id: "scale-fit", label: "Your scale on the drip tray", critical: false, explanation: `Compact drip trays fit scales up to ~${COMPACT_TRAY_MAX_MM} mm wide.` });
    dims.push({ id: "steam", label: "Milk steaming", critical: false, explanation: "Automatic frothing is easiest; a manual wand gives control for latte art." });
    dims.push({ id: "flow", label: "Flow control", critical: false, explanation: "Lets you shape each shot; a splurge for light-roast espresso." });
  }

  if (type === "scale") {
    headline = superAuto
      ? `Your ${s.machine!.name} doses by itself, so a scale is only for pour-over or weighing beans.`
      : m
        ? `Matched to your ${m.name}'s ${m.spec.dripTray} drip tray and the fast readings espresso needs.`
        : "For weighing coffee and water, with a timer for your recipe.";
    if (m) {
      dims.push({ id: "tray-fit", label: "Fits your drip tray", critical: true, explanation: `Your ${m.name} has a ${m.spec.dripTray} drip tray, so the scale must be ${m.spec.dripTray === "compact" ? `about ${COMPACT_TRAY_MAX_MM} mm wide or less` : "a standard size"} to sit under the cup.` });
      dims.push({ id: "response", label: "Fast response", critical: true, explanation: "Espresso shots take ~30 s, so slow scales lag behind what's in the cup." });
    }
    if (s.brewer || focus === "filter") dims.push({ id: "carafe", label: "Room for a carafe", critical: false, explanation: "Wider scales keep the display visible under a Chemex or carafe." });
    dims.push({ id: "timer", label: "Timer and auto-start", critical: false, explanation: "An auto-start timer is a splurge that makes timing hands-free." });
    dims.push({ id: "water", label: "Water resistance", critical: false, explanation: "Useful next to an espresso machine's drips." });
  }

  if (type === "kettle") {
    const b = s.brewer;
    headline = b ? (b.spec.needsGooseneck ? `Your ${b.name} needs a slow, steady pour, so these all have a gooseneck spout and enough capacity.` : `Your ${b.name} doesn't need a special kettle; these add precision for pour-over or tea.`) : m ? "Optional with espresso: for pour-over or tea." : "For pour-over you'll want a gooseneck spout.";
    if (b) {
      dims.push({ id: "spout", label: "Gooseneck spout", critical: b.spec.needsGooseneck, explanation: b.spec.needsGooseneck ? "Pour-over brewers need a thin, controllable stream for even extraction." : "Not needed for your brewer." , assumed: assumedNote(b, "brew method") });
      if (b.spec.method !== "batch") dims.push({ id: "capacity", label: "Capacity for your brew", critical: true, explanation: `Your ${b.name} brews up to ~${b.spec.maxBrewMl} ml; we look for ~${b.spec.maxBrewMl + 100} ml to rinse the filter too.` });
    }
    dims.push({ id: "temp", label: "Temperature control", critical: false, explanation: "Exact temperatures help with light roasts (hotter) and dark roasts (cooler). A splurge, not a must." });
    dims.push({ id: "power", label: "Electric or stovetop", critical: false, explanation: "Electric heats on its own base; stovetop kettles depend on your hob." });
  }

  if (type === "brewer") {
    headline = s.machine?.spec.alsoBrews
      ? `Your ${s.machine.name} already makes drip coffee, so we left out other drip machines; these add pour-over or immersion.`
      : s.grinder ? `Matched to what your ${s.grinder.name} can grind${s.kettle ? ` and your ${s.kettle.name}` : ""}.` : "Pick a style: pour-over for clarity, immersion for ease, or a batch brewer for several cups.";
    dims.push({
      id: "redundant",
      label: "No doubling up on grinders",
      critical: !!s.grinder,
      explanation: s.grinder
        ? `Grind-and-brew machines (Breville Grind Control, Cuisinart Grind & Brew…) have their own grinder; your ${s.grinder.name} already grinds for filter, so they're left out${s.grinder.spec.filter === "none" ? " unless your grinder can't do filter" : ""}.`
        : "Grind-and-brew machines save buying a grinder; blade-grinder models are flagged because they grind unevenly.",
    });
    if (s.machine?.spec.alsoBrews) dims.push({ id: "overlap", label: "Your machine already brews drip", critical: true, explanation: `Your ${s.machine.name} makes drip coffee, so drip machines are left out; pour-over and immersion add something new.` });
    if (s.grinder) dims.push({ id: "grind", label: "Your grinder does filter", critical: true, explanation: s.machine && !s.grinder.spec.switchFriendly ? `Your ${s.grinder.name} is set up for espresso; switching it costs your espresso setting, so we flag that.` : "Filter needs an even, medium grind; espresso-only grinders are excluded.", assumed: assumedNote(s.grinder, "espresso capability") });
    if (s.kettle) dims.push({ id: "kettle", label: "Your kettle's spout and size", critical: true, explanation: "Pour-over brewers need a gooseneck and enough water for a full brew." , assumed: assumedNote(s.kettle, "spout") });
    dims.push({ id: "method", label: "Brew style and batch size", critical: false, explanation: "Pour-over (bright, hands-on), immersion (forgiving) or batch (hands-off), and how many mugs it makes." });
  }

  if (type === "accessory") {
    headline = superAuto
      ? `Your ${s.machine!.name} is bean-to-cup with no portafilter, so only milk and storage accessories apply.`
      : m ? `Sized for your ${m.name}'s ${m.spec.basketSize} mm basket${!["other", "unknown"].includes(m.spec.portafilter) ? ` and ${MOUNT_LABEL[m.spec.portafilter]} group` : ""}.` : s.brewer ? `Matched to your ${s.brewer.name}.` : "Small things that make brewing easier.";
    if (m) {
      dims.push({ id: "size", label: "Basket diameter", critical: true, explanation: `Tampers, puck screens and funnels must match your ${m.spec.basketSize} mm basket exactly; we tell you which size to order.`, assumed: assumedNote(m, "basket size") });
      const fam = m.spec.portafilter;
      dims.push({
        id: "mount",
        label: "Portafilter mount",
        critical: true,
        explanation:
          fam === "unknown"
            ? "Bottomless portafilters must fit your machine's group, not just its diameter. We don't know yours, so check the store lists your machine."
            : `Bottomless portafilters must fit your ${MOUNT_LABEL[fam] === "own" ? "machine's own" : MOUNT_LABEL[fam]} group, not just its diameter; we only link the variant made for it.`,
        assumed: fam === "unknown" || assumedNote(m, "portafilter mount"),
      });
      dims.push({ id: "need", label: "Pressurized vs single-wall", critical: false, explanation: m.spec.basketType === "pressurized" ? "Pressurized baskets don't need precise tamping or distribution, so those tools are optional." : "Single-wall baskets reward even distribution and level tamping." , assumed: assumedNote(m, "basket type") });
      dims.push({ id: "steam", label: "Steam wand", critical: true, explanation: "Milk pitchers only make sense with a steam wand." });
    }
    const box = inTheBoxSentence(Object.values(inTheBox(s)));
    if (box) dims.push({ id: "included", label: "What came in the box", critical: false, explanation: box });
    else if (m?.spec.format === "portafilter" && m.spec.includedTamper === "none") dims.push({ id: "included", label: "What came in the box", critical: false, explanation: `Your ${m.name} came without a tamper, so you'll need one.` });
    if (superAuto) dims.push({ id: "no-portafilter", label: "No portafilter", critical: true, explanation: "Tampers, puck screens, baskets and portafilters need a portafilter machine, so they're left out." });
    if (s.brewer) dims.push({ id: "filter-fit", label: "Paper filter size", critical: true, explanation: `Filters must match your ${s.brewer.name}; others are excluded.`, assumed: assumedNote(s.brewer, "filter type") });
  }

  return { headline, matchedAgainst: against, dimensions: dims };
}
