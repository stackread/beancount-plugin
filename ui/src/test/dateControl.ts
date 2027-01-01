// The date button of a search toolbar in a test of a page (TB-13, FL-8).
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

export const dateButton = () => screen.getByRole('button', { name: /, Zeitraum auswählen$/ });

/** Opens the popover of the date button and gives the queries of its panel. */
export async function openDateControl() {
  await userEvent.click(dateButton());
  return within(await screen.findByRole('dialog', { name: 'Zeitraum auswählen' }));
}

/** Selects a range by its name, for example "Nächste 3 Monate", with a space for its no-break space (F-7). */
export async function selectRange(name: string): Promise<void> {
  await userEvent.click((await openDateControl()).getByRole('button', { name: (text) => text.replace(/\u00a0/g, ' ') === name }));
}
