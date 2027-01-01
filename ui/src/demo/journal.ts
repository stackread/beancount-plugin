// Entries, events and accounts of the demo household (PT-0): the data of the pages of the section "Konten".
// No EUI component (IM-1) and no real book data (AGENTS.md): each name is invented.
// The entries agree with the transactions of the report: each transaction of the report is one
// entry with a posting on its category and a posting on the current account.
import type { BookAccount, BookAccountType, BookEvent, Category, Entry, MonthEnd, Posting, Transaction, Units } from '../report/types';

/** The current account of the demo household. Each transaction of the report is a payment of it. */
export const DEMO_GIRO = 'Assets:Bank:Giro';
/** An account that the household closed in the demo year. */
export const DEMO_CLOSED_ACCOUNT = 'Assets:Bank:Sparbuch';

/** The account that gives the current account its first balance. */
export const DEMO_OPENING_ACCOUNT = 'Equity:Opening-Balances';
/** An account in units of a fund (F-6). */
export const DEMO_DEPOT = 'Assets:Depot';
/** The credit card of the demo household. */
export const DEMO_CREDIT_CARD = 'Liabilities:Kreditkarte';
/** The loan of the demo household. The monthly rate of the report pays it back. */
export const DEMO_LOAN = 'Liabilities:Kredit';

// The broker and the prices of the demo household (spec #456, D10). This block is apart from the
// other accounts: spec #452 changes them.
/** The cash account of the broker of the demo household. The broker buys its units with this cash. */
export const DEMO_BROKER_CASH = 'Assets:Broker:Verrechnungskonto';
/** The securities account of the broker: units of "ETF". */
export const DEMO_BROKER_SECURITIES = 'Assets:Broker:Wertpapiere';
/** The unit of the securities account of the broker. */
const BROKER_UNIT = 'ETF';
/** The units that the broker buys in each month of the demo year. */
const BROKER_UNITS_PER_MONTH = 2;
/** The day of the month on which the broker buys. */
const BROKER_DAY = 4;

/** One `price` of the book: the price in euro of one unit on a date. */
export interface DemoPrice {
  date: string;
  currency: string;
  price: number;
}

/** The last day of each complete month of the demo year, and the last booked day of Dezember. */
const PRICE_DAYS = ['01-31', '02-28', '03-31', '04-30', '05-31', '06-30', '07-31', '08-31', '09-30', '10-31', '11-30', '12-07'].map((day) => `2026-${day}`);
const ETF_PRICES = [91.2, 92.5, 89.8, 93.1, 94.6, 95.2, 96.9, 95.4, 97.3, 99, 100.2, 98.4];
const FONDS_PRICES = [116.4, 117.1, 115.3, 118.2, 119, 119.8, 120.6, 121, 121.9, 122.7, 123.1, 123.55];

/**
 * The prices of the book in the order of the dates: one price for each month end. "ETF" has a
 * price from the month before the demo year. "FONDS" has a price only from Jänner of the demo
 * year, and the depot holds its units from the month before: the balance of the depot at the end
 * of that month is not known. So the period "Dieses Jahr" shows each line, and a period with the
 * month before shows a row without a line.
 */
export const DEMO_PRICE_HISTORY: readonly DemoPrice[] = [
  { date: '2025-12-31', currency: BROKER_UNIT, price: 90 },
  ...PRICE_DAYS.flatMap((date, index) => [
    { date, currency: BROKER_UNIT, price: ETF_PRICES[index] },
    { date, currency: 'FONDS', price: FONDS_PRICES[index] },
  ]),
];

/** The last price of a unit on or before a date, as the export of the book takes it. `undefined`: no price. */
function priceOn(currency: string, date: string): number | undefined {
  let found: number | undefined;
  for (const item of DEMO_PRICE_HISTORY) if (item.currency === currency && item.date <= date) found = item.price;
  return found;
}

