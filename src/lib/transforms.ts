/**
 * Pure text transforms. Each takes a string and returns a new string, with no
 * DOM access, so they can be unit tested and reused anywhere.
 */

/* ------------------------------------------------------------------ */
/* Tokenizing                                                          */
/* ------------------------------------------------------------------ */

/** A word: letters, combining marks and digits, joined by inner apostrophes (don't, rock'n'roll). */
const WORD = /[\p{L}\p{M}\p{N}]+(?:['’][\p{L}\p{M}\p{N}]+)*/gu;

/** URLs, email addresses and bare domains, which casing should never touch. */
const PROTECTED =
  /(?:https?:\/\/|www\.)\S+|[\p{L}\p{N}._%+-]+@[\p{L}\p{N}.-]+\.\p{L}{2,}|(?<![\p{L}\p{N}.@])[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)*\.(?:com|org|net|io|dev|app|co|edu|gov|ai|me|uk|us|ca|info|xyz)(?![\p{L}\p{N}])(?:\/\S*)?/giu;

/** Abbreviations whose trailing period does not end a sentence. */
const NON_TERMINAL_ABBREVIATION = /(?<![\p{L}])(?:e\.g|i\.e|vs|cf)\.[\s"'”’)\]]*$/iu;

interface Token {
  /** The word itself. */
  word: string;
  /** Text between the previous word (or start of input) and this word. */
  gap: string;
  start: number;
  /** True when the word is inside a URL, email address or domain. */
  isProtected: boolean;
}

function protectedRanges(text: string): Array<[number, number]> {
  const ranges: Array<[number, number]> = [];
  for (const match of text.matchAll(PROTECTED)) {
    // Trailing punctuation belongs to the sentence, not the URL.
    const trimmed = match[0].replace(/[.,!?;:)\]"'”’]+$/u, "");
    ranges.push([match.index, match.index + trimmed.length]);
  }
  return ranges;
}

function tokenize(text: string): { tokens: Token[]; tail: string } {
  const ranges = protectedRanges(text);
  const tokens: Token[] = [];
  let last = 0;
  for (const match of text.matchAll(WORD)) {
    const start = match.index;
    tokens.push({
      word: match[0],
      gap: text.slice(last, start),
      start,
      isProtected: ranges.some(([a, b]) => start >= a && start < b),
    });
    last = start + match[0].length;
  }
  return { tokens, tail: text.slice(last) };
}

function rebuild(
  tokens: Token[],
  tail: string,
  map: (token: Token, i: number) => string,
): string {
  let out = "";
  tokens.forEach((token, i) => {
    out += token.gap + (token.isProtected ? token.word : map(token, i));
  });
  return out + tail;
}

/* ------------------------------------------------------------------ */
/* Word helpers                                                        */
/* ------------------------------------------------------------------ */

function upperFirst(word: string): string {
  const [first = "", ...rest] = Array.from(word);
  return first.toUpperCase() + rest.join("");
}

/** NASA, iPhone, JavaScript: words with a capital after the first letter. */
function hasInnerCapital(word: string): boolean {
  return /\p{Lu}/u.test(Array.from(word).slice(1).join(""));
}

/** True when most letters are uppercase, i.e. the text is shouting. */
function isMostlyUppercase(text: string): boolean {
  const upper = text.match(/\p{Lu}/gu)?.length ?? 0;
  const lower = text.match(/\p{Ll}/gu)?.length ?? 0;
  return upper + lower > 0 && upper / (upper + lower) > 0.6;
}

/**
 * Lowercase a word unless it looks like an acronym or brand name that should
 * keep its capitals. When the whole text is in caps, nothing is preserved.
 */
function makeNormalizer(text: string): (word: string) => string {
  const shouting = isMostlyUppercase(text);
  return (word) => (!shouting && hasInnerCapital(word) ? word : word.toLowerCase());
}

const PRONOUN_I = /^i(?:['’](?:m|ve|ll|d))?$/i;

/** Does this token start a new sentence (or a new line)? */
function startsSentence(text: string, tokens: Token[], i: number): boolean {
  if (i === 0) return true;
  const { gap, start } = tokens[i];
  if (gap.includes("\n")) return true;
  if (!/[.!?…]["'”’)\]]*\s/u.test(gap)) return false;
  return !NON_TERMINAL_ABBREVIATION.test(text.slice(0, start));
}

/** Is this token glued to the previous word by something other than whitespace or a hyphen (file.name, a/b)? */
function isGlued(token: Token, i: number): boolean {
  return i > 0 && token.gap.length > 0 && !/[\s\-‐‑–—/("“‘[]/u.test(token.gap);
}

/* ------------------------------------------------------------------ */
/* Case transforms                                                     */
/* ------------------------------------------------------------------ */

export function lowerCase(text: string): string {
  return text.toLowerCase();
}

export function upperCase(text: string): string {
  return text.toUpperCase();
}

/**
 * Capitalize the first word of each sentence and line. Everything else is
 * lowercased, except the pronoun "I" and acronyms like NASA (unless the
 * whole text is in caps). Proper nouns like "Paris" can't be detected and
 * are lowercased.
 */
export function sentenceCase(text: string): string {
  const normalize = makeNormalizer(text);
  const { tokens, tail } = tokenize(text);
  return rebuild(tokens, tail, (token, i) => {
    const word = normalize(token.word);
    if (PRONOUN_I.test(word) || startsSentence(text, tokens, i)) return upperFirst(word);
    return word;
  });
}

/** Capitalize The First Letter Of Every Word. Acronyms keep their capitals. */
export function capitalizedCase(text: string): string {
  const normalize = makeNormalizer(text);
  const { tokens, tail } = tokenize(text);
  return rebuild(tokens, tail, (token, i) => {
    const word = normalize(token.word);
    return isGlued(token, i) ? word : upperFirst(word);
  });
}

/** Short words left lowercase in titles unless they are first or last. */
const TITLE_SMALL_WORDS = new Set([
  "a", "an", "and", "as", "at", "but", "by", "en", "for", "from", "if", "in",
  "into", "nor", "of", "off", "on", "onto", "or", "per", "the", "to", "v",
  "via", "vs", "with",
]);

/**
 * Title Case: capitalize every word except short articles, conjunctions and
 * prepositions. The first and last word of each line, and words after a
 * colon, dash or sentence end, are always capitalized.
 */
export function titleCase(text: string): string {
  const normalize = makeNormalizer(text);
  const { tokens, tail } = tokenize(text);

  const isFirst = (i: number) =>
    startsSentence(text, tokens, i) || /[:—–]\s*$|\s-\s*$/u.test(tokens[i].gap);
  const isLast = (i: number) => {
    const after = i + 1 < tokens.length ? tokens[i + 1].gap : tail;
    return i === tokens.length - 1 || /[\n.!?:;—–…]|\s-\s/u.test(after);
  };

  return rebuild(tokens, tail, (token, i) => {
    const word = normalize(token.word);
    if (isGlued(token, i)) return word;
    if (TITLE_SMALL_WORDS.has(word) && !isFirst(i) && !isLast(i)) return word;
    return upperFirst(word);
  });
}

/** aLtErNaTiNg cAsE, counting letters only so spaces don't break the pattern. */
export function alternatingCase(text: string): string {
  let letterIndex = 0;
  return Array.from(text)
    .map((char) => {
      if (!/\p{L}/u.test(char)) return char;
      return letterIndex++ % 2 === 0 ? char.toLowerCase() : char.toUpperCase();
    })
    .join("");
}

/* ------------------------------------------------------------------ */
/* Clean-up transforms                                                 */
/* ------------------------------------------------------------------ */

/** Join all lines into one, leaving a single space where each break was. */
export function removeLineBreaks(text: string): string {
  return text.replace(/[ \t]*(?:\r?\n|\r)+[ \t]*/g, " ").trim();
}

/** Collapse runs of spaces and tabs, and trim each line. Line breaks are kept. */
export function removeExtraSpaces(text: string): string {
  return text
    .split(/\r?\n/)
    .map((line) => line.replace(/[ \t ]+/g, " ").trim())
    .join("\n");
}

/** Replace hyphens with spaces: "well-known-fact" → "well known fact". */
export function removeDashes(text: string): string {
  return text.replace(/[ \t]*[-‐‑]+[ \t]*/g, " ");
}

/** Letters that don't decompose into a base letter plus an accent. */
const SPECIAL_LETTERS: Record<string, string> = {
  ß: "ss", ẞ: "SS", æ: "ae", Æ: "AE", œ: "oe", Œ: "OE", ø: "o", Ø: "O",
  ł: "l", Ł: "L", đ: "d", Đ: "D", ð: "d", Ð: "D", þ: "th", Þ: "TH", ı: "i",
};

/**
 * "Crème brûlée" → "Creme brulee". Only Latin, Greek and Cyrillic accents are
 * removed, so marks that are part of other scripts (Hindi, Thai…) survive.
 */
export function removeAccents(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .normalize("NFC")
    .replace(/[ßẞæÆœŒøØłŁđĐðÐþÞı]/g, (ch) => SPECIAL_LETTERS[ch]);
}

/** Straight quotes to curly: "it's" → “it’s”. */
export function smartQuotes(text: string): string {
  const opensAfter = /[\s([{<—–-]/u;
  return Array.from(text)
    .map((char, i, chars) => {
      if (char !== '"' && char !== "'") return char;
      const prev = chars[i - 1];
      const opening = prev === undefined || opensAfter.test(prev);
      if (char === '"') return opening ? "“" : "”";
      // '90s and rock 'n' roll start with an apostrophe, not an opening quote.
      const next = chars[i + 1] ?? "";
      return opening && !/\p{N}/u.test(next) ? "‘" : "’";
    })
    .join("");
}

/** Curly quotes and primes to straight: “it’s” → "it's". */
export function straightQuotes(text: string): string {
  return text.replace(/[‘’‚‛′`´]/g, "'").replace(/[“”„‟″«»]/g, '"');
}

/** Trim spaces and tabs from the start and end of every line. */
export function trimLines(text: string): string {
  return text.replace(/^[ \t ]+|[ \t ]+$/gm, "");
}

/** Delete lines that are empty or only whitespace. */
export function removeEmptyLines(text: string): string {
  return text
    .split("\n")
    .filter((line) => line.trim() !== "")
    .join("\n");
}

/** Reduce runs of blank lines to a single blank line between paragraphs. */
export function collapseBlankLines(text: string): string {
  return text.replace(/\n(?:[ \t]*\n){2,}/g, "\n\n");
}

const HTML_ENTITIES: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", mdash: "—",
  ndash: "–", hellip: "…", lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”",
  copy: "©", reg: "®", trade: "™", bull: "•", middot: "·", deg: "°", euro: "€",
  pound: "£", yen: "¥", cent: "¢", times: "×", divide: "÷",
};

function decodeEntities(text: string): string {
  return text.replace(/&(#\d+|#x[\da-f]+|[a-z]+);/gi, (match, code: string) => {
    if (code[0] === "#") {
      const n = code[1].toLowerCase() === "x" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : match;
    }
    return HTML_ENTITIES[code.toLowerCase()] ?? match;
  });
}

/** Remove HTML tags and decode entities, keeping line breaks between blocks. */
export function stripHtml(text: string): string {
  const stripped = text
    .replace(/<(script|style)\b[\s\S]*?<\/\1\s*>/gi, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(?:p|div|li|h[1-6]|tr|blockquote|pre|section|article|header|footer|ul|ol|table)\s*>/gi, "\n")
    .replace(/<\/?[a-z][^>]*>/gi, "");
  return decodeEntities(stripped)
    .replace(/[ \t]+$/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Remove Markdown syntax, keeping the readable text. */
export function stripMarkdown(text: string): string {
  return text
    .replace(/^[ \t]*(?:```|~~~).*$/gm, "")
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/^[ \t]{0,3}#{1,6}[ \t]+/gm, "")
    .replace(/^[ \t]{0,3}>[ \t]?/gm, "")
    .replace(/^[ \t]{0,3}([-*_])(?:[ \t]*\1){2,}[ \t]*$/gm, "")
    .replace(/^([ \t]*)[-*+][ \t]+(?:\[[ xX]\][ \t]+)?/gm, "$1")
    .replace(/(\*\*|__)(?=\S)(.+?)(?<=\S)\1/g, "$2")
    .replace(/(?<![\p{L}\p{N}*_])([*_])(?=\S)(.+?)(?<=\S)\1(?![\p{L}\p{N}*_])/gu, "$2")
    .replace(/~~(.+?)~~/g, "$1")
    .replace(/`([^`\n]+)`/g, "$1")
    .replace(/\n{3,}/g, "\n\n");
}

/* ------------------------------------------------------------------ */
/* Code case                                                           */
/* ------------------------------------------------------------------ */

/** Split one line into words, understanding spaces, punctuation and existing camelCase. */
function identifierWords(line: string): string[] {
  return removeAccents(line)
    .replace(/['’]/g, "")
    .replace(/(\p{Lu})(\p{Lu}\p{Ll})/gu, "$1 $2") // XMLHttp → XML Http
    .replace(/([\p{Ll}\p{N}])(\p{Lu})/gu, "$1 $2") // fooBar → foo Bar
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .map((w) => w.toLowerCase());
}

/** Apply an identifier style to each line separately, so lists convert line by line. */
function perLine(text: string, join: (words: string[]) => string): string {
  return text
    .split("\n")
    .map((line) => {
      const words = identifierWords(line);
      return words.length ? join(words) : line.trim();
    })
    .join("\n");
}

export const camelCase = (text: string) =>
  perLine(text, (w) => w[0] + w.slice(1).map(upperFirst).join(""));
export const pascalCase = (text: string) => perLine(text, (w) => w.map(upperFirst).join(""));
export const snakeCase = (text: string) => perLine(text, (w) => w.join("_"));
export const kebabCase = (text: string) => perLine(text, (w) => w.join("-"));
export const constantCase = (text: string) =>
  perLine(text, (w) => w.join("_").toUpperCase());

/** Turn text into a single URL slug: "Café crème — 2024!" → "cafe-creme-2024". */
export function slugify(text: string): string {
  return removeAccents(text)
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "");
}

/* ------------------------------------------------------------------ */
/* Line tools                                                          */
/* ------------------------------------------------------------------ */

/** Run fn over the lines, keeping a trailing line break if there was one. */
function mapLines(text: string, fn: (lines: string[]) => string[]): string {
  const trailing = text.endsWith("\n");
  const body = trailing ? text.slice(0, -1) : text;
  if (body === "") return text;
  return fn(body.split("\n")).join("\n") + (trailing ? "\n" : "");
}

const isBlank = (line: string) => line.trim() === "";
const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

/** Sort lines A→Z (or Z→A), naturally (item 2 before item 10). Blank lines go last. */
export function sortLines(text: string, descending = false): string {
  return mapLines(text, (lines) => {
    const filled = lines.filter((l) => !isBlank(l)).sort(collator.compare);
    if (descending) filled.reverse();
    return [...filled, ...lines.filter(isBlank)];
  });
}

export function reverseLines(text: string): string {
  return mapLines(text, (lines) => lines.reverse());
}

/** Remove repeated lines, keeping the first. Blank lines are left alone. */
export function removeDuplicateLines(text: string): string {
  return mapLines(text, (lines) => {
    const seen = new Set<string>();
    return lines.filter((line) => {
      if (isBlank(line)) return true;
      if (seen.has(line)) return false;
      seen.add(line);
      return true;
    });
  });
}

export function shuffleLines(text: string, random: () => number = Math.random): string {
  return mapLines(text, (lines) => {
    for (let i = lines.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [lines[i], lines[j]] = [lines[j], lines[i]];
    }
    return lines;
  });
}

/** Number each non-blank line: "1. ", "2. "… */
export function numberLines(text: string): string {
  let n = 0;
  return mapLines(text, (lines) => lines.map((line) => (isBlank(line) ? line : `${++n}. ${line}`)));
}

/** Add text before and/or after each non-blank line. */
export function wrapLines(text: string, prefix: string, suffix: string): string {
  return mapLines(text, (lines) =>
    lines.map((line) => (isBlank(line) ? line : prefix + line + suffix)),
  );
}

/* ------------------------------------------------------------------ */
/* Registry used by the UI                                             */
/* ------------------------------------------------------------------ */

export type TransformGroup = "case" | "code" | "cleanup" | "lines";

export interface Transform {
  id: string;
  label: string;
  description: string;
  group: TransformGroup;
  /** "lines": when applied to a selection, the selection is widened to whole lines. */
  scope?: "lines";
  apply: (text: string) => string;
}

/** shortTitle is used where space is tight, such as the mobile toolbar. */
export const transformGroups: Array<{ id: TransformGroup; title: string; shortTitle: string }> = [
  { id: "case", title: "Change case", shortTitle: "Case" },
  { id: "code", title: "Code case", shortTitle: "Code" },
  { id: "cleanup", title: "Clean up", shortTitle: "Clean up" },
  { id: "lines", title: "Lines", shortTitle: "Lines" },
];

export const transforms: Transform[] = [
  { id: "sentence", group: "case", label: "Sentence case", description: "Capitalize the first word of each sentence", apply: sentenceCase },
  { id: "lower", group: "case", label: "lower case", description: "Make every letter lowercase", apply: lowerCase },
  { id: "upper", group: "case", label: "UPPER CASE", description: "Make every letter uppercase", apply: upperCase },
  { id: "capitalized", group: "case", label: "Capitalized Case", description: "Capitalize every word", apply: capitalizedCase },
  { id: "title", group: "case", label: "Title Case", description: "Capitalize every word except short ones like “of” and “the”", apply: titleCase },
  { id: "alternating", group: "case", label: "aLtErNaTiNg cAsE", description: "Alternate lowercase and uppercase letters", apply: alternatingCase },

  { id: "camel", group: "code", label: "camelCase", description: "Join words, capitalizing all but the first (one per line)", apply: camelCase },
  { id: "pascal", group: "code", label: "PascalCase", description: "Join words, capitalizing each (one per line)", apply: pascalCase },
  { id: "snake", group: "code", label: "snake_case", description: "Lowercase words joined with underscores (one per line)", apply: snakeCase },
  { id: "kebab", group: "code", label: "kebab-case", description: "Lowercase words joined with dashes (one per line)", apply: kebabCase },
  { id: "constant", group: "code", label: "CONSTANT_CASE", description: "Uppercase words joined with underscores (one per line)", apply: constantCase },
  { id: "slug", group: "code", label: "URL slug", description: "Turn all the text into one URL-friendly slug, removing accents and punctuation", apply: slugify },

  { id: "remove-breaks", group: "cleanup", label: "Remove line breaks", description: "Join all lines into one", apply: removeLineBreaks },
  { id: "remove-spaces", group: "cleanup", label: "Remove extra spaces", description: "Collapse repeated spaces and trim each line, keeping line breaks", apply: removeExtraSpaces },
  { id: "trim-lines", group: "cleanup", label: "Trim lines", description: "Remove spaces at the start and end of each line", scope: "lines", apply: trimLines },
  { id: "remove-empty", group: "cleanup", label: "Remove empty lines", description: "Delete blank lines", scope: "lines", apply: removeEmptyLines },
  { id: "collapse-blank", group: "cleanup", label: "Collapse blank lines", description: "Keep at most one blank line between paragraphs", scope: "lines", apply: collapseBlankLines },
  { id: "remove-dashes", group: "cleanup", label: "Remove dashes", description: "Replace hyphens with spaces", apply: removeDashes },
  { id: "remove-accents", group: "cleanup", label: "Remove accents", description: "Turn é into e, ß into ss, and so on", apply: removeAccents },
  { id: "smart-quotes", group: "cleanup", label: "“Smart quotes”", description: "Turn straight quotes into curly ones", apply: smartQuotes },
  { id: "straight-quotes", group: "cleanup", label: "\"Straight quotes\"", description: "Turn curly quotes into straight ones", apply: straightQuotes },
  { id: "strip-html", group: "cleanup", label: "Strip HTML", description: "Remove HTML tags and decode entities like &amp;", apply: stripHtml },
  { id: "strip-markdown", group: "cleanup", label: "Strip Markdown", description: "Remove Markdown formatting like **bold**, # headings and links", apply: stripMarkdown },

  { id: "sort-asc", group: "lines", label: "Sort A → Z", description: "Sort lines alphabetically, with numbers in natural order", scope: "lines", apply: (t) => sortLines(t) },
  { id: "sort-desc", group: "lines", label: "Sort Z → A", description: "Sort lines in reverse alphabetical order", scope: "lines", apply: (t) => sortLines(t, true) },
  { id: "reverse", group: "lines", label: "Reverse", description: "Reverse the order of lines", scope: "lines", apply: reverseLines },
  { id: "dedupe", group: "lines", label: "Remove duplicates", description: "Remove repeated lines, keeping the first", scope: "lines", apply: removeDuplicateLines },
  { id: "shuffle", group: "lines", label: "Shuffle", description: "Put lines in random order", scope: "lines", apply: (t) => shuffleLines(t) },
  { id: "number", group: "lines", label: "Number lines", description: "Add 1. 2. 3. before each line", scope: "lines", apply: numberLines },
];

export const transformsById = new Map(transforms.map((t) => [t.id, t]));
