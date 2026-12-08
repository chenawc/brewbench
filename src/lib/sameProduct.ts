/**
 * Is a listing title the model it's matched to, or a sibling model with an extra name word
 * ("Mignon Specialita Smart", "Specialita Compatto", "Encore ESP")? Shared by the server's listing
 * checks (Explore gear, Recommended kits) and the add-equipment dialog (My equipment), so every page
 * reconciles listings the same way. Relative imports only: the server imports this file too.
 */

export const tokens = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .replace(/(\w)\+/g, "$1 plus ") // "Virtuoso+" → "virtuoso plus"; a lone "+ free gift" is not a variant
    .replace(/(\p{L})['’](?!\p{L})/gu, "$1") // "Specialita'" (an accent typed as an apostrophe) → "specialita"
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);

export const compact = (s: string) => tokens(s).join("");

/** Words that make a sibling model wherever they sit after the model name ("Encore ESP Pro", "Classic Evo Pro"). */
export const VARIANT_AFTER = new Set(["pro", "plus", "mini", "max", "evo", "lite", "ultra", "esp", "signature", "s", "se", "duo", "twin", "neo", "impress"]);
/** ...or right before it ("Electric Atmos", "Mini Bambino"). */
export const VARIANT_BEFORE = new Set(["electric", "mini", "oracle"]);

/**
 * Brand-specific sibling names: words that are ordinary elsewhere ("Smart" scale, "Jet Black") but
 * name a different model inside one brand's family. Any of them after the model name rejects the
 * listing. Add a family here when a search turns up a sibling the generic words miss.
 */
export const FAMILY_SIBLINGS: Record<string, string[]> = {
  // Eureka Mignon line: each of these is its own grinder.
  eureka: ["specialita", "silenzio", "libra", "facile", "notte", "manuale", "crono", "zero", "oro", "turbo", "perfetto", "smart", "compatto", "xl", "single", "sd"],
  breville: ["touch", "jet", "impress", "dual", "infuser", "express", "bambino", "oracle"],
  aeropress: ["xl", "go", "clear", "original"],
  origami: ["air"],
};

/** Same word, or a plain plural of a word ("scales", "baskets"). Not for codes: "C3s" is not a "C3". */
export const same = (w: string, m: string) => w === m || (/^\p{L}{4,}$/u.test(m) && (w === `${m}s` || w === `${m}es`));
const MAX_GAP = 5;

/** Find the model's words in order in the title (gaps allowed: "Ode Brew Grinder (Gen 2)"). */
export function locate(title: string[], model: string[]): { start: number; end: number; gaps: string[] } | undefined {
  for (let s = 0; s < title.length; s++) {
    if (!same(title[s], model[0])) continue;
    let at = s;
    const gaps: string[] = [];
    let ok = true;
    for (const m of model.slice(1)) {
      let next = -1;
      for (let j = at + 1; j <= Math.min(at + 1 + MAX_GAP, title.length - 1); j++) {
        if (same(title[j], m)) {
          next = j;
          break;
        }
      }
      if (next < 0) {
        ok = false;
        break;
      }
      gaps.push(...title.slice(at + 1, next));
      at = next;
    }
    if (ok) return { start: s, end: at, gaps };
  }
  return undefined;
}

/**
 * The word that makes this title a sibling model, if any ("smart" in "Eureka Mignon Specialita Smart"),
 * given where the model's words sit in it. Checks, ignoring the model's and brand's own words:
 *   - inside the model name, right after it, the title's last word, or between a nearby brand name and
 *     the model: the generic variant words;
 *   - right before the model: VARIANT_BEFORE;
 *   - anywhere after the model starts: the brand's FAMILY_SIBLINGS.
 */
export function siblingWord(words: string[], at: { start: number; end: number; gaps: string[] }, own: Set<string>, brand?: string): string | undefined {
  const after = words[at.end + 1];
  const before = words[at.start - 1];
  const last = at.end < words.length - 1 ? words[words.length - 1] : undefined;
  const brandWords = tokens(brand ?? "");
  const family = new Set(FAMILY_SIBLINGS[brandWords[0] ?? ""] ?? []);
  // Words between the brand and the model, when they're close: "Rhino Pro Milk Pitcher" isn't a "Rhino Milk Pitcher".
  let b = at.start - 1;
  while (b >= 0 && at.start - b <= 3 && !brandWords.includes(words[b])) b--;
  const between = b >= 0 && at.start - b <= 3 ? words.slice(b + 1, at.start) : [];
  return (
    [...at.gaps, after, last, ...between].find((w) => w && VARIANT_AFTER.has(w) && !own.has(w)) ??
    (before && VARIANT_BEFORE.has(before) && !own.has(before) ? before : undefined) ??
    [...at.gaps, ...words.slice(at.end + 1)].find((w) => family.has(w) && !own.has(w))
  );
}

/**
 * The word that makes this title a sibling of the brand's model ("smart" for "Eureka Mignon Specialita
 * Smart" against "Mignon Specialita"), or undefined when it's that model, or when the model's words
 * aren't in the title in order (an alias or code matched; nothing to judge).
 */
export function siblingOf(title: string, brand: string, model: string): string | undefined {
  const words = tokens(title);
  const modelWords = tokens(model);
  const at = locate(words, modelWords);
  return at && siblingWord(words, at, new Set([...tokens(brand), ...modelWords]), brand);
}
