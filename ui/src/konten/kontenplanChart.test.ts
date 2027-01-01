import { describe, expect, it } from 'vitest';
import { periodText } from '../budget/overview';
import { formatDate, formatWholeAmount } from '../format';
import { NOTE_MAX_SENTENCES, sentenceCount } from '../help/noteText';
import type { BookAccount, Entry } from '../report/types';
import { accountTree, findNode } from './accountTree';
import { MAX_LINES, kontenplanChart, type KontenplanChartInput } from './kontenplanChart';

const kontenplanChartConfig = (input: KontenplanChartInput) => kontenplanChart(input).chart;
const kontenplanChartEmpty = (input: KontenplanChartInput) => kontenplanChart(input).empty;

const account = (name: string, type: BookAccount['type'], balance: number | null, change: Partial<BookAccount> = {}): BookAccount => ({
  account: name,
  type,
  open: '2025-01-01',
  close: null,
  balance,
  units: [],
  monthEnds: [],
  ...change,
});

let id = 0;
const transaction = (date: string, postings: Array<[string, number]>): Entry => ({
  id: `t-${++id}`,
  date,
  type: 'transaction',
  flag: '*',
  payee: 'Test',
  text: '',
  postings: postings.map(([name, amount]) => ({ account: name, amount, currency: 'EUR' })),
});

const today = '2026-12-07';
const categories = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];
/** The month ends of Jänner, Februar and März 2026. `skip`: the list starts after that many months. */
const ends = (balances: Array<number | null>, skip = 0): BookAccount['monthEnds'] =>
  balances.map((balance, index) => ({ month: `2026-0${index + 1 + skip}`, balance }));
const accounts: BookAccount[] = [
  account('Assets:Bank:Giro', 'assets', 4100, { monthEnds: ends([2330, 900, 4100]) }),
  account('Assets:Bank:Spar', 'assets', 900, { monthEnds: ends([4100, 4100, 900]) }),
  account('Assets:Broker:Verrechnungskonto', 'assets', 500, { monthEnds: ends([900, 700, 500]) }),
  // A position of securities: the data have its value at each month end. Its first posting is in Februar.
  account('Assets:Broker:Wertpapiere', 'assets', 450.4, { units: [{ amount: 4, currency: 'ETF' }], monthEnds: ends([190.2, 450.4], 1) }),
  // Jänner has no price: the balance of that month is not known.
  account('Assets:Depot', 'assets', 1482.6, { units: [{ amount: 12, currency: 'FONDS' }], monthEnds: ends([null, 1440, 1482.6]) }),
  account('Liabilities:Kreditkarte', 'liabilities', -300, { monthEnds: ends([-1450, -300, -300]) }),
  account('Expenses:Leer', 'expenses', 0),
  ...categories.map((name) => account(`Expenses:Haushalt:${name}`, 'expenses', 0)),
];
const entries: Entry[] = [
  // Category "A" has the smallest sum, "G" the largest.
  ...categories.map((name, index) => transaction('2026-02-10', [[`Expenses:Haushalt:${name}`, (index + 1) * 10], ['Assets:Bank:Giro', -(index + 1) * 10]])),
];
const period = { from: '2026-01', to: '2026-03' } as const;
const tree = accountTree({ accounts, entries, today, period });
const node = (nodeId: string) => findNode(tree, nodeId)!;

