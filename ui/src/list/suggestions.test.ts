// Tests of the suggestions of the search field (spec #451, Q18 and Q19). `|` in a text is the cursor.
import { describe, expect, it } from 'vitest';
import { parseQuery, queryFields } from './querySyntax';
import { applySuggestion, suggest } from './suggestions';
import type { SearchSchema } from './types';

interface Row {
  date: string;
  month: string;
  payee: string;
  tags: string[];
  amount: number;
  count: number;
  status: 'open' | 'done';
  group: string;
}

const row = (values: Partial<Row>): Row => ({
  date: '2026-11-03',
  month: '2026-11',
  payee: 'Supermarkt Nord',
  tags: [],
  amount: -12.5,
  count: 1,
  status: 'done',
  group: 'Haushalt',
  ...values,
});

const rows: Row[] = [
  row({ payee: 'Bäckerei', status: 'open' }),
  row({ payee: 'Supermarkt Nord', tags: ['Geschenk', 'Urlaub'] }),
  row({ payee: 'Supermarkt Nord', tags: ['Urlaub'] }),
  row({ payee: 'Auto', group: 'Auto' }),
  row({ payee: 'Autoversicherung', group: '' }),
];

const schema: SearchSchema<Row> = {
  texts: { singular: 'Eintrag', plural: 'Einträge', searchPlaceholder: 'Einträge durchsuchen' },
  columns: [
    { field: 'date', name: 'Datum', type: 'date' },
    { field: 'month', name: 'Monat', type: 'month' },
    { field: 'payee', name: 'Empfänger', type: 'text' },
    { field: 'tags', name: 'Schlagwörter', type: 'tags' },
    { field: 'status', name: 'Status', type: 'status' },
    { field: 'count', name: 'Anzahl', type: 'number' },
    { field: 'amount', name: 'Betrag', type: 'amount' },
  ],
  searchFields: ['payee'],
  filters: [{ field: 'group', label: 'Gruppe' }],
  status: {
    field: 'status',
    display: 'badge',
    values: { open: { label: 'Zu prüfen', severity: 'warning' }, done: { label: 'Gebucht', severity: 'good' } },
  },
};
const fields = queryFields(schema);

function at(marked: string, items = rows) {
  const cursor = marked.indexOf('|');
  const text = marked.replace('|', '');
  return { text, result: suggest({ text, cursor, schema, fields, items }) };
}
const list = (marked: string) => at(marked).result?.rows.map((entry) => entry.text) ?? null;
/** The text after the selection of the row with this text, with `|` at the new cursor. */
function select(marked: string, choice: string): string {
  const { text, result } = at(marked);
  const chosen = result!.rows.find((entry) => entry.text === choice)!;
  const next = applySuggestion(text, result!, chosen)!;
  return `${next.text.slice(0, next.cursor)}|${next.text.slice(next.cursor)}`;
}

describe('the fields', () => {
  it('shows each field of the table with its type in an empty text, and selects none', () => {
    const { result } = at('|');
    expect(result).toMatchObject({ title: 'Felder', isPreselected: false });
    expect(result!.rows.map(({ text, type, description }) => [text, type, description])).toEqual([
      ['datum', 'date', 'Datum'],
      ['monat', 'date', 'Monat'],
      ['empfänger', 'string', 'Text'],
      ['schlagwörter', 'string', 'Schlagwort'],
      ['status', 'string', 'Status'],
      ['anzahl', 'number', 'Zahl'],
      ['betrag', 'number', 'Betrag'],
      ['gruppe', 'string', 'Text'],
    ]);
  });

  it('shows the fields that match a part of the name, the names that start with it first', () => {
    expect(list('sta|')).toEqual(['status']);
    expect(list('a|')).toEqual(['anzahl', 'datum', 'monat', 'empfänger', 'schlagwörter', 'status', 'betrag']);
    expect(at('sta|').result!.isPreselected).toBe(true);
  });

  it('accepts any case and the form without umlauts (P-6)', () => {
    expect(list('Empfae|')).toEqual(['empfänger']);
    expect(list('EMPFÄ|')).toEqual(['empfänger']);
  });

  it('starts again after a space, a parenthesis and a minus', () => {
    expect(list('rewe |')).toHaveLength(8);
    expect(list('(sta|')).toEqual(['status']);
    expect(list('(status:gebucht ODER emp|')).toEqual(['empfänger']);
    expect(list('-sta|')).toEqual(['status']);
  });

  it('has no suggestion for free text, a keyword and a text that no field has', () => {
    for (const text of ['supermarkt|', '12|', '"sta|', '"zwei wörter"|', 'ODER|', '(status:gebucht)|']) expect(list(text), text).toBeNull();
  });

  it('has no suggestion directly before a word: a selection would change that word', () => {
    expect(list('|rewe')).toBeNull();
    expect(list('| rewe')).toHaveLength(8);
  });
});

describe('the operators', () => {
  it('shows the operators of a text field after its full name', () => {
    const { result } = at('status|');
    expect(result).toMatchObject({ title: 'Vergleich', isPreselected: true });
    expect(result!.rows.map(({ text, type, description }) => [text, type, description])).toEqual([
      ['status:', 'operator', 'enthält'],
      ['status=', 'operator', 'ist genau'],
    ]);
  });

  it('does not offer "enthält" for a number field', () => {
    for (const field of ['betrag', 'anzahl']) {
      const { result } = at(`${field}|`);
      expect(result!.rows.map((entry) => entry.text)).toEqual(['=', '>', '>=', '<', '<='].map((sign) => `${field}${sign}`));
      expect(result!.rows.map((entry) => entry.description)).not.toContain('enthält');
    }
  });

  it('offers each operator for a date field', () => {
    expect(list('datum|')).toEqual([':', '=', '>', '>=', '<', '<='].map((sign) => `datum${sign}`));
  });
});

