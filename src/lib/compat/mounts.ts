/**
 * Portafilter mounts: how we name them, how stores name them, and a best guess for machines we don't know.
 * One diameter comes in several mounts (a 58 mm portafilter can be E61, Gaggia, Rancilio or La Marzocco),
 * so a bottomless portafilter is only safe to order when the variant names the right mount.
 *
 * Shared by the server and the browser. Relative imports only.
 */
import type { BasketSize, PortafilterFamily } from "./types.ts";

export const MOUNT_LABEL: Record<PortafilterFamily, string> = {
  e61: "E61",
  lamarzocco: "La Marzocco",
  rancilio: "Rancilio",
  gaggia: "Gaggia",
  "breville-54": "Breville 54 mm",
  "breville-58": "Breville 58 mm",
  "delonghi-51": "De'Longhi Dedica (3 ears)",
  "delonghi-specialista": "De'Longhi La Specialista",
  "profitec-go": "Profitec Go / Move",
  other: "own",
  unknown: "unknown",
};

const BREVILLE = /breville|\bsage\b|dual boiler|oracle|bambino|barista (?:express|pro|touch)/;
/** Mounts that aren't any of ours: a variant naming one of these is the wrong one. */
const FOREIGN = /barsetto|casabrew|\bwpm\b|welhome|hibrew|kitchenaid|nuova simonelli|victoria arduino|\bbofu\b|three-ear universal|3[ -]?ears? universal|other brand|\bsmeg\b|\bgevi\b/;

/** Which mounts a store's text names. A text can name several ("Fits Gaggia / Nuova Simonelli"). */
export function mountsIn(raw: string): Set<PortafilterFamily | "foreign"> {
  const t = raw.toLowerCase().replace(/[’']/g, "").replace(/de ?longhi/g, "delonghi");
  const out = new Set<PortafilterFamily | "foreign">();
  if (/\be-?61\b|\becm\b|rocket|lelit|two-ear universal/.test(t) || (/\bprofitec\b/.test(t) && !/profitec (?:go|move)/.test(t))) out.add("e61");
  // Profitec's own portafilters fit its E61 machines and the Go and Move.
  if (/\bprofitec\b|pro ?300/.test(t)) out.add("profitec-go");
  if (BREVILLE.test(t)) (out.add("breville-54"), out.add("breville-58"));
  if (/gaggia/.test(t)) out.add("gaggia");
  if (/la ?marzocco|\blm\b|linea|micra|\bgs ?3\b/.test(t)) out.add("lamarzocco");
  if (/rancilio|silvia/.test(t)) out.add("rancilio");
  if (/specialista|\bec ?9\d\d|\b9 series/.test(t)) out.add("delonghi-specialista");
  else if (/\bdedica\b|\bec ?0?6[89]\d|\bec ?885/.test(t) || (/delonghi/.test(t) && /(?:3|three)[ -]?ears?/.test(t))) out.add("delonghi-51");
  else if (/delonghi/.test(t)) out.add("foreign"); // two-ear De'Longhi: not a mount we list
  if (FOREIGN.test(t)) out.add("foreign");
  return out;
}

/** Does this text name the mount we need ("match"), only other mounts ("other"), or no mount ("silent")? */
export function mountIn(text: string, want: PortafilterFamily): "match" | "other" | "silent" {
  const found = mountsIn(text);
  if (!found.size) return "silent";
  return found.has(want) ? "match" : "other";
}

/**
 * Best guess for a machine we don't recognise, from its brand and basket size. Always shown as an
 * assumption ("check before ordering"); undefined when the brand makes several mounts.
 */
export function guessMount(brand: string, model: string, size: BasketSize): PortafilterFamily | undefined {
  const b = `${brand} ${model}`.toLowerCase().replace(/[’']/g, "").replace(/de ?longhi/g, "delonghi");
  if (/profitec/.test(b)) return /\b(?:go|move|pro ?300)\b/.test(b) ? "profitec-go" : size === 58 ? "e61" : undefined;
  if (/rocket|\becm\b|quick ?mill|expobar|vibiemme|\bizzo\b|diletta|bellezza|lelit/.test(b)) return size === 58 ? "e61" : undefined;
  if (/breville|\bsage\b/.test(b)) return size === 54 ? "breville-54" : size === 58 ? "breville-58" : undefined;
  if (/gaggia/.test(b)) return size === 58 ? "gaggia" : undefined;
  if (/rancilio/.test(b)) return size === 58 ? "rancilio" : undefined;
  if (/la ?marzocco/.test(b)) return size === 58 ? "lamarzocco" : undefined;
  if (/delonghi/.test(b)) return size !== 51 ? undefined : /specialista|\bec ?9\d\d/.test(b) ? "delonghi-specialista" : /\bdedica\b|\bec ?6[89]\d|\bec ?885/.test(b) ? "delonghi-51" : undefined;
  return undefined;
}