describe('kontenplanChart', () => {
  it('gives the chart or the empty state in one result, not the two', () => {
    const depot = node('Assets:Depot');
    const withChart = kontenplanChart({ tree, entries, period, today });
    expect(withChart.chart).not.toBeNull();
    expect(withChart.empty).toBeNull();
    const withEmpty = kontenplanChart({ tree, selected: depot, entries, period, today });
    expect(withEmpty.chart).toBeNull();
    expect(withEmpty.empty).not.toBeNull();
    expect(kontenplanChart({ tree, selected: depot, entries, period: { from: '2026-01', to: '2026-01' }, today })).toEqual({ chart: null, empty: null });
  });

  it('shows the rows of "Konten" without a selection, by the size of the last balance', () => {
    const chart = kontenplanChartConfig({ tree, entries, period, today })!;
    expect(chart.series.map((line) => line.label)).toEqual(['Bank', 'Broker', 'Kreditkarte']);
    expect(chart.title).toBe(`Saldo in € am Monatsende nach Konto, ${periodText(period)}`);
    expect(chart.unit).toBe('month');
    expect(chart.series[0].data.map((point) => point.date)).toEqual(['2026-01', '2026-02', '2026-03']);
    expect(chart.description).toMatch(/^Saldo am Monatsende, .*\. Saldo am Ende des Zeitraums: Bank .*, Broker .*, Kreditkarte .*\.$/);
    // The period ends before the running month: no sentence of the running month.
    expect(chart.explanation).not.toContain('zeigt den Saldo');
  });

  it('shows the 5 largest categories below the selection, and says so in the title (D-7, D-26)', () => {
    const chart = kontenplanChartConfig({ tree, selected: node('Expenses:Haushalt'), entries, period, today })!;
    expect(chart.series).toHaveLength(MAX_LINES);
    expect(chart.series.map((line) => line.label)).toEqual(['G', 'F', 'E', 'D', 'C']);
    expect(chart.title).toBe(`Betrag in € je Monat nach Kategorie, ${periodText(period)}: die 5 größten Kategorien`);
    expect(chart.description).toContain('7 Kategorien haben Daten, das Diagramm zeigt die 5 größten.');
    expect(chart.series[0].data.map((point) => point.value)).toEqual([0, 70, 0]);
  });

  it('shows one line for a row without rows below it; its last value is the balance in the tree', () => {
    const giro = node('Assets:Bank:Giro');
    const chart = kontenplanChartConfig({ tree, selected: giro, entries, period, today })!;
    expect(chart.series).toHaveLength(1);
    expect(chart.title).toBe(`Saldo in € am Monatsende, Giro, ${periodText(period)}`);
    expect(chart.series[0].data.at(-1)!.value).toBe(giro.amount);
    expect(chart.series[0].data.map((point) => point.value)).toEqual([2330, 900, 4100]);
  });

  it('shows a line for a row with securities and a line for the cash account below a broker (variant A)', () => {
    const broker = node('Assets:Broker');
    const chart = kontenplanChartConfig({ tree, selected: broker, entries, period, today })!;
    expect(chart.title).toBe(`Saldo in € am Monatsende nach Konto, ${periodText(period)}`);
    expect(chart.series.map((line) => [line.label, line.data.map((point) => point.value)])).toEqual([
      ['Verrechnungskonto', [900, 700, 500]],
      // A month before the first item of an account counts 0.
      ['Wertpapiere', [0, 190.2, 450.4]],
    ]);
    // The last value of each line is the value of the column "Saldo".
    for (const line of chart.series) expect(line.data.at(-1)!.value).toBe(node(line.id).amount);
    expect(chart.description).toBe(
      `Saldo am Monatsende, ${periodText(period)}. Saldo am Ende des Zeitraums: Verrechnungskonto ${formatWholeAmount(500)}, Wertpapiere ${formatWholeAmount(450.4)}.`,
    );
  });

  it('shows a group row as the sum of the month ends of its rows', () => {
    const chart = kontenplanChartConfig({ tree, entries, period, today })!;
    const line = (label: string) => chart.series.find((item) => item.label === label)!.data.map((point) => point.value);
    expect(line('Bank')).toEqual([6430, 5000, 5000]);
    expect(line('Broker')).toEqual([900, 890.2, 950.4]);
  });

  it('shows no line for a row with an unknown month in the period (D5)', () => {
    const depot = node('Assets:Depot');
    expect(kontenplanChartConfig({ tree, selected: depot, entries, period, today })).toBeNull();
    expect(kontenplanChartConfig({ tree, entries, period, today })!.series.map((line) => line.id)).not.toContain('Assets:Depot');
    // A period without the unknown month shows the line.
    const known = { from: '2026-02', to: '2026-03' } as const;
    const chart = kontenplanChartConfig({ tree, selected: depot, entries, period: known, today })!;
    expect(chart.series[0].data.map((point) => point.value)).toEqual([1440, 1482.6]);
  });

  it('names the row without a line and the reason in the text line and in the description (D6, D-33)', () => {
    const chart = kontenplanChartConfig({ tree, entries, period, today })!;
    const sentence = 'Ohne Linie: Depot, weil für einen Monat des Zeitraums ein Kurs fehlt.';
    expect(chart.explanation).toBe(sentence);
    expect(chart.description).toBe(
      `Saldo am Monatsende, ${periodText(period)}. Saldo am Ende des Zeitraums: Bank ${formatWholeAmount(5000)}, Broker ${formatWholeAmount(950.4)}, Kreditkarte ${formatWholeAmount(-300)}. ${sentence}`,
    );
    // A period without the unknown month has no such sentence.
    const known = kontenplanChartConfig({ tree, entries, period: { from: '2026-02', to: '2026-03' }, today })!;
    expect(known.explanation).toBeUndefined();
    expect(known.description).not.toContain('Ohne Linie');
  });

  it('names 3 rows without a line at maximum, then the count of the others (D6)', () => {
    // A group with one cash account, which has a line, and `count` accounts with an unknown month.
    const below = (count: number) => {
      const group = [
        account('Assets:Anlage:Verrechnung', 'assets', 50, { monthEnds: ends([50, 50, 50]) }),
        ...Array.from({ length: count }, (_, index) =>
          account(`Assets:Anlage:Depot ${index + 1}`, 'assets', 100, { monthEnds: ends([null, 100, 100]) }),
        ),
      ];
      const many = accountTree({ accounts: group, entries: [], today, period });
      return kontenplanChartConfig({ tree: many, selected: findNode(many, 'Assets:Anlage')!, entries: [], period, today })!.explanation;
    };
    const reason = 'weil für einen Monat des Zeitraums ein Kurs fehlt.';
    expect(below(2)).toBe(`Ohne Linie: Depot 1, Depot 2, ${reason}`);
    expect(below(3)).toBe(`Ohne Linie: Depot 1, Depot 2, Depot 3, ${reason}`);
    expect(below(4)).toBe(`Ohne Linie: Depot 1, Depot 2, Depot 3 und 1 weitere, ${reason}`);
    expect(below(5)).toBe(`Ohne Linie: Depot 1, Depot 2, Depot 3 und 2 weitere, ${reason}`);
  });

  it('explains the point of the running month', () => {
    const year = { from: '2026-01', to: '2026-12' } as const;
    const chart = kontenplanChartConfig({ tree, selected: node('Assets:Bank:Giro'), entries, period: year, today })!;
    expect(chart.explanation).toBe(`Dezember 2026 zeigt den Saldo am ${formatDate(today)}.`);
    // H-35: a text line has 2 sentences at maximum.
    expect(sentenceCount(chart.explanation!)).toBeLessThanOrEqual(NOTE_MAX_SENTENCES);
  });

  it('writes the rows without a line first, then the running month: 2 sentences at maximum (D6, H-35)', () => {
    const year = { from: '2026-01', to: '2026-12' } as const;
    const chart = kontenplanChartConfig({ tree, entries, period: year, today })!;
    expect(chart.explanation).toBe(
      `Ohne Linie: Depot, weil für einen Monat des Zeitraums ein Kurs fehlt. Dezember 2026 zeigt den Saldo am ${formatDate(today)}.`,
    );
    expect(sentenceCount(chart.explanation!)).toBe(NOTE_MAX_SENTENCES);
    // Each case of the text line: no sentence, one of the two, or the two.
    const cases = [
      kontenplanChartConfig({ tree, entries, period, today })!,
      kontenplanChartConfig({ tree, selected: node('Assets:Bank:Giro'), entries, period: year, today })!,
      kontenplanChartConfig({ tree, selected: node('Assets:Bank:Giro'), entries, period, today })!,
    ];
    for (const item of cases) expect(sentenceCount(item.explanation ?? '')).toBeLessThanOrEqual(NOTE_MAX_SENTENCES);
  });

  it('gives the empty state when no row has a line and a row has an unknown month (D5, ST-1, ST-2)', () => {
    const depot = node('Assets:Depot');
    expect(kontenplanChartEmpty({ tree, selected: depot, entries, period, today })).toEqual({
      title: 'Kein Diagramm für diesen Zeitraum',
      body: 'Ohne Linie: Depot, weil für einen Monat des Zeitraums ein Kurs fehlt. Trag den fehlenden Kurs im Chat nach, oder wähl einen anderen Zeitraum.',
    });
    // A chart with a line names the row in its text line: no empty state.
    expect(kontenplanChartEmpty({ tree, entries, period, today })).toBeNull();
    // No unknown month: no chart and no empty state, as before.
    expect(kontenplanChartEmpty({ tree, selected: node('Expenses:Leer'), entries, period, today })).toBeNull();
    expect(kontenplanChartEmpty({ tree, selected: depot, entries, period: { from: '2026-02', to: '2026-03' }, today })).toBeNull();
    // A period of 1 month has no chart (C-3): no empty state.
    expect(kontenplanChartEmpty({ tree, selected: depot, entries, period: { from: '2026-01', to: '2026-01' }, today })).toBeNull();
  });

  it('shows no chart for a period of 1 month, or without data in the period', () => {
    expect(kontenplanChartConfig({ tree, entries, period: { from: '2026-03', to: '2026-03' }, today })).toBeNull();
    expect(kontenplanChartConfig({ tree, selected: node('Expenses:Leer'), entries, period, today })).toBeNull();
  });
});
