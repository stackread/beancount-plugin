// Tests of the page "Budget > Forecast" (ticket #207 of spec #132: Q1a, V10, V11, V21, V22, V26,
// V32) and of the callouts of "Übersicht" that need the active plan (V20, V23).
import { describe, expect, it, vi } from 'vitest';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BookDataProvider } from '../data/BookData';
import type { ActivePlan } from '../data/DataSource';
import { demoHousehold } from '../demo/haushalt';
import { NBSP } from '../format';
import { NOTE_MAX_SENTENCES, sentenceCount } from '../help/noteText';
import { TERMS, tooltipText } from '../help/terms';
import type { Book, ReportData } from '../report/types';
import { stubChartSize } from '../test/chartSize';
import { expectDataNote } from '../test/dataNote';
import { follows } from '../test/domOrder';
import { FakeSource } from '../test/fakeSource';
import { renderWithEui, withEui } from '../test/renderWithEui';
import { monthsOf } from './model';
import { ForecastPage, ForecastView, OverviewView } from './OverviewPage';
import { LAST_BOOKING_IMPORT_TEXT, LAST_BOOKING_LABEL, LAST_BOOKING_TITLE } from './overview';
import { forecastChartConfig } from './overviewChart';
import { forecastRows, forecastStart, planPeriod } from './forecast';

stubChartSize();

const demo = (): ReportData => ({ books: [demoHousehold()], isDemo: true });

/** An active plan from Jänner 2027 to Juni 2028 with the budget of Jänner of each demo category. */
function demoPlan(changes: Partial<ActivePlan> = {}): ActivePlan {
  const months = monthsOf({ from: '2027-01', to: '2028-06' });
  const amounts = Object.fromEntries(
    demoHousehold().categories.map((category) => [
      category.account,
      Object.fromEntries(months.map((month) => [month, (category.budget[0] ?? 0).toFixed(2)])),
    ]),
  );
  return {
    name: 'Schuldenfrei in 2 Jahren',
    goal_kind: 'schulden',
    goal_text: 'Ich will bis Juni 2028 schuldenfrei sein.',
    approved: '2026-12-13',
    first_month: '2027-01',
    goal_month: '2028-06',
    reachable: true,
    currency: 'EUR',
    amounts,
    commit: 'abc123',
    wanted_month: '2028-06',
    payment: null,
    interest_total: null,
    debts: null,
    ...changes,
  };
}

/**
 * The query of the hash that selects the tab "Zeitraum" (spec #454): the tab with the two tables
 * of the period. Each test of these tables selects it. OverviewTabs.test.tsx has the tests of the
 * tabs and of the month table of "Forecast".
 */
const ZEITRAUM = '?tab=zeitraum';
const MONTHS = 'Forecast nach Kategorie und Monat, Jänner 2026–Dezember 2027';
const EXPENSES = 'Ausgaben nach Gruppe und Kategorie, Jänner 2026–Dezember 2027';
const INCOME = 'Einnahmen nach Kategorie, Jänner 2026–Dezember 2027';
const CHART = 'Gebucht und Forecast in € je Monat nach Gruppe, Jänner 2026–Dezember 2027';
const table = (name: string) => screen.getByRole('table', { name });
/** The help icon of a column title: the element that takes the keyboard focus. */
const helpIcon = (column: string, tableName: string) =>
  within(table(tableName)).getByLabelText(`Erklärung zu ${column}`).closest<HTMLElement>('[tabindex]')!;
const legendLabels = () =>
  within(screen.getByRole('list', { name: 'Legende' }))
    .getAllByRole('listitem')
    .map((item) => item.textContent);
/** "1.234 €" as a number. */
const amount = (text: string): number => Number(text.replace(`${NBSP}€`, '').replace(/\./g, ''));

function renderForecast(source: FakeSource) {
  return renderWithEui(
    <BookDataProvider source={source}>
      <ForecastPage today="2026-12-07" />
    </BookDataProvider>,
  );
}

