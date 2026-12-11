import { describe, expect, it } from "vitest";
import {
  alternatingCase,
  capitalizedCase,
  lowerCase,
  removeDashes,
  removeExtraSpaces,
  removeLineBreaks,
  sentenceCase,
  slugify,
  titleCase,
  transforms,
  upperCase,
} from "./transforms";

describe("lowerCase / upperCase", () => {
  it("handles accented letters", () => {
    expect(lowerCase("ÉLAN Vital")).toBe("élan vital");
    expect(upperCase("élan vital")).toBe("ÉLAN VITAL");
  });
});

describe("sentenceCase", () => {
  it("capitalizes the start of each sentence", () => {
    expect(sentenceCase("hello There. how Are you? fine! ok")).toBe(
      "Hello there. How are you? Fine! Ok",
    );
  });

  it("treats all-caps words in mixed text as acronyms (known tradeoff)", () => {
    expect(sentenceCase("hello THERE friend")).toBe("Hello THERE friend");
  });

  it("keeps acronyms and the pronoun I", () => {
    expect(sentenceCase("i visited NASA today. i'm happy")).toBe(
      "I visited NASA today. I'm happy",
    );
  });

  it("does not capitalize inside URLs, emails or domains", () => {
    expect(sentenceCase("see example.com for more. email me@test.org now")).toBe(
      "See example.com for more. Email me@test.org now",
    );
    expect(sentenceCase("go to https://Foo.com/Bar. then stop")).toBe(
      "Go to https://Foo.com/Bar. Then stop",
    );
  });

  it("lowercases everything when the text is all caps", () => {
    expect(sentenceCase("THIS IS SHOUTING. STOP IT")).toBe("This is shouting. Stop it");
  });

  it("capitalizes each new line and after quotes", () => {
    expect(sentenceCase("first line\nsecond line\n\n\"quoted\" text")).toBe(
      "First line\nSecond line\n\n\"Quoted\" text",
    );
  });

  it("does not treat e.g. or i.e. as sentence ends", () => {
    expect(sentenceCase("fruit, e.g. apples, is good")).toBe("Fruit, e.g. apples, is good");
  });

  it("does not split decimals", () => {
    expect(sentenceCase("it costs 3.50 today")).toBe("It costs 3.50 today");
  });

  it("handles accented first letters", () => {
    expect(sentenceCase("élan is nice. ça va")).toBe("Élan is nice. Ça va");
  });
});

describe("capitalizedCase", () => {
  it("does not break apostrophes or accents", () => {
    expect(capitalizedCase("don't stop élan vital")).toBe("Don't Stop Élan Vital");
  });

  it("capitalizes hyphenated parts", () => {
    expect(capitalizedCase("a well-known fact")).toBe("A Well-Known Fact");
  });

  it("leaves file names and domains alone", () => {
    expect(capitalizedCase("open notes.txt on example.com")).toBe("Open Notes.txt On example.com");
  });
});

describe("titleCase", () => {
  it("lowercases small words in the middle", () => {
    expect(titleCase("the lord of the rings")).toBe("The Lord of the Rings");
  });

  it("capitalizes the first word of every line", () => {
    expect(titleCase("the end of the world\nthe sequel is a hit")).toBe(
      "The End of the World\nThe Sequel Is a Hit",
    );
  });

  it("always capitalizes the last word", () => {
    expect(titleCase("what are you looking for")).toBe("What Are You Looking For");
  });

  it("capitalizes after a colon", () => {
    expect(titleCase("star wars: a new hope")).toBe("Star Wars: A New Hope");
  });

  it("keeps acronyms", () => {
    expect(titleCase("a guide to NASA and the ISS")).toBe("A Guide to NASA and the ISS");
  });

  it("handles apostrophes", () => {
    expect(titleCase("don't look back in anger")).toBe("Don't Look Back in Anger");
  });
});

describe("alternatingCase", () => {
  it("alternates over letters only", () => {
    expect(alternatingCase("hi there friend")).toBe("hI tHeRe FrIeNd");
  });
});

describe("removeLineBreaks", () => {
  it("joins lines without leaving double spaces", () => {
    expect(removeLineBreaks("line one \nline two\n\nPara two\r\nend")).toBe(
      "line one line two Para two end",
    );
  });
});

describe("removeExtraSpaces", () => {
  it("collapses spaces but keeps paragraphs", () => {
    expect(removeExtraSpaces("Para  one. \n\n  Para two\thas   doubles. ")).toBe(
      "Para one.\n\nPara two has doubles.",
    );
  });
});

describe("slugify", () => {
  it("keeps accented letters as plain letters and trims dashes", () => {
    expect(slugify("  Café crème — 2024 édition! ")).toBe("cafe-creme-2024-edition");
  });

  it("drops apostrophes instead of splitting words", () => {
    expect(slugify("Don't Stop Me Now")).toBe("dont-stop-me-now");
  });
});

describe("removeDashes", () => {
  it("replaces hyphens with single spaces", () => {
    expect(removeDashes("well-known--fact - here")).toBe("well known fact here");
  });

  it("leaves em dashes alone", () => {
    expect(removeDashes("wait—what")).toBe("wait—what");
  });
});

describe("registry", () => {
  it("has unique ids and handles empty input", () => {
    expect(new Set(transforms.map((t) => t.id)).size).toBe(transforms.length);
    for (const t of transforms) expect(t.apply("")).toBe("");
  });
});