describe('the values', () => {
  it('shows the values of the rows, the most frequent first, and the text of a status', () => {
    const { result } = at('empfänger:|');
    expect(result).toMatchObject({ title: 'Werte', isPreselected: true });
    expect(result!.rows.map((entry) => entry.text)).toEqual(['Supermarkt Nord', 'Auto', 'Autoversicherung', 'Bäckerei']);
    expect(result!.rows.every((entry) => entry.type === 'value')).toBe(true);
    expect(list('status:|')).toEqual(['Gebucht', 'Zu prüfen']);
    expect(list('schlagwörter=|')).toEqual(['Urlaub', 'Geschenk']);
  });

  it('leaves out an empty value', () => {
    expect(list('gruppe:|')).toEqual(['Haushalt', 'Auto']);
  });

  it('shows the values that contain the typed part, also in quotes', () => {
    expect(list('empfänger:auto|')).toEqual(['Autoversicherung']);
    expect(list('empfänger:NORD|')).toEqual(['Supermarkt Nord']);
    expect(list('status:"zu p|')).toEqual(['Zu prüfen']);
    expect(list('status:xyz|')).toBeNull();
  });

  it('selects no row when the typed value is complete, so that Enter does not change it', () => {
    expect(at('empfänger:auto|').result!.isPreselected).toBe(false);
    expect(at('empfänger:aut|').result!.isPreselected).toBe(true);
    expect(list('status:gebucht|')).toBeNull();
  });

  it('shows 8 values at maximum', () => {
    const many = Array.from({ length: 20 }, (_, index) => row({ payee: `Geschäft ${index}` }));
    expect(at('empfänger:|', many).result!.rows).toHaveLength(8);
  });

  it('shows the format of a value for an amount, a number, a date and a month, without an action', () => {
    const format = (text: string) => at(text).result!.rows.map((entry) => [entry.text, entry.description]);
    expect(at('betrag>|').result).toMatchObject({ title: 'Format', isPreselected: false });
    expect(format('betrag>|')).toEqual([['12,50', 'Betrag']]);
    expect(format('anzahl>=|')).toEqual([['12', 'Zahl']]);
    expect(format('datum:|')).toEqual([
      ['07.12.2026', 'Tag'],
      ['11.2026', 'Monat'],
      ['2026', 'Jahr'],
    ]);
    expect(format('monat>=|')).toEqual([
      ['11.2026', 'Monat'],
      ['2026', 'Jahr'],
    ]);
    expect(at('datum:|').result!.rows.every((entry) => entry.insert === undefined)).toBe(true);
    expect(list('betrag>1|')).toBeNull();
  });

  it('has no suggestion for an unknown field and for an operator that the field does not read', () => {
    expect(list('farbe:|')).toBeNull();
    expect(list('status>|')).toBeNull();
  });

  it('shows the values in a group of values', () => {
    expect(list('status:(|')).toEqual(['Gebucht', 'Zu prüfen']);
    expect(list('status:(gebucht ODER |)')).toEqual(['Gebucht', 'Zu prüfen']);
    expect(list('status:(gebucht ODER zu|)')).toEqual(['Zu prüfen']);
    // After a value, the group needs ODER.
    expect(list('status:(gebucht |)')).toBeNull();
    expect(list('status:(gebucht) |')).toHaveLength(8);
  });
});

describe('the selection of a suggestion', () => {
  it('writes the field of a text with ":", and the field of a number without an operator', () => {
    expect(select('sta|', 'status')).toBe('status:|');
    expect(select('bet|', 'betrag')).toBe('betrag|');
    expect(select('betrag|', 'betrag>=')).toBe('betrag>=|');
  });

  it('writes the value in lowercase, in quotes when it has a space, and a space after it', () => {
    expect(select('status:|', 'Gebucht')).toBe('status:gebucht |');
    expect(select('status:|', 'Zu prüfen')).toBe('status:"zu prüfen" |');
  });

  it('changes only the word at the cursor: the other text stays', () => {
    expect(select('rewe sta| betrag>5', 'status')).toBe('rewe status:| betrag>5');
    expect(select('status:geb| betrag>5', 'Gebucht')).toBe('status:gebucht| betrag>5');
    expect(select('(status:geb|)', 'Gebucht')).toBe('(status:gebucht|)');
    expect(select('-sta|', 'status')).toBe('-status:|');
    expect(select('status:(gebucht ODER zu|)', 'Zu prüfen')).toBe('status:(gebucht ODER "zu prüfen"|)');
  });

  it('replaces the full value when the cursor is in it', () => {
    expect(select('status:ge|buc rewe', 'Gebucht')).toBe('status:gebucht| rewe');
    expect(select('status:"zu |prü" rewe', 'Zu prüfen')).toBe('status:"zu prüfen"| rewe');
    // An open quote does not take the quote of the next condition.
    expect(select('status:"zu| empfänger:"supermarkt nord"', 'Zu prüfen')).toBe('status:"zu prüfen"| empfänger:"supermarkt nord"');
  });

  it('keeps the operator and the value when the cursor is in the name of the field', () => {
    expect(select('sta|tus:gebucht', 'status')).toBe('status|:gebucht');
    expect(select('status|:gebucht', 'status=')).toBe('status=|gebucht');
  });

  it('writes a text that the search reads', () => {
    for (const value of ['Gebucht', 'Zu prüfen']) {
      const text = select('status:|', value).replace('|', '');
      expect(parseQuery(text, fields).ok, text).toBe(true);
    }
  });

  it('writes nothing for the format of a value', () => {
    const { text, result } = at('betrag>|');
    expect(applySuggestion(text, result!, result!.rows[0])).toBeNull();
  });
});
