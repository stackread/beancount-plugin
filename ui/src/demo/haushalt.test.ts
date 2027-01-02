import { describe, expect, it } from 'vitest';
import { categoryRows, hasBudget, hasTransactions } from '../report/model';
import { entriesOfAccount, entriesOfPeriod } from '../report/entries';
import { parseLocalBook } from '../report/localBook';
import { DEMO_HOUSEHOLD_TODAY, demoHousehold } from './haushalt';
import {
  DEMO_BROKER_CASH,
  DEMO_BROKER_SECURITIES,
  DEMO_CLOSED_ACCOUNT,
  DEMO_DEPOT,
  DEMO_GIRO,
  DEMO_OPENING_ACCOUNT,
  DEMO_PRICE_HISTORY,
  DEMO_PRICES,
} from './journal';

/** The months of the demo year up to the month of the last booked day. */
const DEMO_MONTHS = ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12'].map((month) => `2026-${month}`);
/** `true` for a transaction of the broker: it is not a transaction of the report. */
const isOfBroker = (entry: { postings: Array<{ account: string }> }) => entry.postings.some((posting) => posting.account.startsWith('Assets:Broker:'));

describe('demoHousehold', () => {
  it('gives the same book on each load', () => {
    expect(demoHousehold()).toEqual(demoHousehold());
  });

  it('has the year 2026, booked up to 7. Dezember 2026, in whole cents', () => {
    const book = demoHousehold();
    expect(book.year).toBe(2026);
    expect(book.today).toBe('2026-12-07');
    expect(book.transactions.length).toBeGreaterThan(200);
    for (const transaction of book.transactions) {
      expect(transaction.date >= '2026-01-01' && transaction.date <= DEMO_HOUSEHOLD_TODAY).toBe(true);
      expect(transaction.amount).toBeGreaterThan(0);
      expect(Math.round(transaction.amount * 100)).toBeCloseTo(transaction.amount * 100, 6);
    }
  });

  it('has a budget of 12 values for each category, expenses in 3 groups and income', () => {
    const book = demoHousehold();
    expect(hasTransactions(book)).toBe(true);
    expect(hasBudget(book)).toBe(true);
    for (const category of book.categories) expect(category.budget).toHaveLength(12);
    const groups = new Set(categoryRows(book, 'expense').map((row) => row.category.group));
    expect([...groups].sort()).toEqual(['Fixkosten', 'Sparen und Kredit', 'Variabel']);
    expect(categoryRows(book, 'income').length).toBeGreaterThan(0);
  });

  it('has a note and a schedule only for a category of the book', () => {
    const book = demoHousehold();
    const accounts = new Set(book.categories.map((category) => category.account));
    for (const note of book.notes) expect(accounts.has(note.account)).toBe(true);
    for (const schedule of book.schedules) expect(accounts.has(schedule.account)).toBe(true);
  });

  it('has entries of each of the 6 types and 5 events of 3 types', () => {
    const book = demoHousehold();
    const types = new Set(book.entries.map((entry) => entry.type));
    expect([...types].sort()).toEqual(['balance', 'close', 'document', 'note', 'open', 'transaction']);
    expect(book.events).toHaveLength(5);
    expect(new Set(book.events.map((event) => event.type)).size).toBe(3);
    // The validator of a local book accepts the demo data.
    expect(parseLocalBook(JSON.stringify(book))).toEqual({ book });
  });

  it('has entries with a unique id in the order of the dates, in each of the 12 months', () => {
    const { entries, events } = demoHousehold();
    expect(new Set(entries.map((entry) => entry.id)).size).toBe(entries.length);
    expect(entries.map((entry) => entry.date)).toEqual(entries.map((entry) => entry.date).sort());
    expect(events.map((event) => event.date)).toEqual(events.map((event) => event.date).sort());
    for (let month = 1; month <= 12; month += 1) {
      const key = `2026-${String(month).padStart(2, '0')}`;
      const ofMonth = entriesOfPeriod(entries, key, key);
      expect(ofMonth.some((entry) => entry.type === 'transaction')).toBe(true);
    }
  });

  it('has one transaction entry for each transaction of the report, with 2 postings that add up to 0', () => {
    const book = demoHousehold();
    const kinds = new Map(book.categories.map((category) => [category.account, category.kind]));
    const labels = new Map(book.categories.map((category) => [category.account, category.label]));
    // The broker has its own transactions (spec #456, D10): they are not in the report.
    const all = book.entries.filter((entry) => entry.type === 'transaction' && !isOfBroker(entry));
    const [opening] = all;
    const transactions = all.filter((entry) => entry.date >= '2026-01-01');
    // The other transactions before the year give the other accounts their opening balances.
    // The depot has 4 of them, one for each position (spec #452).
    expect(all.filter((entry) => entry.date < '2026-01-01')).toHaveLength(7);
    expect(book.entries.filter((entry) => entry.date < '2026-01-01' && isOfBroker(entry) && entry.type === 'transaction')).toHaveLength(2);
    // The first transaction gives the current account the opening balance of the report.
    expect([opening.date < '2026-01-01', opening.postings]).toEqual([
      true,
      [
        { account: DEMO_GIRO, amount: book.openingBalance, currency: 'EUR' },
        { account: DEMO_OPENING_ACCOUNT, amount: -book.openingBalance, currency: 'EUR' },
      ],
    ]);
    expect(transactions).toHaveLength(book.transactions.length);
    transactions.forEach((entry, index) => {
      const source = book.transactions[index];
      expect(entry.text).toBe(labels.get(source.account));
      const [category, giro] = entry.postings;
      expect(entry.postings).toHaveLength(2);
      expect([entry.date, entry.payee, category.account, giro.account]).toEqual([source.date, source.payee, source.account, DEMO_GIRO]);
      // An income is negative on its category and adds to the current account.
      expect(giro.amount).toBe(kinds.get(source.account) === 'income' ? source.amount : -source.amount);
      expect(category.amount).toBe(-giro.amount!);
      expect([category.currency, giro.currency]).toEqual(['EUR', 'EUR']);
    });
    // Some transactions are complete and some are open.
    expect(new Set(transactions.map((entry) => entry.flag))).toEqual(new Set(['*', '!']));
  });

  it('has balance checks that agree with the transactions of the current account', () => {
    const book = demoHousehold();
    const checks = book.entries.filter((entry) => entry.type === 'balance');
    expect(checks.map((entry) => entry.date.slice(5))).toEqual(
      ['02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12'].map((month) => `${month}-01`),
    );
    for (const check of checks) {
      // The balance at the start of the day: the postings of each transaction before the check in the list.
      const before = book.entries.slice(0, book.entries.indexOf(check));
      expect(before.every((entry) => entry.date < check.date)).toBe(true);
      const sum = entriesOfAccount(before, DEMO_GIRO)
        .filter((entry) => entry.type === 'transaction')
        .reduce((total, entry) => total + entry.postings.find((posting) => posting.account === DEMO_GIRO)!.amount!, 0);
      expect(check.postings).toEqual([{ account: DEMO_GIRO, amount: Math.round(sum * 100) / 100, currency: 'EUR' }]);
    }
  });

  it('opens each account of an entry before its first other entry, and closes one account', () => {
    const { entries } = demoHousehold();
    const opened = new Map(entries.filter((entry) => entry.type === 'open').map((entry) => [entry.postings[0].account, entry.date]));
    for (const entry of entries) {
      for (const posting of entry.postings) expect(opened.get(posting.account)! <= entry.date).toBe(true);
    }
    const closed = entries.filter((entry) => entry.type === 'close');
    expect(closed.map((entry) => entry.postings[0].account)).toEqual([DEMO_CLOSED_ACCOUNT]);
    // No entry after the close is on the closed account.
    expect(entriesOfAccount(entries, DEMO_CLOSED_ACCOUNT).at(-1)).toBe(closed[0]);
  });

  it('has accounts of each of the 4 types, a closed account, an account in units, and no Equity account', () => {
    const { accounts, entries } = demoHousehold();
    expect(parseLocalBook(JSON.stringify(demoHousehold()))).toEqual({ book: demoHousehold() });
    expect(new Set(accounts.map((account) => account.type))).toEqual(new Set(['assets', 'liabilities', 'income', 'expenses']));
    expect(accounts.some((account) => account.account.startsWith('Equity'))).toBe(false);
    const opened = entries.filter((entry) => entry.type === 'open' && !entry.postings[0].account.startsWith('Equity'));
    expect(accounts).toHaveLength(opened.length);
    expect(accounts.map((account) => account.account)).toEqual(accounts.map((account) => account.account).sort());
    const closed = accounts.filter((account) => account.close !== null);
    expect(closed.map((account) => [account.account, account.balance])).toEqual([[DEMO_CLOSED_ACCOUNT, 0]]);
    const depot = accounts.find((account) => account.account === DEMO_DEPOT)!;
    // 4 positions in the order of their codes, so that the tree shows an account with more
    // than one position (spec #452).
    expect(depot.units).toEqual([
      { amount: 3.5, currency: 'AKTIEA' },
      { amount: 40, currency: 'AKTIEB' },
      { amount: 12, currency: 'FONDS' },
      { amount: 0.25, currency: 'GOLD' },
    ]);
    const value = depot.units.reduce((sum, unit) => sum + unit.amount * DEMO_PRICES[unit.currency], 0);
    expect(depot.balance).toBe(Math.round(value * 100) / 100);
    expect(depot.balance).toBe(2663.15);
    const securities = accounts.find((account) => account.account === DEMO_BROKER_SECURITIES)!;
    expect(accounts.filter((account) => account.units.length > 0)).toEqual([securities, depot]);
  });

  it('has a broker with a cash account and a securities account that buys units with its cash in each month (spec #456, D10)', () => {
    const { accounts, entries } = demoHousehold();
    const purchases = entries.filter((entry) => entry.type === 'transaction' && entry.date >= '2026-01-01' && isOfBroker(entry));
    expect(purchases.map((entry) => entry.date.slice(0, 7))).toEqual(DEMO_MONTHS);
    for (const purchase of purchases) {
      const [units, cash] = purchase.postings;
      expect([units.account, units.currency, cash.account, cash.currency]).toEqual([DEMO_BROKER_SECURITIES, 'ETF', DEMO_BROKER_CASH, 'EUR']);
      expect(units.amount).toBeGreaterThan(0);
      expect(cash.amount).toBeLessThan(0);
    }
    const cash = accounts.find((account) => account.account === DEMO_BROKER_CASH)!;
    const securities = accounts.find((account) => account.account === DEMO_BROKER_SECURITIES)!;
    // 20 units at the start of the year and 2 units in each of the 12 months, at the last price.
    expect(securities.units).toEqual([{ amount: 44, currency: 'ETF' }]);
    expect(securities.balance).toBe(4329.6);
    expect(DEMO_PRICES.ETF).toBe(98.4);
    expect(cash.units).toEqual([]);
    expect(cash.balance).toBeGreaterThan(0);
    expect(cash.balance).toBeLessThan(3000);
  });

  it('has a price for each month end: "ETF" from the month before the demo year, each position of the depot only from Jänner', () => {
    const monthsOf = (currency: string) => DEMO_PRICE_HISTORY.filter((item) => item.currency === currency).map((item) => item.date.slice(0, 7));
    expect(monthsOf('ETF')).toEqual(['2025-12', ...DEMO_MONTHS]);
    for (const unit of ['FONDS', 'AKTIEA', 'AKTIEB', 'GOLD']) expect(monthsOf(unit)).toEqual(DEMO_MONTHS);
    expect(DEMO_PRICE_HISTORY.map((item) => item.date)).toEqual(DEMO_PRICE_HISTORY.map((item) => item.date).sort());
    // The price of a complete month is on its last day. The running month has the last booked day.
    for (const item of DEMO_PRICE_HISTORY) {
      const lastDay = new Date(Date.UTC(Number(item.date.slice(0, 4)), Number(item.date.slice(5, 7)), 0)).toISOString().slice(0, 10);
      expect(item.date).toBe(item.date.startsWith('2026-12') ? DEMO_HOUSEHOLD_TODAY : lastDay);
    }
  });

  it('has a price on or before each month end of the demo year for each unit that an account holds in the demo year', () => {
    const { accounts, entries } = demoHousehold();
    // The end of a complete month is its last day. The running month ends at the last booked day.
    const monthEnds = DEMO_MONTHS.map((month) => {
      const lastDay = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).toISOString().slice(0, 10);
      return lastDay < DEMO_HOUSEHOLD_TODAY ? lastDay : DEMO_HOUSEHOLD_TODAY;
    });
    const missing: string[] = [];
    let positions = 0;
    for (const { account } of accounts) {
      const held = new Set<string>();
      for (const end of monthEnds) {
        const units = new Map<string, number>();
        for (const entry of entries) {
          if (entry.type !== 'transaction' || entry.date > end) continue;
          for (const posting of entry.postings) {
            if (posting.account !== account || posting.currency === 'EUR') continue;
            units.set(posting.currency!, (units.get(posting.currency!) ?? 0) + posting.amount!);
          }
        }
        for (const [unit, amount] of units) if (amount !== 0) held.add(unit);
      }
      positions += held.size;
      for (const unit of held) {
        for (const end of monthEnds) {
          const hasPrice = DEMO_PRICE_HISTORY.some((item) => item.currency === unit && item.date <= end);
          if (!hasPrice) missing.push(`${account} holds "${unit}": DEMO_PRICE_HISTORY has no price of "${unit}" on or before ${end}.`);
        }
      }
    }
    // The 4 positions of the depot and "ETF" of the broker.
    expect(positions).toBeGreaterThanOrEqual(5);
    // A new position needs a price for each month end of the demo year. Else its row has no line.
    expect(missing).toEqual([]);
  });

  it('has the month ends of each account, from the month of its first posting to the month of today (D3)', () => {
    const { accounts, entries } = demoHousehold();
    const ends = (name: string) => accounts.find((account) => account.account === name)!.monthEnds;
    for (const account of accounts) {
      const isCategory = account.type === 'income' || account.type === 'expenses';
      const first = entries.find((entry) => entry.type === 'transaction' && entry.postings.some((posting) => posting.account === account.account));
      if (isCategory || !first) {
        expect(account.monthEnds).toEqual([]);
        continue;
      }
      const months = account.monthEnds.map((item) => item.month);
      expect(months).toEqual(['2025-12', ...DEMO_MONTHS].filter((month) => month >= first.date.slice(0, 7)));
      // The month of today ends today: its balance is the balance of the account.
      expect(account.monthEnds.at(-1)!.balance).toBe(account.balance);
    }
    expect(ends(DEMO_CLOSED_ACCOUNT)).toEqual([]);
    expect(ends('Assets:Sparkonto').slice(0, 3)).toEqual([
      { month: '2026-01', balance: 400 },
      { month: '2026-02', balance: 800 },
      { month: '2026-03', balance: 1200 },
    ]);
    expect(ends('Liabilities:Kredit').slice(0, 3)).toEqual([
      { month: '2025-12', balance: -18000 },
      { month: '2026-01', balance: -17680 },
      { month: '2026-02', balance: -17360 },
    ]);
    // 20 units at 90,00 in Dezember 2025; 22 units at 91,20 in Jänner 2026.
    expect(ends(DEMO_BROKER_SECURITIES).slice(0, 2)).toEqual([
      { month: '2025-12', balance: 1800 },
      { month: '2026-01', balance: 2006.4 },
    ]);
    // The purchase of Jänner: 2 units at the price of the end of Dezember, 90,00.
    expect(ends(DEMO_BROKER_CASH).slice(0, 2)).toEqual([
      { month: '2025-12', balance: 3000 },
      { month: '2026-01', balance: 2820 },
    ]);
  });

  it('has no price for "Depot" in the month before the demo year: that month end is not known, each later one is', () => {
    const depot = demoHousehold().accounts.find((account) => account.account === DEMO_DEPOT)!;
    const [before, ...year] = depot.monthEnds;
    expect(before).toEqual({ month: '2025-12', balance: null });
    expect(year.map((item) => item.month)).toEqual(DEMO_MONTHS);
    expect(year.every((item) => item.balance !== null && item.balance > 0)).toBe(true);
    // The 4 positions at the prices of the end of Jänner.
    expect(year[0].balance).toBe(2557.15);
  });

  it('has month ends that agree with the balance checks: a check on the first day of a month is the month end before it', () => {
    const { accounts, entries } = demoHousehold();
    const checks = entries.filter((entry) => entry.type === 'balance');
    expect(checks.length).toBeGreaterThan(0);
    for (const check of checks) {
      expect(check.date.slice(8)).toBe('01');
      const [{ account, amount, currency }] = check.postings;
      expect(currency).toBe('EUR');
      const before = new Date(Date.UTC(Number(check.date.slice(0, 4)), Number(check.date.slice(5, 7)) - 1, 0)).toISOString().slice(0, 7);
      const monthEnd = accounts.find((item) => item.account === account)!.monthEnds.find((item) => item.month === before);
      expect(monthEnd).toEqual({ month: before, balance: amount });
    }
  });

  it('gives the current account the sum of its postings up to today', () => {
    const { accounts, entries, today } = demoHousehold();
    const sum = entries
      .filter((entry) => entry.type === 'transaction' && entry.date <= today)
      .flatMap((entry) => entry.postings)
      .filter((posting) => posting.account === DEMO_GIRO)
      .reduce((total, posting) => total + posting.amount!, 0);
    expect(accounts.find((account) => account.account === DEMO_GIRO)!.balance).toBe(Math.round(sum * 100) / 100);
    // An income has the sign of the book: it is negative.
    expect(accounts.find((account) => account.account === 'Income:Gehalt:Vollzeit')!.balance).toBeLessThan(0);
  });
});
