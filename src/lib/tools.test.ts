import { describe, expect, it } from "vitest";
import {
  camelCase,
  collapseBlankLines,
  constantCase,
  kebabCase,
  numberLines,
  pascalCase,
  removeAccents,
  removeDuplicateLines,
  removeEmptyLines,
  reverseLines,
  shuffleLines,
  slugify,
  smartQuotes,
  snakeCase,
  sortLines,
  straightQuotes,
  stripHtml,
  stripMarkdown,
  trimLines,
  wrapLines,
} from "./transforms";
import { buildPattern, countMatches, findMatches, replaceAll, type FindOptions } from "./find";

describe("code case", () => {
  it("converts plain words", () => {
    expect(camelCase("hello big world")).toBe("helloBigWorld");
    expect(pascalCase("hello big world")).toBe("HelloBigWorld");
    expect(snakeCase("hello big world")).toBe("hello_big_world");
    expect(kebabCase("hello big world")).toBe("hello-big-world");
    expect(constantCase("hello big world")).toBe("HELLO_BIG_WORLD");
  });

  it("converts between existing styles", () => {
    expect(snakeCase("XMLHttpRequest")).toBe("xml_http_request");
    expect(camelCase("user_id-value")).toBe("userIdValue");
    expect(kebabCase("version2Update")).toBe("version2-update");
    expect(camelCase("MAX_RETRY_COUNT")).toBe("maxRetryCount");
  });

  it("converts each line separately and drops accents and apostrophes", () => {
    expect(camelCase("first name\n\nCafé owner's ID")).toBe("firstName\n\ncafeOwnersId");
  });
});

describe("removeAccents", () => {
  it("removes Latin accents and expands special letters", () => {
    expect(removeAccents("Crème brûlée, Straße, Ærø, Łódź")).toBe("Creme brulee, Strasse, AEro, Lodz");
  });

  it("leaves non-Latin marks alone", () => {
    expect(removeAccents("नमस्ते")).toBe("नमस्ते");
  });

  it("is used by slugs", () => {
    expect(slugify("Straße & Æble")).toBe("strasse-aeble");
  });
});

describe("quotes", () => {
  it("curls quotes and apostrophes", () => {
    expect(smartQuotes(`She said "it's fine" ('mostly') in the '90s.`)).toBe(
      "She said “it’s fine” (‘mostly’) in the ’90s.",
    );
  });

  it("straightens curly quotes", () => {
    expect(straightQuotes("“it’s” ‘ok’")).toBe(`"it's" 'ok'`);
  });
});

describe("line cleanup", () => {
  it("trims lines", () => {
    expect(trimLines("  a  \n\tb\t\n c")).toBe("a\nb\nc");
  });

  it("removes empty lines", () => {
    expect(removeEmptyLines("a\n\n  \nb\n")).toBe("a\nb");
  });

  it("collapses runs of blank lines", () => {
    expect(collapseBlankLines("a\n\n\n\nb\n \n\t\nc\n\nd")).toBe("a\n\nb\n\nc\n\nd");
  });
});

describe("stripHtml", () => {
  it("removes tags and keeps block breaks", () => {
    expect(
      stripHtml('<h1>Title</h1><p>Hello&nbsp;<b>world</b> &amp; friends</p><script>alert(1)</script><p>Line<br>two</p>'),
    ).toBe("Title\nHello world & friends\nLine\ntwo");
  });

  it("decodes numeric entities and leaves plain comparisons alone", () => {
    expect(stripHtml("5 &lt; 6 &#8212; &#x1F600; a < b")).toBe("5 < 6 — 😀 a < b");
  });

  it("does not double-decode", () => {
    expect(stripHtml("&amp;lt;")).toBe("&lt;");
  });
});

