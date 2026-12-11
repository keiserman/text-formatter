# Text Formatter

A fast, accessible text formatter that runs entirely in your browser.

[View site](https://ke-text-tools.netlify.app/)

## Tools

**Change case:** Sentence case, lower case, UPPER CASE, Capitalized Case, Title Case, aLtErNaTiNg cAsE

**Clean up:** Remove line breaks, remove extra spaces (keeps paragraphs), remove dashes, URL slug

**Editor:** undo/redo for every change (⌘Z / Ctrl+Z, ⇧⌘Z / Ctrl+Y), live character, word, line and reading-time counts, one-click copy.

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
- `src/lib/history.ts`: undo/redo stack
- `src/lib/stats.ts`: character, word and line counts
- `src/components/TextEditor.astro`: the editor UI
