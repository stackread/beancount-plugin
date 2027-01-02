import { describe, expect, it } from 'vitest';
import { demoHousehold } from '../demo/haushalt';
import { pressedToggles, shownFilters, switchToggle, toggleCount, toggleLabel, withoutToggles, type ToggleGroup } from '../list/filters';
import { executeQuery, fieldMatches, parseQuery, queryFields, setFieldValues } from '../list/querySyntax';
import { periodRows } from './model';
import {
  CATEGORY_SEARCH,
  categoryItems,
  NO_BUDGET_FORECAST_SEARCH,
  NO_BUDGET_SEARCH,
  parseTab,
  parseMonthView,
  parseViewState,
  periodViewQuery,
  tabQuery,
  viewQuery,
  type CategoryItem,
} from './search';

const CATEGORY_FIELDS = queryFields(CATEGORY_SEARCH);
const items = categoryItems(periodRows([demoHousehold()], { from: '2026-01', to: '2026-12' }));
const find = (text: string) => {
  const parsed = parseQuery(text, CATEGORY_FIELDS);
  if (!parsed.ok) throw new Error(parsed.message);
  return executeQuery(parsed.query, items, CATEGORY_FIELDS, CATEGORY_SEARCH.searchFields).map((item) => item.label);
};

describe('the fields of the search (H-28)', () => {
  it('has one field for each column, with the name of the column', () => {
    expect(CATEGORY_FIELDS.map((field) => field.name)).toEqual([
      'kategorie',
      'gruppe',
      'budget',
      'ausgegeben',
      'eingenommen',
      'übrig',
      'unterschiedzumbudget',
      'status',
    ]);
  });

  it('finds the categories by each field, also without umlauts (P-6)', () => {
    expect(find('miete')).toEqual(['Miete']);
    expect(find('gruppe:"sparen und kredit"')).toEqual(['Sparen', 'Kreditrate']);
    expect(find('ausgegeben>5000')).toEqual(['Miete', 'Lebensmittel']);
    expect(find('eingenommen>20000')).toEqual(['Gehalt Vollzeit']);
    expect(find('uebrig<0')).toEqual(['Energie', 'Urlaub', 'Freizeit']);
    expect(find('unterschiedzumbudget<0')).toEqual(['Gehalt Vollzeit']);
    expect(find('status:"über budget"')).toEqual(['Energie', 'Urlaub', 'Freizeit']);
  });

  it('gives an income category no status', () => {
    expect(find('-status:budget')).toEqual(['Gehalt Vollzeit', 'Gehalt Teilzeit', 'Sonderzahlungen', 'Familienbeihilfe']);
  });
});

/** The group of the two toggles, as the toolbar builds it from the configuration. */
const toggleGroup = (): ToggleGroup<CategoryItem> => {
  const toggles = shownFilters(CATEGORY_SEARCH, items, CATEGORY_FIELDS).filter((shown) => shown.toggle !== undefined);
  return {
    fields: CATEGORY_FIELDS,
    field: toggles[0].field,
    toggles: toggles.map((shown) => shown.toggle!),
    options: toggles[0].options.map((option) => option.label),
  };
};
const OVER = 'Über Budget';
const NONE = 'Ohne Budget';

describe('the toggles (V16, V29, V30, T3, T6)', () => {
  it('gives "Über Budget" and "Ohne Budget", and no toggle for a period without budget months (V5)', () => {
    expect(toggleGroup().toggles).toEqual([OVER, NONE]);
    for (const config of [NO_BUDGET_SEARCH, NO_BUDGET_FORECAST_SEARCH]) expect(config.filters!.map((filter) => filter.label)).toEqual(['Gruppe']);
  });

  it('has a label with the count in brackets, and no "(0)"', () => {
    expect(toggleLabel(OVER, 5)).toBe('Über Budget (5)');
    expect(toggleLabel(OVER, 0)).toBe('Über Budget');
    expect(toggleLabel(NONE, 1234)).toBe('Ohne Budget (1.234)');
  });

  it('writes and removes one clause, and the two toggles combine', () => {
    const click = (text: string, toggle: string) => switchToggle(text, toggle, toggleGroup());
    expect(click('', OVER)).toBe('status:"über budget"');
    expect(click('miete', NONE)).toBe('miete status:"ohne budget"');
    expect(click('status:"über budget"', NONE)).toBe('status:("über budget" ODER "ohne budget")');
    expect(click('status:("über budget" ODER "ohne budget")', OVER)).toBe('status:"ohne budget"');
    expect(click('status:"über budget" gruppe:variabel', OVER)).toBe('gruppe:variabel');
  });

  it('presses a toggle only for a clause that selects its value alone', () => {
    const pressed = (text: string) => pressedToggles(text, toggleGroup());
    expect(pressed('status:"über budget"')).toEqual([OVER]);
    expect(pressed('status:über')).toEqual([OVER]);
    expect(pressed('status:("über budget" ODER ohne)')).toEqual([OVER, NONE]);
    expect(pressed('status:budget')).toEqual([]);
    expect(pressed('status:"im budget"')).toEqual([]);
    // A clause with a minus or in parentheses is not a filter of a toggle (FL-9).
    expect(pressed('-status:über')).toEqual([]);
  });

  it('counts on the search without the status clause', () => {
    expect(withoutToggles('miete status:ohne', toggleGroup())).toBe('miete');
    const count = (text: string, toggle: string) => {
      const parsed = parseQuery(withoutToggles(text, toggleGroup()), CATEGORY_FIELDS);
      return toggleCount(parsed.ok ? parsed.query : null, items, toggle, toggleGroup(), CATEGORY_SEARCH.searchFields);
    };
    expect(['Im Budget', OVER, NONE].map((status) => count('', status))).toEqual([11, 3, 0]);
    expect(count('miete status:ohne', OVER)).toBe(find('miete status:"über budget"').length);
    expect(count('gruppe:variabel status:ohne', OVER)).toBe(2);
  });
});

