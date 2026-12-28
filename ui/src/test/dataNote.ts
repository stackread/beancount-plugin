import { expect } from 'vitest';

/**
 * Checks that the element with this `data-test-subj` is a text line of `DataNote` (H-35): an
 * `EuiText` with the size `xs` and the subdued color, directly after the small spacer. EUI writes
 * the size and the color into the names of its style classes. Gives the first such element.
 */
export function expectDataNote(subject: string, root: ParentNode = document): HTMLElement {
  const notes = [...root.querySelectorAll<HTMLElement>(`[data-test-subj="${subject}"]`)];
  expect(notes.length).toBeGreaterThan(0);
  for (const note of notes) {
    expect(note).toHaveClass('euiText');
    expect(note.className).toMatch(/euiText-xs/);
    expect(note.className).toMatch(/euiTextColor-subdued/);
    expect(note.previousElementSibling?.className).toMatch(/euiSpacer-s/);
  }
  return notes[0];
}
