# Text Formatter

A fast, accessible text formatter that runs entirely in your browser.

[View site](https://ke-text-tools.netlify.app/)

## Tools

**Change case:** Sentence case, lower case, UPPER CASE, Capitalized Case, Title Case, aLtErNaTiNg cAsE

**Code case:** camelCase, PascalCase, snake_case, kebab-case, CONSTANT_CASE (one identifier per line), URL slug

**Clean up:** remove line breaks, remove extra spaces, trim lines, remove empty lines, collapse blank lines, remove dashes, remove accents, smart/straight quotes, strip HTML, strip Markdown

**Lines:** sort A→Z / Z→A (natural order), reverse, remove duplicates, shuffle, number lines, add text before/after each line

**Find and replace:** match case, whole word, and regex with `$1` capture groups

**Editor:**
- Select part of the text and every tool applies to just that part (line tools widen it to whole lines)
- Undo/redo for every change (⌘Z / Ctrl+Z, ⇧⌘Z / Ctrl+Y)
- Live character, word, line and reading-time counts
- Copy, download as .txt, and your text is saved in the browser between visits
- Follows your system's light/dark setting

Casing leaves URLs, email addresses and domains untouched, and keeps acronyms like NASA. If the whole text is in capitals, everything is lowercased first.

## Development

```bash
npm install
npm run dev     # local dev server
npm test        # unit tests (Vitest)
npm run build   # type check + production build to dist/
```

Built with [Astro](https://astro.build) and [Tailwind CSS](https://tailwindcss.com).

## Project layout

- `src/lib/transforms.ts`: every text transform as a pure function, plus the registry the UI builds its buttons from. To add a tool, write a function and add an entry to `transforms`.
- `src/lib/find.ts`: find and replace
- `src/lib/history.ts`: undo/redo stack
- `src/lib/stats.ts`: character, word and line counts
- `src/components/TextEditor.astro`: the editor UI
