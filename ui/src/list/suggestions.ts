// The suggestions of the search field of a table (pattern PT-10, rule H-36, spec #451, Q18 and Q19):
// the fields of the table, then the operators of the field, then its values. The word at the
// cursor decides the step. No EUI component: pure functions. SuggestField.tsx shows them.
// Rules: H-28 (field names), H-29 (operators), H-30 (values as the view shows them), H-34 (a
// selection changes only the word at the cursor), P-6 (any case, with and without umlauts).
import {
  OPERATOR_MEANINGS,
  OR_KEYWORDS,
  asciiName,
  findField,
  writeValue,
  type QueryField,
  type QueryOperator,
} from './querySyntax';
import type { ColumnType, SearchSchema } from './types';

/** The type of a suggestion. It sets the token of the row: the kind of a field, an operator or a value. */
export type SuggestionType = 'string' | 'number' | 'date' | 'operator' | 'value';

/** One row of the list of suggestions. */
export interface Suggestion {
  type: SuggestionType;
  /** The text of the row: "status", "betrag>=", "Supermarkt Nord". */
  text: string;
  /** A short description at the right of the row: "Text", "größer als". A value has none. */
  description?: string;
  /** The text that the selection writes. Without it, the row only shows the format of a value. */
  insert?: string;
}

/** The suggestions for the word at the cursor. */
export interface Suggestions {
  title: 'Felder' | 'Vergleich' | 'Werte' | 'Format';
  /** A selection replaces the text from `from` to `to`. */
  from: number;
  to: number;
  /**
   * The first row is active when the list opens, so that Enter selects it. Not in an empty word
   * and not after a complete value: there, Enter must not change the text.
   */
  isPreselected: boolean;
  rows: Suggestion[];
}

export interface SuggestOptions<T> {
  /** The full search text. */
  text: string;
  /** The position of the cursor in the text. */
  cursor: number;
  schema: SearchSchema<T>;
  /** The fields of the search syntax (`queryFields`). */
  fields: Array<QueryField<T>>;
  /** The rows that the table shows without a search. The values come from them. */
  items: T[];
}

/** The list shows the most frequent values. The end user types a part of a different one. */
export const MAX_VALUES = 8;

const TEXT_OPERATORS: QueryOperator[] = [':', '='];
const NUMBER_OPERATORS: QueryOperator[] = ['=', '>', '>=', '<', '<='];
const DATE_OPERATORS: QueryOperator[] = [':', ...NUMBER_OPERATORS];

