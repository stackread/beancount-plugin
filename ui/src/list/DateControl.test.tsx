// Tests of the date button of the search toolbar (spec #451, "Date control" and "German calendar").
import { describe, expect, it } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithEui } from '../test/renderWithEui';
import { RESET_DATE_LABEL } from './DateControl';
import { TableCount, TableToolbar, useTableSearch } from './TableToolbar';
import type { DateSetting, SearchSchema } from './types';

interface Row {
  date: string | null;
  month: string;
  kind: string;
}

const row = (date: string | null, kind = 'Buchung'): Row => ({ date, month: (date ?? '2026-12').slice(0, 7), kind });
const rows = [row('2026-12-03'), row('2026-11-28'), row('2026-11-02'), row('2026-02-10'), row('2025-06-01', 'Konto eröffnet'), row(null)];

function schemaWith(date?: DateSetting<Row>): SearchSchema<Row> {
  return {
    texts: { singular: 'Eintrag', plural: 'Einträge', pluralDative: 'Einträgen', searchPlaceholder: 'Einträge durchsuchen' },
    columns: [
      { field: 'date', name: 'Datum', type: 'date' },
      { field: 'month', name: 'Monat', type: 'month' },
      { field: 'kind', name: 'Art', type: 'text' },
    ],
    searchFields: ['kind'],
    filters: [{ field: 'kind', label: 'Art', hiddenValues: ['Konto eröffnet'] }],
    date,
  };
}
const byDay = schemaWith({ field: 'date', direction: 'past', today: '2026-12-07' });
const byMonth = schemaWith({ field: 'month', direction: 'past', today: '2026-12-07' });

function Table({ schema, items = rows }: { schema: SearchSchema<Row>; items?: Row[] }) {
  const search = useTableSearch({ schema, items });
  return (
    <>
      <TableToolbar search={search} />
      <TableCount search={search} />
    </>
  );
}

const field = () => screen.getByRole('combobox', { name: 'Einträge durchsuchen' });
const type = (text: string) => fireEvent.change(field(), { target: { value: text } });
const button = () => screen.getByRole('button', { name: /, Zeitraum auswählen$/ });
const open = async () => {
  await userEvent.click(button());
  return within(await screen.findByRole('dialog', { name: 'Zeitraum auswählen' }));
};
const rangeNames = (dialog: ReturnType<typeof within>) => within(dialog.getByRole('list')).getAllByRole('button').map((item) => item.textContent);

describe('the button', () => {
  it('shows the title of the date column, then the range that the text has', () => {
    renderWithEui(<Table schema={byDay} />);
    expect(button()).toHaveTextContent('Datum');
    expect(button()).toHaveAccessibleName('Datum, Zeitraum auswählen');
    type('datum:11.2026 buchung');
    expect(button()).toHaveTextContent('01.11.–30.11.2026');
    expect(button()).toHaveAccessibleName('Datum: 01.11.–30.11.2026, Zeitraum auswählen');
    type('(datum:11.2026 ODER buchung)');
    expect(button()).toHaveTextContent('Eigene Bedingung');
  });

  it('is not there when the table names no date column', () => {
    renderWithEui(<Table schema={schemaWith()} />);
    expect(screen.queryByRole('button', { name: /Zeitraum/ })).toBeNull();
  });
});

describe('the ranges', () => {
  it('writes the range, closes the popover and gives the focus back to the button', async () => {
    renderWithEui(<Table schema={byDay} />);
    type('buchung');
    const dialog = await open();
    await userEvent.click(dialog.getByRole('button', { name: 'Letzter Monat' }));
    expect(field()).toHaveValue('buchung datum>=01.11.2026 datum<=30.11.2026');
    expect(screen.getByText('2 von 5 Einträgen')).toBeInTheDocument();
    await waitFor(() => expect(button()).toHaveFocus());
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    const again = await open();
    expect(again.getByRole('button', { current: true })).toHaveTextContent('Letzter Monat');
  });

  it('offers only a range with a row that the table shows without a search', async () => {
    renderWithEui(<Table schema={byDay} />);
    // The row of 2025 has a type that the filter hides at first. A search does not change the ranges.
    type('datum:02.2026');
    expect(rangeNames(await open())).toEqual(['Dieser Monat', 'Letzter Monat', 'Dieses Jahr', 'Letzte 12\u00a0Monate']);
  });

  it('takes the running day from the setting, not from the last row', async () => {
    renderWithEui(<Table schema={schemaWith({ field: 'date', direction: 'past', today: '2027-01-15' })} />);
    const dialog = await open();
    await userEvent.click(dialog.getByRole('button', { name: 'Letzter Monat' }));
    expect(field()).toHaveValue('datum>=01.12.2026 datum<=31.12.2026');
  });

  it('shows only the two fields when no range has a row', async () => {
    renderWithEui(<Table schema={byDay} items={[row('2020-01-01')]} />);
    const dialog = await open();
    expect(dialog.queryByRole('list')).toBeNull();
    expect(dialog.getByLabelText('Erster Tag')).toBeInTheDocument();
    expect(dialog.getByLabelText('Letzter Tag')).toBeInTheDocument();
  });
});

