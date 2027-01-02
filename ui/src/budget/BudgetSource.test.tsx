// Tests of the block of the source of the budget on "Budget > Übersicht" (spec #453: D5 to D7, D10,
// D15). They test the loaded view with a book and a plan as props.
import { describe, expect, it } from 'vitest';
import { screen, within } from '@testing-library/react';
import { BookDataProvider } from '../data/BookData';
import type { ActivePlan } from '../data/DataSource';
import { demoHousehold } from '../demo/haushalt';
import type { ReportData } from '../report/types';
import { stubChartSize } from '../test/chartSize';
import { FakeSource } from '../test/fakeSource';
import { renderWithEui } from '../test/renderWithEui';
import { OverviewPage, OverviewView } from './OverviewPage';

stubChartSize();

/** The demo household: budget entries in each month of 2026, booked until 07.12.2026. */
const withBudget = (): ReportData => ({ books: [demoHousehold()], isDemo: false });

/** An active plan from Jänner 2026 to Dezember 2027, approved on 13.12.2025. */
function plan(changes: Partial<ActivePlan> = {}): ActivePlan {
  return {
    name: 'Schuldenfrei in 2 Jahren',
    goal_kind: 'schulden',
    goal_text: 'Ich will bis Dezember 2027 schuldenfrei sein.',
    approved: '2025-12-13',
    first_month: '2026-01',
    goal_month: '2027-12',
    reachable: true,
    currency: 'EUR',
    amounts: {},
    commit: 'abc123',
    wanted_month: '2027-12',
    payment: null,
    interest_total: null,
    debts: null,
    ...changes,
  };
}

const block = () => document.querySelector<HTMLElement>('[data-test-subj="overviewBudgetSource"]');
/** The facts of the block: each term of its description list with its value. */
const facts = () =>
  [...block()!.querySelectorAll('dt')].map((term) => [term.textContent, term.nextElementSibling?.textContent]);