describe('the menu "Gruppe" (V30)', () => {
  const menu = () => shownFilters(CATEGORY_SEARCH, items, CATEGORY_FIELDS).find((shown) => shown.toggle === undefined)!;
  const groups = ['Einnahmen', 'Fixkosten', 'Variabel', 'Sparen und Kredit'];

  it('has the groups in the order of the group rows', () => {
    expect(menu().options.map((option) => option.label)).toEqual(groups);
  });

  it('marks the groups of a typed clause', () => {
    const marked = (text: string) => groups.filter((group) => fieldMatches(text, CATEGORY_FIELDS, menu().field, group));
    expect(marked('gruppe:variabel')).toEqual(['Variabel']);
    expect(marked('gruppe:(fixkosten ODER sparen)')).toEqual(['Fixkosten', 'Sparen und Kredit']);
    expect(marked('miete')).toEqual([]);
  });

  it('writes one clause with the groups', () => {
    const select = (text: string, selected: string[]) => setFieldValues(text, CATEGORY_FIELDS, menu().field, selected, groups);
    expect(select('', ['Fixkosten', 'Variabel'])).toBe('gruppe:(fixkosten ODER variabel)');
    expect(select('miete gruppe:fixkosten', ['Sparen und Kredit'])).toBe('miete gruppe:"sparen und kredit"');
    expect(select('miete gruppe:fixkosten', [])).toBe('miete');
  });
});

describe('the hash (PG-3)', () => {
  it('reads the search and the collapsed groups', () => {
    const state = parseViewState('?von=2026-01&bis=2026-12&q=gruppe%3Avariabel&zu=Einnahmen,Variabel');
    expect(state.query).toBe('gruppe:variabel');
    expect([...state.collapsed]).toEqual(['Einnahmen', 'Variabel']);
    // A name that is no group is left out.
    expect([...parseViewState('?zu=Variabel,Andere').collapsed]).toEqual(['Variabel']);
    expect(parseViewState(undefined)).toEqual({ query: '', collapsed: new Set(), monthView: 'standard' });
  });

  it('writes the search and the collapsed groups, and keeps the period', () => {
    const collapsed = new Set(['Variabel', 'Einnahmen']);
    expect(viewQuery({ query: 'miete', collapsed, monthView: 'standard' }, '?von=2026-01&bis=2026-06')).toBe(
      '?von=2026-01&bis=2026-06&q=miete&zu=Einnahmen,Variabel',
    );
    expect(viewQuery({ query: ' ', collapsed: new Set(), monthView: 'standard' }, '?q=alt&zu=Fixkosten')).toBe('');
    expect(viewQuery({ query: '', collapsed: new Set(['Sparen und Kredit']), monthView: 'standard' })).toBe('?zu=Sparen+und+Kredit');
  });

  it('writes a new period with the search and the collapsed groups', () => {
    expect(periodViewQuery({ from: '2026-03', to: '2026-03' }, { query: 'miete', collapsed: new Set(['Fixkosten', 'Einnahmen']), monthView: 'standard' })).toBe(
      '?q=miete&zu=Einnahmen,Fixkosten&von=2026-03&bis=2026-03',
    );
  });
});

