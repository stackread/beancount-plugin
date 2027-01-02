// The pure functions of the details of an account (spec #459, D14). KontenplanPage.test.tsx checks
// the flyout on the page.
import { describe, expect, it } from 'vitest';
import { LAST_BOOKINGS, PLACEHOLDER_OPEN_DATE, bookingsTitle, entriesHash } from './AccountDetails';
import { accountsOfHash, periodOfHash } from './IstPage';

describe('entriesHash (D14)', () => {
  const today = '2026-12-07';

  it('has no period when the newest entry is in the running year: "Ist" shows "Dieses Jahr"', () => {
    expect(entriesHash('Assets:Bank:Giro', '2026', today)).toBe('#konten/ist?konto=Assets:Bank:Giro');
  });

  it('has no period for a row without an entry', () => {
    expect(entriesHash('Assets:Bargeld', undefined, today)).toBe('#konten/ist?konto=Assets:Bargeld');
  });

  it('has the calendar year of the newest entry when it is not the running year', () => {
    expect(entriesHash('Liabilities:Kreditkarte', '2025', today)).toBe('#konten/ist?von=2025-01&bis=2025-12&konto=Liabilities:Kreditkarte');
    expect(entriesHash('Assets:Alt', '2019', today)).toBe('#konten/ist?von=2019-01&bis=2019-12&konto=Assets:Alt');
  });

  it('writes an address that the page "Ist" reads back', () => {
    const subPath = entriesHash('Expenses:Wohnen:Miete', '2025', today).slice('#konten/ist'.length);
    expect(accountsOfHash(subPath)).toEqual(['Expenses:Wohnen:Miete']);
    expect(periodOfHash(subPath, today.slice(0, 7))).toEqual({ from: '2025-01', to: '2025-12' });
    const withoutPeriod = entriesHash('Expenses:Wohnen:Miete', '2026', today).slice('#konten/ist'.length);
    expect(accountsOfHash(withoutPeriod)).toEqual(['Expenses:Wohnen:Miete']);
    expect(periodOfHash(withoutPeriod, today.slice(0, 7))).toBeUndefined();
  });

  it('keeps the name readable and encodes a character that the address needs', () => {
    expect(entriesHash('Expenses:Essen & Trinken', '2026', today)).toBe('#konten/ist?konto=Expenses:Essen%20%26%20Trinken');
  });
});

describe('bookingsTitle (D14)', () => {
  it('tells the two numbers for more bookings than the flyout shows (F-13)', () => {
    expect(LAST_BOOKINGS).toBe(10);
    expect(bookingsTitle(358)).toBe('Die letzten 10 von 358 Buchungen');
    expect(bookingsTitle(11)).toBe('Die letzten 10 von 11 Buchungen');
    expect(bookingsTitle(1234)).toBe('Die letzten 10 von 1.234 Buchungen');
  });

  it('tells the number alone when the flyout shows each booking', () => {
    expect(bookingsTitle(10)).toBe('10 Buchungen');
    expect(bookingsTitle(3)).toBe('3 Buchungen');
    expect(bookingsTitle(0)).toBe('0 Buchungen');
  });

  it('writes one booking in the singular', () => {
    expect(bookingsTitle(1)).toBe('1 Buchung');
  });
});

describe('PLACEHOLDER_OPEN_DATE (D13)', () => {
  it('is the date that the plugin writes for an account that it opens', () => {
    expect(PLACEHOLDER_OPEN_DATE).toBe('1970-01-01');
  });
});