describe("stripMarkdown", () => {
  it("removes common syntax", () => {
    const md = [
      "# Heading",
      "",
      "Some **bold**, _italic_ and `code` with a [link](https://x.com).",
      "",
      "> quoted",
      "",
      "- item one",
      "* [x] done",
      "",
      "---",
      "![alt text](img.png)",
      "```js",
      "const a = 1;",
      "```",
    ].join("\n");
    expect(stripMarkdown(md)).toBe(
      [
        "Heading",
        "",
        "Some bold, italic and code with a link.",
        "",
        "quoted",
        "",
        "item one",
        "done",
        "",
        "",
        "alt text",
        "",
        "const a = 1;",
        "",
      ].join("\n").replace(/\n{3,}/g, "\n\n"),
    );
  });

  it("leaves snake_case and multiplication alone", () => {
    expect(stripMarkdown("my_var_name and 2 * 3 * 4")).toBe("my_var_name and 2 * 3 * 4");
  });
});

describe("line tools", () => {
  it("sorts naturally, ignoring case, with blank lines last", () => {
    expect(sortLines("item 10\nbanana\n\nItem 2\napple\n")).toBe("apple\nbanana\nItem 2\nitem 10\n\n");
    expect(sortLines("a\nc\nb", true)).toBe("c\nb\na");
  });

  it("reverses lines", () => {
    expect(reverseLines("1\n2\n3")).toBe("3\n2\n1");
  });

  it("removes duplicates but keeps blank lines", () => {
    expect(removeDuplicateLines("a\nb\na\n\n\nb\nc")).toBe("a\nb\n\n\nc");
  });

  it("shuffles deterministically with a given random source", () => {
    const shuffled = shuffleLines("a\nb\nc\nd", () => 0);
    expect(shuffled.split("\n").sort()).toEqual(["a", "b", "c", "d"]);
    expect(shuffled).not.toBe("a\nb\nc\nd");
  });

  it("numbers non-blank lines", () => {
    expect(numberLines("a\n\nb")).toBe("1. a\n\n2. b");
  });

  it("wraps non-blank lines", () => {
    expect(wrapLines("a\n\nb\n", "- ", ";")).toBe("- a;\n\n- b;\n");
  });

  it("leaves empty text alone", () => {
    expect(sortLines("")).toBe("");
    expect(numberLines("\n")).toBe("\n");
  });
});

describe("find and replace", () => {
  const opts = (o: Partial<FindOptions> = {}): FindOptions => ({
    matchCase: false,
    wholeWord: false,
    regex: false,
    ...o,
  });

  const pattern = (q: string, o?: Partial<FindOptions>) => {
    const p = buildPattern(q, opts(o));
    if (!p?.ok) throw new Error("expected a valid pattern");
    return p.regex;
  };

  it("returns null for an empty query", () => {
    expect(buildPattern("", opts())).toBeNull();
  });

  it("matches literally and ignores case by default", () => {
    expect(countMatches("A.b a.B axb", pattern("a.b"))).toBe(2);
    expect(countMatches("A.b a.B", pattern("a.b", { matchCase: true }))).toBe(0);
  });

  it("matches whole words, including accented ones", () => {
    expect(countMatches("cat category bobcat cat.", pattern("cat", { wholeWord: true }))).toBe(2);
    expect(countMatches("éte été", pattern("été", { wholeWord: true }))).toBe(1);
  });

  it("supports regex with capture groups", () => {
    const re = pattern("(\\w+)@(\\w+)", { regex: true });
    expect(replaceAll("me@home you@work", re, "$2:$1", { regex: true })).toEqual({
      text: "home:me work:you",
      count: 2,
    });
  });

  it("inserts replacements literally outside regex mode", () => {
    expect(replaceAll("price", pattern("price"), "$1.00", { regex: false }).text).toBe("$1.00");
  });

  it("accepts regexes that are only valid without Unicode mode", () => {
    expect(countMatches("a-b", pattern("a\\-b", { regex: true }))).toBe(1);
  });

  it("returns match positions", () => {
    expect(findMatches("banana", pattern("an"))).toEqual([[1, 3], [3, 5]]);
    expect(findMatches("none", pattern("x"))).toEqual([]);
  });

  it("reports invalid and empty-matching patterns", () => {
    const bad = buildPattern("(", opts({ regex: true }));
    expect(bad?.ok).toBe(false);
    expect(bad && !bad.ok && bad.error).toMatch(/^Invalid pattern/);
    const empty = buildPattern("x*", opts({ regex: true }));
    expect(empty && !empty.ok && empty.error).toMatch(/empty text/);
  });
});