describe('the tab in the hash (spec #454, D18)', () => {
  it('reads "tab=zeitraum" as the second tab, and each other value as the first tab', () => {
    expect(parseTab('?von=2026-01&bis=2026-12&tab=zeitraum')).toBe('zeitraum');
    expect(parseTab('?tab=zeitraum')).toBe('zeitraum');
    expect(parseTab(undefined)).toBe('monate');
    expect(parseTab('')).toBe('monate');
    expect(parseTab('?q=miete')).toBe('monate');
    expect(parseTab('?tab=monate')).toBe('monate');
    expect(parseTab('?tab=details')).toBe('monate');
    expect(parseTab('?tab=Zeitraum')).toBe('monate');
  });

  it('writes the second tab, and no parameter for the first tab', () => {
    expect(tabQuery('zeitraum')).toBe('?tab=zeitraum');
    expect(tabQuery('monate')).toBe('');
    expect(tabQuery('monate', '?tab=zeitraum')).toBe('');
    expect(tabQuery('monate', '?tab=details')).toBe('');
  });

  it('keeps each other parameter: the period, the search and the collapsed groups', () => {
    const base = '?von=2026-01&bis=2026-06&q=gruppe%3Avariabel&zu=Einnahmen,Variabel';
    expect(tabQuery('zeitraum', base)).toBe(`${base}&tab=zeitraum`);
    expect(tabQuery('monate', `${base}&tab=zeitraum`)).toBe(base);
    expect(tabQuery('zeitraum', '?tab=zeitraum&q=miete')).toBe('?tab=zeitraum&q=miete');
  });

  it('stays in the hash when the search, a group or the period changes', () => {
    const base = '?von=2026-01&bis=2026-06&tab=zeitraum';
    expect(viewQuery({ query: 'miete', collapsed: new Set(['Variabel']), monthView: 'standard' }, base)).toBe(
      '?von=2026-01&bis=2026-06&tab=zeitraum&q=miete&zu=Variabel',
    );
    expect(periodViewQuery({ from: '2026-03', to: '2026-03' }, { query: '', collapsed: new Set(), monthView: 'standard' }, base)).toBe(
      '?von=2026-03&bis=2026-03&tab=zeitraum',
    );
  });
});

describe('the view of the month table in the hash (spec #454, D18)', () => {
  it('reads "werte=budget" and "werte=unterschied", and each other value as the default view', () => {
    expect(parseMonthView('?von=2026-01&bis=2026-12&werte=budget')).toBe('budget');
    expect(parseMonthView('?werte=unterschied&tab=zeitraum')).toBe('unterschied');
    expect(parseMonthView(undefined)).toBe('standard');
    expect(parseMonthView('')).toBe('standard');
    expect(parseMonthView('?q=budget')).toBe('standard');
    expect(parseMonthView('?werte=gebucht')).toBe('standard');
    expect(parseMonthView('?werte=standard')).toBe('standard');
    expect(parseMonthView('?werte=Budget')).toBe('standard');
    expect(parseMonthView('?werte=')).toBe('standard');
  });

  it('is a part of the view state of the hash', () => {
    expect(parseViewState('?q=miete&werte=unterschied').monthView).toBe('unterschied');
    expect(parseViewState('?q=miete').monthView).toBe('standard');
  });

  it('writes the second and the third view, and no parameter for the default view', () => {
    const state = { query: '', collapsed: new Set<string>() };
    expect(viewQuery({ ...state, monthView: 'budget' })).toBe('?werte=budget');
    expect(viewQuery({ ...state, monthView: 'unterschied' })).toBe('?werte=unterschied');
    expect(viewQuery({ ...state, monthView: 'standard' })).toBe('');
    expect(viewQuery({ ...state, monthView: 'standard' }, '?werte=budget')).toBe('');
    expect(viewQuery({ ...state, monthView: 'standard' }, '?werte=details')).toBe('');
  });

  it('keeps each other parameter: the period, the search, the collapsed groups and the tab', () => {
    const base = '?von=2026-01&bis=2026-06&q=miete&zu=Variabel&tab=zeitraum';
    const state = { query: 'miete', collapsed: new Set(['Variabel']) };
    expect(viewQuery({ ...state, monthView: 'budget' }, base)).toBe(`${base}&werte=budget`);
    expect(viewQuery({ ...state, monthView: 'unterschied' }, `${base}&werte=budget`)).toBe(`${base}&werte=unterschied`);
    expect(viewQuery({ ...state, monthView: 'standard' }, `${base}&werte=budget`)).toBe(base);
  });

  it('stays in the hash when the search, a group, the period or the tab changes', () => {
    const base = '?von=2026-01&bis=2026-06&werte=unterschied';
    const state = { query: 'miete', collapsed: new Set(['Variabel']), monthView: 'unterschied' as const };
    expect(viewQuery(state, base)).toBe('?von=2026-01&bis=2026-06&werte=unterschied&q=miete&zu=Variabel');
    expect(periodViewQuery({ from: '2026-03', to: '2026-03' }, { ...state, query: '', collapsed: new Set() }, base)).toBe(
      '?von=2026-03&bis=2026-03&werte=unterschied',
    );
    expect(tabQuery('zeitraum', base)).toBe(`${base}&tab=zeitraum`);
    expect(tabQuery('monate', `${base}&tab=zeitraum`)).toBe(base);
  });
});
