// Open the syntax reference of a table as the end user does: a click into the search field, then
// the last entry of its suggestions (H-21).
import { act, fireEvent, screen } from '@testing-library/react';

export function showSyntaxHelp(field: HTMLElement) {
  act(() => field.focus());
  fireEvent.click(field);
  fireEvent.click(screen.getByRole('option', { name: 'Suchsyntax anzeigen' }));
}
