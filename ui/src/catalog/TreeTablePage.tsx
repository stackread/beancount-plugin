// Catalog page "Baumtabelle": SearchTree, a TreeTable (PT-17) with the search toolbar (TB-13), with the demo accounts of src/demo/kontenbaum.tsx.
// The hash keeps the selected row: "#baumtabelle/girokonto" (PG-3). The tree keeps the search text.
// EUI pages (read December 2026, CR-15, IM-1): components/templates/page-template/,
// components/layout/page-header/, components/containers/panel/; see src/tree/TreeTable.tsx for
// the tree and src/tree/accountToken.tsx for the tokens.
// Rules: PG-1 (title and a description of one sentence), B-6 (the tree in its own panel), F-11
// (a text line tells which amount a row shows), H-4 (the help of the column "Saldo"), L-3 (sentence case). No real book data (AGENTS.md).
import { useMemo } from 'react';
import { EuiPageTemplate, EuiPanel } from '@elastic/eui';
import { demoAccountRows } from '../demo/kontenbaum';
import { TERMS, tooltipText } from '../help/terms';
import { SearchTree, type SearchTreeProps } from '../tree/SearchTree';

export const TREE_TABLE_HASH = '#baumtabelle';

const TEXTS: SearchTreeProps['texts'] = {
  label: 'Kontenplan',
  nameColumn: 'Konto',
  amountColumn: TERMS.balanceOfAccount.term,
  amountColumnHelp: tooltipText(TERMS.balanceOfAccount),
  collapse: (name) => `${name} zuklappen`,
  expand: (name) => `${name} aufklappen`,
  explanation: 'Ein Konto zeigt den Saldo des letzten gebuchten Tages, eine Zeile mit Unterkonten nur den Wert in Euro. Eine Kategorie zeigt die Summe des Jahres 2026.',
  empty: { title: 'Noch keine Konten', body: 'Lege im Chat ein Konto an.' },
};
const SEARCH: SearchTreeProps['search'] = {
  texts: { singular: 'Konto oder Kategorie', plural: 'Konten und Kategorien', searchPlaceholder: 'Konten und Kategorien durchsuchen' },
  noResults: { title: 'Kein Konto gefunden', body: 'Die Suche lässt kein Konto und keine Kategorie übrig.' },
};

export function TreeTablePage({ subPath }: { subPath?: string }) {
  const rows = useMemo(() => demoAccountRows(), []);
  return (
    <>
      <EuiPageTemplate.Header
        pageTitle="Baumtabelle"
        description="Konten und Kategorien als Baum mit einem Betrag je Zeile, mit Testdaten eines Haushalts."
      />
      <EuiPageTemplate.Section>
        <EuiPanel hasBorder>
          <SearchTree rows={rows} texts={TEXTS} search={SEARCH} selectedId={subPath} rowHref={(row) => `${TREE_TABLE_HASH}/${row.id}`} />
        </EuiPanel>
      </EuiPageTemplate.Section>
    </>
  );
}
