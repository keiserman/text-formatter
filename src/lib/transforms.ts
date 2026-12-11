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

/** Turn text into a URL slug: "Café crème — 2024!" → "cafe-creme-2024". */
export function slugify(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "");
}

/** Replace hyphens with spaces: "well-known-fact" → "well known fact". */
export function removeDashes(text: string): string {
  return text.replace(/[ \t]*[-‐‑]+[ \t]*/g, " ");
}

/* ------------------------------------------------------------------ */
/* Registry used by the UI                                             */
/* ------------------------------------------------------------------ */

export interface Transform {
  id: string;
  label: string;
  description: string;
  group: "case" | "cleanup";
  apply: (text: string) => string;
}

export const transforms: Transform[] = [
  { id: "sentence", group: "case", label: "Sentence case", description: "Capitalize the first word of each sentence", apply: sentenceCase },
  { id: "lower", group: "case", label: "lower case", description: "Make every letter lowercase", apply: lowerCase },
  { id: "upper", group: "case", label: "UPPER CASE", description: "Make every letter uppercase", apply: upperCase },
  { id: "capitalized", group: "case", label: "Capitalized Case", description: "Capitalize every word", apply: capitalizedCase },
  { id: "title", group: "case", label: "Title Case", description: "Capitalize every word except short ones like “of” and “the”", apply: titleCase },
  { id: "alternating", group: "case", label: "aLtErNaTiNg cAsE", description: "Alternate lowercase and uppercase letters", apply: alternatingCase },
  { id: "remove-breaks", group: "cleanup", label: "Remove line breaks", description: "Join all lines into one", apply: removeLineBreaks },
  { id: "remove-spaces", group: "cleanup", label: "Remove extra spaces", description: "Collapse repeated spaces and trim each line, keeping line breaks", apply: removeExtraSpaces },
  { id: "remove-dashes", group: "cleanup", label: "Remove dashes", description: "Replace hyphens with spaces", apply: removeDashes },
  { id: "slug", group: "cleanup", label: "URL slug (add dashes)", description: "Lowercase, remove punctuation and accents, and join words with dashes", apply: slugify },
];

export const transformsById = new Map(transforms.map((t) => [t.id, t]));
