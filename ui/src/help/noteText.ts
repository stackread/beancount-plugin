// The limit of the text line under a chart, a table, a grid or a tree (H-35, Q6 of spec #450):
// 2 sentences at maximum. This file has no EUI import, so a test without a DOM can read it.

/** H-35: the largest number of sentences of a text line. */
export const NOTE_MAX_SENTENCES = 2;

/**
 * The number of sentences of a German UI text. A sentence ends with ".", "!" or "?" before a space
 * or at the end of the text. A period inside a number or a date ("1.234 €", "07.12.2026") ends no
 * sentence. A text without an end mark at its end counts its last part as one sentence.
 */
export function sentenceCount(text: string): number {
  const trimmed = text.trim();
  if (trimmed === '') return 0;
  const ends = [...trimmed.matchAll(/[.!?](?=\s|$)/g)];
  const last = ends.at(-1);
  const hasOpenEnd = !last || last.index + 1 < trimmed.length;
  return ends.length + (hasOpenEnd ? 1 : 0);
}