const CLAUSE = /^([\p{L}_][\p{L}\p{N}_]*)(>=|<=|:|=|>|<)(.*)$/su;
const NAME = /^[\p{L}_][\p{L}\p{N}_]*$/u;
/** The rest of a field name after the cursor, and an operator after it. */
const NAME_REST = /^([\p{L}\p{N}_]*)(>=|<=|:|=|>|<)?/u;
/** The start of a group of values: `status:(`. */
const GROUP_START = /^-?([\p{L}_][\p{L}\p{N}_]*)[:=]$/u;
/** The rest of a phrase up to its closing quote. A quote after an operator opens the next phrase. */
const PHRASE_REST = /^(?:[^"\\]|\\.)*?(?<![:=(\s])"/s;

const lower = (text: string) => text.toLocaleLowerCase('de');

/** The word before the cursor. */
interface Word {
  start: number;
  /** The cursor is in a phrase: its closing quote is after the cursor, or it is missing. */
  inQuotes: boolean;
  /** The field name of the group of values around the cursor: `status` in `status:(offen ODER |`. */
  group?: string;
  /** The text between the start of the group and the word. */
  beforeInGroup: string;
}

function wordBefore(before: string): Word {
  let start = 0;
  let inQuotes = false;
  let group: string | undefined;
  let groupStart = 0;
  for (let index = 0; index < before.length; index += 1) {
    const sign = before[index];
    if (sign === '\\' && inQuotes) index += 1;
    else if (sign === '"') inQuotes = !inQuotes;
    else if (!inQuotes && /[\s()]/.test(sign)) {
      if (sign === '(') {
        group = GROUP_START.exec(before.slice(start, index))?.[1];
        groupStart = index + 1;
      } else if (sign === ')') {
        group = undefined;
      }
      start = index + 1;
    }
  }
  return { start, inQuotes, group, beforeInGroup: group === undefined ? '' : before.slice(groupStart, start) };
}

/** The values of a field in the rows, the most frequent first. */
function fieldValues<T>(field: QueryField<T>, items: T[]): string[] {
  const counts = new Map<string, number>();
  items.forEach((item) => {
    const raw = field.valueOf(item);
    (Array.isArray(raw) ? raw : [raw]).forEach((value) => {
      const text = String(value ?? '');
      if (text !== '') counts.set(text, (counts.get(text) ?? 0) + 1);
    });
  });
  return [...counts].sort(([a, countA], [b, countB]) => countB - countA || a.localeCompare(b, 'de')).map(([value]) => value);
}

const columnType = <T>(schema: SearchSchema<T>, field: QueryField<T>): ColumnType | undefined =>
  schema.columns.find((column) => column.field === field.field)?.type;

/** The type of a field as the end user reads it, with the words of the syntax reference (V-11). */
function typeText<T>(schema: SearchSchema<T>, field: QueryField<T>): string {
  const type = columnType(schema, field);
  if (field.kind === 'number') return type === 'number' ? 'Zahl' : 'Betrag';
  if (field.kind === 'date') return type === 'month' ? 'Monat' : 'Datum';
  if (schema.status?.field === field.field) return 'Status';
  return type === 'tags' ? 'Schlagwort' : 'Text';
}

/** The formats of a value of a number field or a date field (H-30). */
function formats<T>(schema: SearchSchema<T>, field: QueryField<T>): Suggestion[] {
  const type = columnType(schema, field);
  const row = (text: string, description: string): Suggestion => ({ type: field.kind, text, description });
  if (field.kind === 'number') return [type === 'number' ? row('12', 'Zahl') : row('12,50', 'Betrag')];
  const periods = [row('11.2026', 'Monat'), row('2026', 'Jahr')];
  return type === 'month' ? periods : [row('07.12.2026', 'Tag'), ...periods];
}

/** The values or the formats of a field. `typed` is the value before the cursor, `from` its start. */
function valueStep<T>(
  { text, cursor, schema, items }: SuggestOptions<T>,
  field: QueryField<T>,
  typed: string,
  from: number,
  inQuotes: boolean,
): Suggestions | null {
  const after = text.slice(cursor);
  const wordRest = /^[^\s()"]*/.exec(after)![0];
  const rest = (inQuotes && PHRASE_REST.exec(after)?.[0]) || wordRest;
  const to = cursor + rest.length;
  if (field.kind !== 'string') {
    return typed + rest === '' ? { title: 'Format', from, to, isPreselected: false, rows: formats(schema, field) } : null;
  }
  // A phrase with its closing quote before the cursor is complete.
  if (typed.startsWith('"') && !inQuotes) return null;
  const part = lower(typed.replace(/^"/, ''));
  const full = part + lower(rest.replace(/"$/, ''));
  const values = fieldValues(field, items);
  const isComplete = values.some((value) => lower(value) === full);
  const rows = values
    .filter((value) => lower(value).includes(part) && lower(value) !== full)
    .slice(0, MAX_VALUES)
    .map((value): Suggestion => ({ type: 'value', text: value, insert: writeValue(value) }));
  return rows.length === 0 ? null : { title: 'Werte', from, to, isPreselected: !isComplete, rows };
}

function operatorStep<T>(field: QueryField<T>, from: number, to: number): Suggestions {
  const operators = { string: TEXT_OPERATORS, number: NUMBER_OPERATORS, date: DATE_OPERATORS }[field.kind];
  return {
    title: 'Vergleich',
    from,
    to,
    isPreselected: true,
    rows: operators.map((operator): Suggestion => {
      const text = `${field.name}${operator}`;
      return { type: 'operator', text, description: OPERATOR_MEANINGS[operator], insert: text };
    }),
  };
}

/** The suggestions for the word at the cursor, or `null` when there is none: the list is then closed. */
export function suggest<T>(options: SuggestOptions<T>): Suggestions | null {
  const { text, cursor, schema, fields } = options;
  const before = text.slice(0, cursor);
  const { start, inQuotes, group, beforeInGroup } = wordBefore(before);

  if (group !== undefined) {
    const field = findField(fields, group);
    // A group has ODER between its values. After a value, a new value is an error.
    const previous = beforeInGroup.trim().split(/\s+/).pop() ?? '';
    if (!field || (previous !== '' && !OR_KEYWORDS.includes(previous))) return null;
    return valueStep(options, field, before.slice(start), start, inQuotes);
  }

  // A minus before a condition is "not" (H-29). It stays.
  const from = before[start] === '-' ? start + 1 : start;
  const word = before.slice(from);
  const clause = CLAUSE.exec(word);
  if (clause) {
    const [, name, operator, typed] = clause;
    const field = findField(fields, name);
    // The error line tells an unknown field and an operator that the field does not read.
    if (!field || (field.kind === 'string' && !TEXT_OPERATORS.includes(operator as QueryOperator))) return null;
    return valueStep(options, field, typed, cursor - typed.length, inQuotes);
  }

  const after = text.slice(cursor);
  if (word === '') {
    // Directly before a word, and directly after a parenthesis, a selection would join two words.
    if (/^[^\s)]/.test(after) || before.endsWith(')')) return null;
  } else if (!NAME.test(word) || OR_KEYWORDS.includes(word)) {
    return null; // A number, a phrase or a keyword.
  }
  const [, nameRest, nextOperator = ''] = NAME_REST.exec(after)!;
  const nameEnd = cursor + nameRest.length;
  const exact = nameRest === '' ? findField(fields, word) : undefined;
  if (word !== '' && exact) return operatorStep(exact, from, nameEnd + nextOperator.length);

  const wanted = asciiName(word);
  const starts = fields.filter((field) => asciiName(field.name).startsWith(wanted));
  const contains = fields.filter((field) => !starts.includes(field) && asciiName(field.name).includes(wanted));
  const rows = [...starts, ...contains].map(
    (field): Suggestion => ({
      type: field.kind,
      text: field.name,
      description: typeText(schema, field),
      // A text field gets ":", the operator of most searches, so that its values show at once.
      insert: field.kind === 'string' && nextOperator === '' ? `${field.name}:` : field.name,
    }),
  );
  return rows.length === 0 ? null : { title: 'Felder', from, to: nameEnd, isPreselected: word !== '', rows };
}

/**
 * The text and the cursor after the selection of a row, or `null` for the format of a value. The
 * text before and after the word stays. A value at the end of the text gets a space after it, so
 * that the next condition can follow.
 */
export function applySuggestion(text: string, { from, to }: Suggestions, row: Suggestion): { text: string; cursor: number } | null {
  if (row.insert === undefined) return null;
  const after = text.slice(to);
  const insert = row.type === 'value' && after === '' ? `${row.insert} ` : row.insert;
  return { text: text.slice(0, from) + insert + after, cursor: from + insert.length };
}
