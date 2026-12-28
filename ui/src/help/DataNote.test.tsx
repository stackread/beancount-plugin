import { describe, expect, it } from 'vitest';
import { renderWithEui } from '../test/renderWithEui';
import { DataNote } from './DataNote';

/** EUI marks a part for a test with `data-test-subj`. */
const subject = (name: string) => document.querySelector<HTMLElement>(`[data-test-subj="${name}"]`)!;

describe('DataNote', () => {
  it('shows the text as one paragraph of small, subdued text (H-35)', () => {
    renderWithEui(<DataNote>Juni 2026 ist der laufende Monat.</DataNote>);
    const note = subject('dataNote');
    expect(note).toHaveClass('euiText');
    // EUI writes the size and the color of EuiText into the names of its style classes.
    expect(note.className).toMatch(/euiText-xs/);
    expect(note.className).toMatch(/euiTextColor-subdued/);
    expect(note.querySelectorAll('p')).toHaveLength(1);
    expect(note).toHaveTextContent('Juni 2026 ist der laufende Monat.');
  });

  it('has the small space of EUI directly above the text', () => {
    renderWithEui(<DataNote>Ein Text.</DataNote>);
    const spacer = subject('dataNote').previousElementSibling;
    expect(spacer).toHaveClass('euiSpacer');
    expect(spacer!.className).toMatch(/euiSpacer-s/);
  });

  it('keeps elements as they are and takes the test id of the caller', () => {
    renderWithEui(
      <DataNote data-test-subj="chartNote">
        <span>Über Plan</span>
        <span>Budget überschritten am 18.11.2026</span>
      </DataNote>,
    );
    const note = subject('chartNote');
    expect(note.className).toMatch(/euiText-xs/);
    expect(note.className).toMatch(/euiTextColor-subdued/);
    expect(note.querySelector('p')).toBeNull();
    expect(note.querySelectorAll('span')).toHaveLength(2);
  });
});