describe('the fields', () => {
  it('reads a typed day and moves the other end', async () => {
    renderWithEui(<Table schema={byDay} />);
    type('datum:11.2026');
    const dialog = await open();
    const first = dialog.getByRole('textbox', { name: 'Erster Tag' });
    expect(first).toHaveValue('01.11.2026');
    fireEvent.change(first, { target: { value: '3.1' } });
    expect(field()).toHaveValue('datum:11.2026');
    fireEvent.change(first, { target: { value: '3.12.2026' } });
    expect(field()).toHaveValue('datum>=03.12.2026 datum<=03.12.2026');
    expect(dialog.getByRole('textbox', { name: 'Letzter Tag' })).toHaveValue('03.12.2026');
    fireEvent.change(first, { target: { value: '' } });
    expect(field()).toHaveValue('datum<=03.12.2026');
  });

  it('has a German calendar that starts on Monday, and stays open after a selected day', async () => {
    renderWithEui(<Table schema={byDay} />);
    const dialog = await open();
    await userEvent.click(dialog.getByLabelText('Erster Tag'));
    // Without a range, the calendar shows the running month.
    const calendar = document.querySelector<HTMLElement>('.react-datepicker')!;
    expect(calendar).toHaveTextContent('Dezember');
    expect([...calendar.querySelectorAll('.react-datepicker__day-name [aria-hidden]')].map((day) => day.textContent)).toEqual([
      'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So',
    ]);
    // A click on the button of a month selects no day.
    fireEvent.click(within(calendar).getByRole('button', { name: 'Vorheriger Monat' }));
    expect(calendar).toHaveTextContent('November');
    expect(field()).toHaveValue('');
    fireEvent.click(within(calendar).getByText('18'));
    expect(field()).toHaveValue('datum>=18.11.2026');
    expect(screen.getByRole('dialog', { name: 'Zeitraum auswählen' })).toBeInTheDocument();
  });

  it('writes months for a column of months and offers the months of the rows', async () => {
    renderWithEui(<Table schema={byMonth} />);
    const dialog = await open();
    const first = dialog.getByRole('combobox', { name: 'Erster Monat' });
    expect([...first.querySelectorAll('option')].map((option) => option.textContent)).toEqual([
      'Alle', 'Februar 2026', 'November 2026', 'Dezember 2026',
    ]);
    fireEvent.change(first, { target: { value: '2026-11' } });
    expect(field()).toHaveValue('monat>=11.2026');
    expect(button()).toHaveTextContent('ab November 2026');
    fireEvent.change(dialog.getByRole('combobox', { name: 'Letzter Monat' }), { target: { value: '2026-02' } });
    expect(field()).toHaveValue('monat>=02.2026 monat<=02.2026');
    expect(button()).toHaveTextContent('Februar 2026');
  });
});

describe('the keyboard (PG-12)', () => {
  it('closes only the calendar with the first Escape, and the popover with the second', async () => {
    renderWithEui(<Table schema={byDay} />);
    const dialog = await open();
    await userEvent.click(dialog.getByLabelText('Erster Tag'));
    expect(document.querySelector('.react-datepicker')).not.toBeNull();
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(document.querySelector('.react-datepicker')).toBeNull());
    expect(screen.getByRole('dialog', { name: 'Zeitraum auswählen' })).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });
});

describe('"Zeitraum zurücksetzen"', () => {
  it('removes only the conditions of the date', async () => {
    renderWithEui(<Table schema={byDay} />);
    type('art:buchung datum>=01.11.2026 monat:11.2026 datum<=30.11.2026');
    const dialog = await open();
    await userEvent.click(dialog.getByRole('button', { name: RESET_DATE_LABEL }));
    expect(field()).toHaveValue('art:buchung monat:11.2026');
    expect(button()).toHaveTextContent('Datum');
  });

  it('takes no click without a condition that it can remove', async () => {
    renderWithEui(<Table schema={byDay} />);
    expect((await open()).getByRole('button', { name: RESET_DATE_LABEL })).toBeDisabled();
  });
});