/** The balances of the broker on the day of the opening entry: the cash, and 20 units that cost 1,800 EUR. */
const BROKER_OPENING: Array<{ id: string; text: string; posting: Posting; equity: number }> = [
  { id: 'e-4', text: 'Verrechnungskonto zum Jahresbeginn', posting: { account: DEMO_BROKER_CASH, amount: 3000, currency: 'EUR' }, equity: -3000 },
  { id: 'e-5', text: 'Wertpapiere zum Jahresbeginn', posting: { account: DEMO_BROKER_SECURITIES, amount: 20, currency: BROKER_UNIT }, equity: -1800 },
];

/** The price in euro of each unit that the demo household has: the price on the last booked day. */
export const DEMO_PRICES: Readonly<Record<string, number>> = Object.fromEntries(DEMO_PRICE_HISTORY.map((item) => [item.currency, item.price]));

/**
 * The opening balances of the other accounts on the day of the opening entry, each against the
 * opening account. The depot has 12 units of a fund that cost 1,400 EUR in total. The type
 * `Posting` has no cost, so the depot entry does not balance in each currency as in Beancount.
 */
const OPENING_BALANCES: Array<{ id: string; text: string; posting: Posting; equity: number }> = [
  { id: 'e-1', text: 'Depot zum Jahresbeginn', posting: { account: DEMO_DEPOT, amount: 12, currency: 'FONDS' }, equity: -1400 },
  { id: 'e-2', text: 'Kreditkarte zum Jahresbeginn', posting: { account: DEMO_CREDIT_CARD, amount: -312.4, currency: 'EUR' }, equity: 312.4 },
  { id: 'e-3', text: 'Kredit zum Jahresbeginn', posting: { account: DEMO_LOAN, amount: -18000, currency: 'EUR' }, equity: 18000 },
];

/** The type of an account from the first part of its name. Equity has none: the data have no Equity account. */
const ACCOUNT_TYPES: Readonly<Record<string, BookAccountType>> = {
  Assets: 'assets',
  Liabilities: 'liabilities',
  Income: 'income',
  Expenses: 'expenses',
};

/** The day on which the book starts: each account is opened on it. */
const BOOK_START = '2025-01-01';
/** The day of the entry that gives the current account the opening balance of the demo year. */
const OPENING_DAY = '2025-12-31';
const CLOSED_ON = '2026-02-27';
/** The number of the newest transactions that are not complete: they have the flag "!". */
const OPEN_TRANSACTIONS = 3;

const EVENTS: BookEvent[] = [
  { date: '2025-01-01', type: 'Wohnort', description: 'Wien' },
  { date: '2025-01-01', type: 'Arbeitgeber', description: 'Arbeitgeber GmbH, Vollzeit' },
  { date: '2026-03-01', type: 'Wohnort', description: 'Graz' },
  { date: '2026-03-15', type: 'Versicherung', description: 'Haushaltsversicherung bei Versicherung Ost' },
  { date: '2026-09-01', type: 'Arbeitgeber', description: 'Praxis am Park, 20 Stunden in der Woche' },
];

const euro = (account: string, amount: number): Posting => ({ account, amount, currency: 'EUR' });
const toCents = (value: number): number => Math.round(value * 100) / 100;
const single = (id: string, date: string, type: Entry['type'], account: string, text = ''): Entry => ({
  id,
  date,
  type,
  payee: '',
  text,
  postings: [{ account }],
});

/**
 * The change of the current account by a transaction of the report: an income adds its amount,
 * each other category takes its amount.
 */
function giroChange(transaction: Transaction, income: ReadonlySet<string>): number {
  return income.has(transaction.account) ? transaction.amount : -transaction.amount;
}

/**
 * The entries of the demo household in the order of the dates: the opened accounts, the entries of
 * the opening balances, one transaction for each transaction of the report, a balance check on the
 * first day of each month from February, a purchase of the broker in each month, a closed account,
 * a document and a note. The postings on the current account add up to each balance check. The
 * narration of a transaction of the report is the label of its category.
 */
