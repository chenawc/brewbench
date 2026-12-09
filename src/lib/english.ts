/**
 * Keeping store text in English. Some stores that ship to the US are based in Hong Kong, Taiwan or
 * Japan and write their listings in Chinese or Japanese (option "顏色 = 黑色", seller "緣月咖啡").
 * We translate the common words, drop the rest, and treat such stores as overseas (see market.ts).
 * Shared by the browser and the server, so relative imports only.
 */

/** Letters from scripts other than Latin: Chinese, Japanese, Korean, Thai, Cyrillic, Arabic, Hebrew. */
const FOREIGN_LETTERS = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Script=Thai}\p{Script=Cyrillic}\p{Script=Arabic}\p{Script=Hebrew}]/u;
const FOREIGN_RUN = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Script=Thai}\p{Script=Cyrillic}\p{Script=Arabic}\p{Script=Hebrew}ー・]+/gu;
// CJK brackets and full-width punctuation, which outlive the words they wrapped: 【】「」（）　，
const CJK_PUNCT = /[　-〿！-／：-＠［-｀｛-･]/g;

export function hasForeignScript(text: string | undefined): boolean {
  return !!text && FOREIGN_LETTERS.test(text);
}

// Whole option names and values seen in stores' listings, longest first where one contains another.
const GLOSSARY: [RegExp, string][] = [
  [/^電源\s*\/?\s*插頭$|^電源$|^插頭$|^電圧$|^プラグ$/, "Power"],
  [/^顏色$|^颜色$|^色$|^カラー$|^색상$/, "Color"],
  [/^尺寸$|^尺碼$|^規格$|^サイズ$|^크기$/, "Size"],
  [/^容量$/, "Capacity"],
  [/^款式$|^樣式$|^スタイル$/, "Style"],
  [/^材質$|^素材$/, "Material"],
  [/^米白色?$|^奶白色?$/, "Off-white"],
  [/^黑色?$|^ブラック$|^黒$/, "Black"],
  [/^白色?$|^ホワイト$/, "White"],
  [/^銀色?$|^シルバー$/, "Silver"],
  [/^灰色?$|^グレー$/, "Gray"],
  [/^紅色?$|^红色?$|^レッド$/, "Red"],
  [/^藍色?$|^蓝色?$|^ブルー$/, "Blue"],
  [/^綠色?$|^绿色?$|^グリーン$/, "Green"],
  [/^粉色?$|^粉紅色?$|^ピンク$/, "Pink"],
  [/^金色?$|^ゴールド$/, "Gold"],
  [/^棕色?$|^咖啡色$|^ブラウン$/, "Brown"],
  [/^木色?$|^ウッド$/, "Wood"],
  [/^香港$/, "Hong Kong"],
  [/^台灣$|^台湾$/, "Taiwan"],
  [/^日本$/, "Japan"],
  [/^美國$|^美国$/, "US"],
];

const tidy = (s: string) =>
  s
    .replace(/\(\s*\)|\[\s*\]/g, "")
    .replace(/\s*([/|,·-])\s*(?=[/|,·-]|$)/g, "")
    .replace(/^\s*[/|,·-]\s*/, "")
    .replace(/\s+/g, " ")
    .trim();

/**
 * The English in a piece of store text: unchanged when it has none of those scripts; otherwise each
 * known word translated and the rest dropped ("White 白" → "White", "香港 220-240V" → "Hong Kong 220-240V").
 * Undefined when nothing English is left.
 */
export function english(text: string | undefined): string | undefined {
  if (text === undefined || !hasForeignScript(text)) return text;
  const whole = GLOSSARY.find(([re]) => re.test(text.trim()));
  if (whole) return whole[1];
  const out = text
    .replace(CJK_PUNCT, " ")
    .replace(FOREIGN_RUN, (run) => {
      const hit = GLOSSARY.find(([re]) => re.test(run.trim()));
      return hit ? ` ${hit[1]} ` : " ";
    });
  const clean = tidy(out);
  if (!clean) return undefined;
  // "White 白" → "White White": say it once.
  return clean.replace(/\b(\w+)( \1\b)+/gi, "$1");
}

/** An option's name in English, guessing from its values when the name itself is untranslatable. */
export function optionName(name: string, values: string[] = []): string {
  const e = english(name);
  if (e) return e;
  if (values.some((v) => /\d\s*v\b|volt|hz\b|plug/i.test(v))) return "Power";
  if (values.some((v) => /\d\s*(mm|ml|oz|g)\b/i.test(v))) return "Size";
  return "Option";
}

/** A store's name in English, or its web address when the name has no English in it. */
export function sellerName(name: string | undefined, url?: string): string | undefined {
  const e = english(name);
  if (e || !name) return e;
  try {
    return url ? new URL(url).hostname.replace(/^www\./, "") : undefined;
  } catch {
    return undefined;
  }
}