describe('ForecastPage without an active plan (Q1a, ST-3)', () => {
  it('shows only the empty state "Kein Plan aktiv", and "Plan erstellen" opens #plan/neu', async () => {
    renderForecast(new FakeSource());
    expect(await screen.findByRole('heading', { name: 'Kein Plan aktiv', level: 2 })).toBeInTheDocument();
    expect(
      screen.getByText('Der Forecast rechnet mit einem Plan, den du freigegeben hast. Erstell einen Plan und gib ihn frei.'),
    ).toBeInTheDocument();
    // No page header: the empty state is the only heading.
    expect(screen.getAllByRole('heading').map((heading) => heading.textContent)).toEqual(['Kein Plan aktiv']);
    const action = screen.getByRole('link', { name: 'Plan erstellen' });
    expect(action).toHaveAttribute('href', '#plan/neu');
    expect(action.className).toMatch(/euiButton/);
  });
});

describe('ForecastPage with an active plan', () => {
  it('shows a skeleton under the page header, then the page with the plan', async () => {
    const source = new FakeSource();
    source.activeAnswer = { plan: demoPlan(), message: '' };
    renderForecast(source);
    expect(screen.getByRole('heading', { name: 'Forecast', level: 1 })).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Grundlage: dein aktiver Plan', level: 2 })).toBeInTheDocument();
    // Without a tab in the hash, the page shows the tab "Monate" with the month table (spec #454).
    expect(screen.getByRole('table', { name: MONTHS })).toBeInTheDocument();
  });

  it('shows the error state under the page header when the plan cannot load', async () => {
    const source = new FakeSource();
    source.activeAnswer = 'tool';
    renderForecast(source);
    expect(await screen.findByRole('heading', { name: 'Forecast', level: 1 })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Kein Plan aktiv' })).toBeNull();
  });
});

describe('ForecastView: the page (V10, V11, V26)', () => {
  it('shows the page header with the period control, then the block of the plan', () => {
    renderWithEui(<ForecastView data={demo()} plan={demoPlan()} today="2026-12-07" />);
    expect(screen.getByRole('heading', { name: 'Forecast', level: 1 })).toBeInTheDocument();
    expect(screen.getByText('Gebucht bis 7. Dezember 2026.')).toBeInTheDocument();
    // The default range: "Nächste 12 Monate", from Jänner of the running year.
    expect(screen.getByRole('button', { name: /Jänner 2026–Dezember 2027$/ })).toBeInTheDocument();
    const basis = document.querySelector('[data-test-subj="forecastPlanBasis"]') as HTMLElement;
    expect(basis).toHaveTextContent('Ziel');
    expect(basis).toHaveTextContent('Ich will bis Juni 2028 schuldenfrei sein.');
    expect(basis).toHaveTextContent('Freigegeben am13.12.2026');
    expect(basis.textContent).toContain(`GiltJänner 2027–Juni 2028 (18${NBSP}Monate)`);
    expect(basis).toHaveTextContent('Forecast abJänner 2027, nach der letzten Buchung vom 07.12.2026');
    expect(within(basis).getByRole('link', { name: 'Aktiven Plan ansehen' })).toHaveAttribute('href', '#plan/aktiv');
  });

  it('shows the columns "Budget", "Gebucht", "Forecast" and "Status" (V32)', () => {
    renderWithEui(<ForecastView data={demo()} plan={demoPlan()} today="2026-12-07" subPath={ZEITRAUM} />);
    const headers = (name: string) =>
      within(table(name))
        .getAllByRole('columnheader')
        .map((header) => header.textContent);
    expect(headers(EXPENSES)).toEqual(['Kategorie', 'Budget', 'Gebucht', 'Forecast', 'Status']);
    expect(headers(INCOME)).toEqual(['Kategorie', 'Budget', 'Gebucht', 'Forecast']);
  });

  it('says "Forecast", never "Erwartet", in each text of the page (V32)', async () => {
    renderWithEui(<ForecastView data={demo()} plan={demoPlan()} today="2026-12-07" subPath={ZEITRAUM} />);
    await userEvent.hover(helpIcon('Forecast', EXPENSES));
    expect(await screen.findByRole('tooltip')).toHaveTextContent(/^Forecast: Gebucht plus die Beträge deines aktiven Plans/);
    expect(document.body.textContent).not.toMatch(/erwartet/i);
    expect(screen.getByRole('heading', { name: CHART, level: 2 })).toBeInTheDocument();
  });

  it('has no button "Begriffe anzeigen" (Q11 of spec #450)', () => {
    renderWithEui(<ForecastView data={demo()} plan={demoPlan()} today="2026-12-07" />);
    expect(screen.queryByRole('button', { name: 'Begriffe anzeigen' })).toBeNull();
    expect(screen.queryByText('Begriffe anzeigen')).toBeNull();
  });

  it.each([
    // Spec #453, D5 and D11: the one definition of the budget of a period, as on "Übersicht".
    [
      'Budget',
      tooltipText(TERMS.budgetOfPeriod),
      'Budget: der Betrag, den das Haushaltsbuch für die Kategorie im Zeitraum vorsieht. Ein freigegebener Plan schreibt ihn ins Haushaltsbuch. Der laufende Monat zählt mit seinem ganzen Budget.',
    ],
    ['Gebucht', tooltipText(TERMS.bookedInPeriod), 'Gebucht: die Summe der gebuchten Beträge der Kategorie im Zeitraum, bis zur letzten Buchung.'],
    ['Forecast', tooltipText(TERMS.forecastOfPeriod), 'Forecast: Gebucht plus die Beträge deines aktiven Plans für die restlichen Monate des Zeitraums.'],
  ])('gives the title "%s" of both tables a help icon with its definition (H-4 to H-6)', async (column, text, start) => {
    expect(text.startsWith(start)).toBe(true);
    for (const tableName of [INCOME, EXPENSES]) {
      const { unmount } = renderWithEui(<ForecastView data={demo()} plan={demoPlan()} today="2026-12-07" subPath={ZEITRAUM} />);
      const icon = helpIcon(column, tableName);
      expect(icon.closest('th')).toHaveTextContent(column);
      // PG-12: the icon takes the keyboard focus, and the focus shows the tooltip.
      expect(icon.tabIndex).toBe(0);
      act(() => icon.focus());
      expect(icon).toHaveFocus();
      expect(await screen.findByRole('tooltip')).toHaveTextContent(text);
      unmount();
    }
  });

  it('gives each group row and the footer the sums of their rows', () => {
    renderWithEui(<ForecastView data={demo()} plan={demoPlan()} today="2026-12-07" subPath={ZEITRAUM} />);
    const body = table(EXPENSES);
    const values = (row: HTMLElement) =>
      within(row)
        .getAllByRole('cell')
        .slice(0, 3)
        .map((cell) => amount(cell.textContent ?? ''));
    const groupRows = [...body.querySelectorAll('tbody tr')].filter((row) => row.querySelector('button'));
    let footer = [0, 0, 0];
    for (const groupRow of groupRows) {
      const sums = values(groupRow as HTMLElement);
      const rows: HTMLElement[] = [];
      let next = groupRow.nextElementSibling;
      while (next && !next.querySelector('button')) {
        rows.push(next as HTMLElement);
        next = next.nextElementSibling;
      }
      const added = rows.map(values).reduce((total, row) => total.map((value, index) => value + row[index]), [0, 0, 0]);
      expect(sums).toEqual(added);
      footer = footer.map((value, index) => value + sums[index]);
    }
    const foot = body.querySelector('tfoot tr') as HTMLElement;
    expect(values(foot)).toEqual(footer);
  });

  it('offers the 3 ranges of the plan, and "Bis Planende" ends the chart in Juni 2028 (V21)', async () => {
    const onNavigate = vi.fn();
    renderWithEui(<ForecastView data={demo()} plan={demoPlan()} today="2026-12-07" onNavigate={onNavigate} />);
    await userEvent.click(screen.getByRole('button', { name: /Jänner 2026–Dezember 2027$/ }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Bis Jahresende')).toBeInTheDocument();
    expect(within(dialog).getByText(/^Nächste 12.Monate$/)).toBeInTheDocument();
    await userEvent.click(within(dialog).getByText('Bis Planende (Juni 2028)'));
    expect(onNavigate).toHaveBeenCalledWith('#budget/forecast?von=2026-01&bis=2028-06');
  });

  it('keeps the period of the hash up to the end of the plan, and not after it', () => {
    const { unmount } = renderWithEui(
      <ForecastView data={demo()} plan={demoPlan()} today="2026-12-07" subPath="?von=2026-01&bis=2028-06" />,
    );
    expect(
      screen.getByRole('heading', { name: 'Gebucht und Forecast in € je Monat nach Gruppe, Jänner 2026–Juni 2028', level: 2 }),
    ).toBeInTheDocument();
    unmount();
    renderWithEui(<ForecastView data={demo()} plan={demoPlan()} today="2026-12-07" subPath="?von=2026-01&bis=2028-07" />);
    expect(screen.getByRole('heading', { name: CHART, level: 2 })).toBeInTheDocument();
  });

  it('names the expected part of each line in the legend, and tells the months of the plan (D-37)', () => {
    renderWithEui(<ForecastView data={demo()} plan={demoPlan()} today="2026-12-07" />);
    expect(legendLabels()).toEqual([
      'Einnahmen',
      'Einnahmen, Forecast',
      'Fixkosten',
      'Fixkosten, Forecast',
      'Variabel',
      'Variabel, Forecast',
      'Sparen und Kredit',
      'Sparen und Kredit, Forecast',
    ]);
    const note = 'Die gestrichelten Linien zeigen den Forecast laut deinem aktiven Plan. Der Plan gilt von Jänner 2027 bis Juni 2028.';
    expect(screen.getByText(note)).toBeInTheDocument();
    // H-35: the text line has the form of DataNote and 2 sentences at maximum.
    expect(expectDataNote('timeChartNote')).toHaveTextContent(note);
    expect(sentenceCount(note)).toBeLessThanOrEqual(NOTE_MAX_SENTENCES);
  });

  it('searches the fields of the columns: forecast, gebucht', () => {
    renderWithEui(<ForecastView data={demo()} plan={demoPlan()} today="2026-12-07" subPath="?q=gruppe%3Avariabel%20forecast%3E0&tab=zeitraum" />);
    expect(document.querySelector('[data-test-subj="overviewCount"]')).toHaveTextContent(/^7 von 18 Kategorien$/);
    expect(screen.getByRole('table', { name: EXPENSES })).toBeInTheDocument();
    expect(screen.queryByRole('table', { name: INCOME })).toBeNull();
  });

  it('shows the shared toolbar with the toggles, the menu "Gruppe" and the count line with the reset (TB-13)', async () => {
    const user = userEvent.setup();
    const onReplace = vi.fn();
    renderWithEui(<ForecastView data={demo()} plan={demoPlan()} today="2026-12-07" subPath={ZEITRAUM} onReplace={onReplace} />);
    const countLine = () => document.querySelector('[data-test-subj="overviewCount"]')?.textContent;
    const group = within(document.querySelector('.euiFilterGroup') as HTMLElement);
    expect(group.getAllByRole('button').map((button) => button.textContent)).toEqual([
      expect.stringMatching(/^Über Budget/),
      expect.stringMatching(/^Ohne Budget/),
      expect.stringMatching(/^Gruppe/),
    ]);
    expect(countLine()).toBe('18 Kategorien');
    expect(screen.queryByRole('button', { name: 'Filter zurücksetzen' })).toBeNull();

    await user.click(group.getByRole('button', { name: /^Gruppe/ }));
    await user.click(screen.getByRole('option', { name: /Variabel/ }));
    expect(onReplace).toHaveBeenLastCalledWith('#budget/forecast?tab=zeitraum&q=gruppe%3Avariabel');
    expect(countLine()).toBe('7 von 18 Kategorien');
    expect(screen.getByRole('table', { name: EXPENSES })).toBeInTheDocument();
    expect(screen.queryByRole('table', { name: INCOME })).toBeNull();
    expect(legendLabels()).not.toContain('Einnahmen');

    await user.click(screen.getByRole('button', { name: 'Filter zurücksetzen' }));
    expect(onReplace).toHaveBeenLastCalledWith('#budget/forecast?tab=zeitraum');
    expect(countLine()).toBe('18 Kategorien');
    expect(legendLabels()).toContain('Einnahmen');
  });
});

describe('ForecastView: the age of the last booking (spec #457)', () => {
  const LABEL = LAST_BOOKING_LABEL;

  it('shows no callout of old data, and the information icon after the sentence of the page header', () => {
    renderWithEui(<ForecastView data={demo()} plan={demoPlan()} today="2026-12-13" />);
    expect(document.querySelector('[data-test-subj="overviewStaleData"]')).toBeNull();
    expect(screen.queryByText(/Letzte Buchung vor/)).toBeNull();
    const sentence = screen.getByText('Gebucht bis 7. Dezember 2026.');
    const button = screen.getByRole('button', { name: LABEL });
    expect(follows(sentence, button)).toBe(true);
    // The icon is in the page header, above the block of the plan.
    const basis = document.querySelector('[data-test-subj="forecastPlanBasis"]') as HTMLElement;
    expect(follows(button, basis)).toBe(true);
    expect(button.closest('p')).toBeNull();
  });

  it('opens the popover "Letzte Buchung" with the age of the last booking and the import sentence', async () => {
    const user = userEvent.setup();
    renderWithEui(<ForecastView data={demo()} plan={demoPlan()} today="2026-12-13" />);
    await user.click(screen.getByRole('button', { name: LABEL }));
    const popover = await screen.findByRole('dialog', { name: LAST_BOOKING_TITLE });
    expect(popover.textContent).toContain(`Die letzte Buchung ist 6${NBSP}Tage her.`);
    expect(popover).toHaveTextContent(LAST_BOOKING_IMPORT_TEXT);
    expect(within(popover).queryByRole('button')).toBeNull();
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(screen.getByRole('button', { name: LABEL })).toHaveFocus());
  });

  it('writes "1 Tag" when today is 1 day after the last booked day (F-7)', async () => {
    const user = userEvent.setup();
    renderWithEui(<ForecastView data={demo()} plan={demoPlan()} today="2026-12-08" />);
    await user.click(screen.getByRole('button', { name: LABEL }));
    const popover = await screen.findByRole('dialog', { name: LAST_BOOKING_TITLE });
    expect(popover.textContent).toContain(`Die letzte Buchung ist 1${NBSP}Tag her.`);
  });

  it('shows no information icon when today is the last booked day', () => {
    renderWithEui(<ForecastView data={demo()} plan={demoPlan()} today="2026-12-07" />);
    expect(screen.getByText('Gebucht bis 7. Dezember 2026.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: LABEL })).toBeNull();
  });

  it('shows the information icon also above the empty state of a period without data', () => {
    renderWithEui(<ForecastView data={demo()} plan={demoPlan()} today="2026-12-08" subPath="?von=2020-01&bis=2020-02" />);
    const empty = screen.getByRole('heading', { name: 'Keine Buchungen in diesem Zeitraum', level: 2 });
    expect(follows(screen.getByRole('button', { name: LABEL }), empty)).toBe(true);
  });

  it('removes the open popover with its icon when new data are of today; the focus goes to the page title (D7)', async () => {
    const user = userEvent.setup();
    const { rerender } = renderWithEui(<ForecastView data={demo()} plan={demoPlan()} today="2026-12-13" />);
    await user.click(screen.getByRole('button', { name: LABEL }));
    const popover = await screen.findByRole('dialog', { name: LAST_BOOKING_TITLE });
    await waitFor(() => expect(popover.contains(document.activeElement)).toBe(true));
    const newData: ReportData = { books: [{ ...demoHousehold(), today: '2026-12-13' }], isDemo: true };
    rerender(withEui(<ForecastView data={newData} plan={demoPlan()} today="2026-12-13" />));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.queryByRole('button', { name: LABEL })).toBeNull();
    const title = within(screen.getByRole('heading', { name: 'Forecast', level: 1 })).getByText('Forecast');
    await waitFor(() => expect(title).toHaveFocus());
    expect(title.tabIndex).toBe(-1);
  });
});

describe('forecastChartConfig: the expected part (V22)', () => {
  const book = demoHousehold();
  const period = { from: '2026-01', to: '2028-06' };

  it('starts the dashed part of each line in Jänner 2027 for a plan that starts after Dezember 2026', () => {
    const plan = demoPlan();
    const rows = forecastRows([book], plan, period, '2026-12');
    const config = forecastChartConfig(rows, period, false, '2026-12-07', forecastStart(plan, '2026-12'), planPeriod(plan))!;
    expect(config.series.map((item) => item.projected)).toEqual(
      ['Einnahmen', 'Fixkosten', 'Variabel', 'Sparen und Kredit'].map((label) => ({ from: '2027-01', label: `${label}, Forecast` })),
    );
    // The chart ends at the end of the plan.
    expect(config.series[0].data.at(-1)?.date).toBe('2028-06');
    expect(config.referenceLines).toEqual([{ axis: 'time', date: '2026-12-07', label: 'Gebucht bis 07.12.2026' }]);
  });

  it('starts it in the running month for a plan that covers it', () => {
    const plan = demoPlan({ first_month: '2026-12' });
    const rows = forecastRows([book], plan, period, '2026-12');
    const config = forecastChartConfig(rows, period, false, '2026-12-07', forecastStart(plan, '2026-12'), planPeriod(plan))!;
    expect(config.series[0].projected?.from).toBe('2026-12');
  });
});

describe('OverviewView: the callouts of the plan (V20, V23)', () => {
  const noBudget = (): ReportData => ({
    books: [
      {
        ...demoHousehold(),
        categories: demoHousehold().categories.map((category) => ({ ...category, budget: Array<number>(12).fill(0) })),
      } satisfies Book,
    ],
    isDemo: false,
  });

  it('shows "Dein Plan gilt ab Jänner 2027" for the running year when the first plan starts next month', () => {
    renderWithEui(<OverviewView data={noBudget()} plan={demoPlan()} today="2026-12-07" />);
    expect(screen.getByText('Dein Plan gilt ab Jänner 2027')).toBeInTheDocument();
    expect(
      screen.getByText('Für Jänner–Dezember 2026 hat das Haushaltsbuch kein Budget. Die Übersicht zeigt hier nur die gebuchten Beträge.'),
    ).toBeInTheDocument();
    expect(screen.queryByText('Kein Plan aktiv')).toBeNull();
  });

  it('shows "Kein Plan aktiv" with the link "Plan erstellen" without a plan', () => {
    renderWithEui(<OverviewView data={noBudget()} plan={null} today="2026-12-07" />);
    expect(screen.getByText('Kein Plan aktiv')).toBeInTheDocument();
    expect(screen.getByText(/^Ohne Plan zeigt die Übersicht nur die gebuchten Beträge\./)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Plan erstellen' })).toHaveAttribute('href', '#plan/neu');
  });

  it('shows no callout of the plan for a period with budget, or while the plan loads', () => {
    const { unmount } = renderWithEui(<OverviewView data={demo()} plan={null} today="2026-12-07" />);
    expect(screen.queryByText('Kein Plan aktiv')).toBeNull();
    unmount();
    renderWithEui(<OverviewView data={noBudget()} today="2026-12-07" />);
    expect(screen.queryByText('Kein Plan aktiv')).toBeNull();
    expect(screen.queryByText(/Dein Plan gilt ab/)).toBeNull();
  });
});
