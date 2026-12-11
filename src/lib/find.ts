export interface FindOptions {
  matchCase: boolean;
  wholeWord: boolean;
  /** Treat the query as a regular expression. */
  regex: boolean;
}

export type Pattern =
  | { ok: true; regex: RegExp }
  | { ok: false; error: string };

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Build a global RegExp for a search. Returns null for an empty query, or an
 * error message when a regex is invalid or would match empty text.
 */
export function buildPattern(query: string, options: FindOptions): Pattern | null {
  if (query === "") return null;
  const source = options.regex ? query : escapeRegExp(query);
  const flags = "g" + (options.matchCase ? "" : "i");

  let regex: RegExp | undefined;
  let error = "";
  // Prefer Unicode mode so whole-word matching understands accented letters.
  // Some regexes written without it are invalid in it, so fall back.
  const attempts: Array<[string, string]> = [
    [options.wholeWord ? `(?<![\\p{L}\\p{N}_])(?:${source})(?![\\p{L}\\p{N}_])` : source, flags + "u"],
    [options.wholeWord ? `\\b(?:${source})\\b` : source, flags],
  ];
  for (const [src, f] of attempts) {
    try {
      regex = new RegExp(src, f);
      break;
    } catch (e) {
      error ||= e instanceof Error ? e.message : String(e);
    }
  }
  if (!regex) return { ok: false, error: friendlyError(error) };
  if (new RegExp(regex.source, regex.flags.replace("g", "")).test("")) {
    return { ok: false, error: "This pattern matches empty text. Make it more specific." };
  }
  return { ok: true, regex };
}

function friendlyError(message: string): string {
  // "Invalid regular expression: /(/: Unterminated group" → "Unterminated group"
  const reason = message.split(": ").at(-1) ?? message;
  return `Invalid pattern: ${reason.charAt(0).toLowerCase()}${reason.slice(1)}`;
}

/** Start and end offsets of every match. */
export function findMatches(text: string, regex: RegExp): Array<[number, number]> {
  regex.lastIndex = 0;
  const matches: Array<[number, number]> = [];
  for (let m = regex.exec(text); m; m = regex.exec(text)) {
    matches.push([m.index, m.index + m[0].length]);
  }
  regex.lastIndex = 0;
  return matches;
}

export function countMatches(text: string, regex: RegExp): number {
  regex.lastIndex = 0;
  let count = 0;
  while (regex.exec(text)) count++;
  regex.lastIndex = 0;
  return count;
}

/**
 * Replace every match. In regex mode the replacement may use $1, $&, etc.;
 * otherwise it is inserted literally.
 */
export function replaceAll(
  text: string,
  regex: RegExp,
  replacement: string,
  options: Pick<FindOptions, "regex">,
): { text: string; count: number } {
  const count = countMatches(text, regex);
  const literal = options.regex ? replacement : replacement.replace(/\$/g, "$$$$");
  return { text: text.replace(regex, literal), count };
}