describe('OverviewView: the source of the budget (spec #453)', () => {
  it('names the active plan with its name, the date of the approval and its first month (D5)', () => {
    renderWithEui(<OverviewView data={withBudget()} plan={plan()} today="2026-12-07" />);
    // PG-16: the title of the block is a heading of the level of a panel title.
    expect(
      within(block()!).getByRole('heading', { name: 'Dein Budget kommt aus deinem aktiven Plan', level: 2 }),
    ).toBeInTheDocument();
    expect(facts()).toEqual([
      ['Plan', 'Schuldenfrei in 2 Jahren'],
      ['Freigegeben am', '13.12.2025'],
      ['Gilt', 'ab Jänner 2026'],
    ]);
    expect(within(block()!).getByRole('link', { name: 'Aktiven Plan ansehen' })).toHaveAttribute('href', '#plan/aktiv');
    expect(within(block()!).getAllByRole('link')).toHaveLength(1);
  });

  it('names the plan for a period that starts before the plan and has budget months in the plan (D10)', () => {
    renderWithEui(<OverviewView data={withBudget()} plan={plan({ first_month: '2026-06' })} today="2026-12-07" />);
    expect(within(block()!).getByRole('heading', { name: 'Dein Budget kommt aus deinem aktiven Plan' })).toBeInTheDocument();
    expect(facts()[2]).toEqual(['Gilt', 'ab Juni 2026']);
  });

  const expectBookBlock = () => {
    expect(
      within(block()!).getByRole('heading', { name: 'Dein Budget kommt aus dem Haushaltsbuch', level: 2 }),
    ).toBeInTheDocument();
    expect(
      within(block()!).getByText('Das Haushaltsbuch hat ein Budget, aber keinen aktiven Plan für diesen Zeitraum.'),
    ).toBeInTheDocument();
    expect(within(block()!).getByRole('link', { name: 'Plan erstellen' })).toHaveAttribute('href', '#plan/neu');
    expect(within(block()!).getAllByRole('link')).toHaveLength(1);
    expect(block()!.querySelector('dl')).toBeNull();
  };

  it('names the book for a budget without an active plan (D6)', () => {
    renderWithEui(<OverviewView data={withBudget()} plan={null} today="2026-12-07" />);
    expectBookBlock();
    // A period with a budget has no callout of the plan.
    expect(screen.queryByText('Kein Plan aktiv')).toBeNull();
  });

  it('names the book when each budget month of the period is before the first month of the plan (D10)', () => {
    renderWithEui(<OverviewView data={withBudget()} plan={plan({ first_month: '2027-01' })} today="2026-12-07" />);
    expectBookBlock();
    expect(screen.queryByText('Schuldenfrei in 2 Jahren')).toBeNull();
    expect(screen.queryByText(/Dein Plan gilt ab/)).toBeNull();
  });

  it('shows the block directly below the page header, before the search (D5)', () => {
    // Spec #457 removed the callout of the last booking. Spec #454 moved the search into the panel
    // of the tabs, below the chart: the block stays above both.
    renderWithEui(<OverviewView data={withBudget()} plan={null} today="2026-12-13" />);
    const header = screen.getByRole('heading', { name: 'Übersicht', level: 1 });
    const search = screen.getByRole('combobox');
    expect(header.compareDocumentPosition(block()!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(block()!.compareDocumentPosition(search) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('shows no block while the active plan is unknown, and the tables show (D7)', () => {
    // The tab "Zeitraum" has the two tables of the period (spec #454).
    renderWithEui(<OverviewView data={withBudget()} today="2026-12-07" subPath="?tab=zeitraum" />);
    expect(block()).toBeNull();
    expect(screen.getAllByRole('table')).toHaveLength(2);
  });
});

describe('OverviewView: a period without a budget month (spec #453)', () => {
  /** The demo household without a budget entry. */
  const noBudget = (): ReportData => ({
    books: [
      {
        ...demoHousehold(),
        categories: demoHousehold().categories.map((category) => ({ ...category, budget: Array<number>(12).fill(0) })),
      },
    ],
    isDemo: false,
  });
  const NO_BUDGET_TEXT =
    'Für Jänner–Dezember 2026 hat das Haushaltsbuch kein Budget. Die Übersicht zeigt hier nur die gebuchten Beträge.';

  it('shows no block and the callout "Kein Plan aktiv" without a plan', () => {
    renderWithEui(<OverviewView data={noBudget()} plan={null} today="2026-12-07" />);
    expect(block()).toBeNull();
    const callout = document.querySelector<HTMLElement>('[data-test-subj="overviewNoPlan"]')!;
    expect(callout).toHaveTextContent('Kein Plan aktiv');
    expect(within(callout).getByRole('link', { name: 'Plan erstellen' })).toHaveAttribute('href', '#plan/neu');
  });

  it('shows no block and the callout "Dein Plan gilt ab Jänner 2027" for a plan that starts after the period', () => {
    renderWithEui(<OverviewView data={noBudget()} plan={plan({ first_month: '2027-01' })} today="2026-12-07" />);
    expect(block()).toBeNull();
    const callout = document.querySelector<HTMLElement>('[data-test-subj="overviewPlanLater"]')!;
    expect(callout).toHaveTextContent('Dein Plan gilt ab Jänner 2027');
    expect(callout).toHaveTextContent(NO_BUDGET_TEXT);
  });

  it('shows the callout "Dein Plan galt bis Juni 2025" for a period after the last month of the plan (D15)', () => {
    const ended = plan({ first_month: '2025-01', goal_month: '2025-06', wanted_month: '2025-06' });
    renderWithEui(<OverviewView data={noBudget()} plan={ended} today="2026-12-07" />);
    expect(block()).toBeNull();
    const callout = document.querySelector<HTMLElement>('[data-test-subj="overviewPlanEnded"]')!;
    expect(callout).toHaveTextContent('Dein Plan galt bis Juni 2025');
    expect(callout).toHaveTextContent(NO_BUDGET_TEXT);
    expect(screen.queryByText('Kein Plan aktiv')).toBeNull();
    expect(screen.queryByText(/Dein Plan gilt ab/)).toBeNull();
  });

  it('takes the last month of the plan from its amounts, as the forecast does (D15)', () => {
    const ended = plan({
      first_month: '2025-01',
      goal_month: '2025-06',
      amounts: { 'Expenses:Wohnen:Miete': { '2025-08': '900.00' } },
    });
    renderWithEui(<OverviewView data={noBudget()} plan={ended} today="2026-12-07" />);
    expect(document.querySelector('[data-test-subj="overviewPlanEnded"]')).toHaveTextContent('Dein Plan galt bis August 2025');
  });

  it('shows no callout of the plan and no block while the active plan is unknown (D7)', () => {
    renderWithEui(<OverviewView data={noBudget()} today="2026-12-07" subPath="?tab=zeitraum" />);
    expect(block()).toBeNull();
    expect(screen.queryByText('Kein Plan aktiv')).toBeNull();
    expect(screen.queryByText(/Dein Plan g/)).toBeNull();
    expect(screen.getAllByRole('table')).toHaveLength(2);
  });
});

describe('OverviewPage: the active plan of the data layer (spec #453, D7)', () => {
  function renderPage(source: FakeSource, subPath?: string) {
    return renderWithEui(
      <BookDataProvider source={source}>
        <OverviewPage today="2026-12-07" subPath={subPath} />
      </BookDataProvider>,
    );
  }

  it('shows the block of the book after the plan loads, for a book with a budget and no plan', async () => {
    renderPage(new FakeSource());
    expect(await screen.findByRole('heading', { name: 'Dein Budget kommt aus dem Haushaltsbuch' })).toBeInTheDocument();
  });

  it('shows the block of the plan for an active plan', async () => {
    const source = new FakeSource();
    source.activeAnswer = { plan: plan(), message: '' };
    renderPage(source);
    expect(await screen.findByRole('heading', { name: 'Dein Budget kommt aus deinem aktiven Plan' })).toBeInTheDocument();
  });

  it('shows the tables and no block when the active plan cannot load', async () => {
    const source = new FakeSource();
    source.activeAnswer = 'tool';
    renderPage(source, '?tab=zeitraum');
    expect(await screen.findByText('18 Kategorien')).toBeInTheDocument();
    expect(screen.getAllByRole('table')).toHaveLength(2);
    expect(block()).toBeNull();
  });
});