export function demoEntries(categories: Category[], transactions: Transaction[], openingBalance: number): Entry[] {
  const income = new Set(categories.filter((category) => category.kind === 'income').map((category) => category.account));
  const labels = new Map(categories.map((category) => [category.account, category.label]));
  const openings = [...OPENING_BALANCES, ...BROKER_OPENING];
  const others = openings.map((opening) => opening.posting.account);
  const accounts = [...new Set([DEMO_GIRO, DEMO_CLOSED_ACCOUNT, DEMO_OPENING_ACCOUNT, ...others, ...categories.map((category) => category.account)])];

  const entries: Entry[] = accounts.map((account, index) => single(`o-${index + 1}`, BOOK_START, 'open', account));
  entries.push({
    id: 't-000',
    date: OPENING_DAY,
    type: 'transaction',
    flag: '*',
    payee: '',
    text: 'Saldo zum Jahresbeginn',
    postings: [euro(DEMO_GIRO, openingBalance), euro(DEMO_OPENING_ACCOUNT, -openingBalance)],
  });
  for (const opening of openings) {
    entries.push({
      id: opening.id,
      date: OPENING_DAY,
      type: 'transaction',
      flag: '*',
      payee: '',
      text: opening.text,
      postings: [opening.posting, euro(DEMO_OPENING_ACCOUNT, opening.equity)],
    });
  }

  // A balance check tells the balance at the start of its day: it is before the transactions of
  // its day, as in a book that Beancount loads.
  const year = transactions[0]?.date.slice(0, 4);
  const lastMonth = Number(transactions[transactions.length - 1]?.date.slice(5, 7) ?? 0);
  for (let month = 2; month <= lastMonth; month += 1) {
    const date = `${year}-${String(month).padStart(2, '0')}-01`;
    const before = transactions.filter((transaction) => transaction.date < date);
    const balance = before.reduce((sum, transaction) => sum + giroChange(transaction, income), openingBalance);
    entries.push({ id: `s-${month}`, date, type: 'balance', payee: '', text: '', postings: [euro(DEMO_GIRO, toCents(balance))] });
  }

  transactions.forEach((transaction, index) => {
    const change = giroChange(transaction, income);
    entries.push({
      id: `t-${String(index + 1).padStart(3, '0')}`,
      date: transaction.date,
      type: 'transaction',
      flag: index >= transactions.length - OPEN_TRANSACTIONS ? '!' : '*',
      payee: transaction.payee,
      text: labels.get(transaction.account) ?? '',
      // The category gets the other sign: an expense grows, an income is negative.
      postings: [euro(transaction.account, toCents(-change)), euro(DEMO_GIRO, toCents(change))],
    });
  });

  // The broker buys units with its cash in each month, at the last price of the book (spec #456, D10).
  const lastDate = transactions[transactions.length - 1]?.date ?? '';
  for (let month = 1; month <= lastMonth; month += 1) {
    const date = `${year}-${String(month).padStart(2, '0')}-${String(BROKER_DAY).padStart(2, '0')}`;
    const price = priceOn(BROKER_UNIT, date);
    if (date > lastDate || price === undefined) continue;
    entries.push({
      id: `b-${month}`,
      date,
      type: 'transaction',
      flag: '*',
      // No payee: the row of the entry shows the text, as for an opening balance.
      payee: '',
      text: `Kauf von ${BROKER_UNITS_PER_MONTH} ${BROKER_UNIT}`,
      postings: [
        { account: DEMO_BROKER_SECURITIES, amount: BROKER_UNITS_PER_MONTH, currency: BROKER_UNIT },
        euro(DEMO_BROKER_CASH, toCents(-BROKER_UNITS_PER_MONTH * price)),
      ],
    });
  }

  entries.push(
    single('c-1', CLOSED_ON, 'close', DEMO_CLOSED_ACCOUNT),
    single('d-1', '2026-10-05', 'document', 'Expenses:Wohnen:Miete', 'Mietvertrag.pdf'),
    single('n-1', '2026-11-18', 'note', 'Expenses:Wohnen:Energie', 'Jahresabrechnung Strom kommt im Jänner'),
  );
  // The sort keeps the order of entries of one day.
  return entries.sort((a, b) => a.date.localeCompare(b.date));
}

