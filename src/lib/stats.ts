export interface TextStats {
  characters: number;
  words: number;
  lines: number;
  readingMinutes: number;
}

const WORDS_PER_MINUTE = 238;

export function getStats(text: string): TextStats {
  // Count user-perceived characters, so an emoji counts as one.
  const characters = [...new Intl.Segmenter().segment(text)].length;
  const words = text.match(/[\p{L}\p{M}\p{N}]+(?:['’\-.][\p{L}\p{M}\p{N}]+)*/gu)?.length ?? 0;
  const lines = text.length === 0 ? 0 : text.split(/\r\n|\r|\n/).length;
  const readingMinutes = words === 0 ? 0 : Math.max(1, Math.round(words / WORDS_PER_MINUTE));
  return { characters, words, lines, readingMinutes };
}