/** The last day of a month: "2026-02" gives "2026-02-28". */
function lastDayOf(month: string): string {
  return new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).toISOString().slice(0, 10);
}

/** The month after a month: "2025-12" gives "2026-01". */
function nextMonth(month: string): string {
  return new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 1)).toISOString().slice(0, 7);
}

/**
 * The positions of an account at the end of a day: the sum of the postings of its transactions up
 * to that day, for each currency, in the order of the currencies, without a position of 0.
 */
function positionsOn(entries: readonly Entry[], account: string, day: string): Array<[string, number]> {
  const held = new Map<string, number>();
  for (const entry of entries) {
    if (entry.type !== 'transaction' || entry.date > day) continue;
    for (const posting of entry.postings) {
      if (posting.account === account) held.set(posting.currency!, (held.get(posting.currency!) ?? 0) + posting.amount!);
    }
  }
  return [...held].filter(([, amount]) => amount !== 0).sort(([a], [b]) => a.localeCompare(b));
}

/**
 * The value in euro of positions at the end of a day. Units count at the last price on or before
 * the day. `null`: a position has no such price, as in the export of the book.
 */
function valueOn(positions: ReadonlyArray<[string, number]>, day: string): number | null {
  let balance = 0;
  for (const [currency, amount] of positions) {
    const price = currency === 'EUR' ? 1 : priceOn(currency, day);
    if (price === undefined) return null;
    balance += amount * price;
  }
  return toCents(balance) + 0;
}

/**
 * The balance of an account at the end of each month, from the month of its first posting to the
 * month of `today`, as the tool `report_book` gives it (spec #456, D3). The month of `today` ends
 * at `today`. A category and an account without a posting have an empty list. The server
 * calculates this list for a real book. The demo household calculates it here (D10).
 */
function demoMonthEnds(entries: readonly Entry[], account: string, type: BookAccountType, today: string): MonthEnd[] {
  if (type === 'income' || type === 'expenses') return [];
  const first = entries.find((entry) => entry.type === 'transaction' && entry.date <= today && entry.postings.some((posting) => posting.account === account));
  if (!first) return [];
  const monthEnds: MonthEnd[] = [];
  for (let month = first.date.slice(0, 7); month <= today.slice(0, 7); month = nextMonth(month)) {
    const end = lastDayOf(month) < today ? lastDayOf(month) : today;
    monthEnds.push({ month, balance: valueOn(positionsOn(entries, account, end), end) });
  }
  return monthEnds;
}

/**
 * The accounts of the demo household with their balances at the end of `today`, in the order of
 * the account names, as tools/export_report_ui.py writes them: each opened account except Equity.
 * The balance is the sum of the postings of the transactions up to `today`. Units count at their
 * last price (`DEMO_PRICE_HISTORY`). Each account has its month ends (`demoMonthEnds`).
 */
export function demoAccounts(entries: Entry[], today: string): BookAccount[] {
  const closed = new Map(entries.filter((entry) => entry.type === 'close').map((entry) => [entry.postings[0].account, entry.date]));
  const accounts: BookAccount[] = [];
  for (const entry of entries.filter((item) => item.type === 'open')) {
    const account = entry.postings[0].account;
    const type = ACCOUNT_TYPES[account.split(':')[0]];
    if (!type) continue;
    const positions = positionsOn(entries, account, today);
    const units: Units[] = positions.filter(([currency]) => currency !== 'EUR').map(([currency, amount]) => ({ amount, currency }));
    accounts.push({
      account,
      type,
      open: entry.date,
      close: closed.get(account) ?? null,
      balance: valueOn(positions, today),
      units,
      monthEnds: demoMonthEnds(entries, account, type, today),
    });
  }
  return accounts.sort((a, b) => a.account.localeCompare(b.account));
}

/** The events of the demo household in the order of the dates: 5 events of 3 types. */
export function demoEvents(): BookEvent[] {
  return EVENTS.map((event) => ({ ...event }));
}
