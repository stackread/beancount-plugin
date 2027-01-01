// The block of the source of the budget on the page "Budget > Übersicht" (PT-16, spec #453: D5,
// D6, D10). It shows directly below the page header when the period has a budget month. It is
// built on the model of the block "Grundlage: dein aktiver Plan" of "Forecast" (`PlanBasis` in
// OverviewPage.tsx): a subdued panel, a title, a description list and one link.
// The texts are in overview.ts. `OverviewView` decides when the block shows (D7: not while the
// active plan loads, and not when it cannot load).
// EUI pages (read January 2027, CR-15, IM-1): components/containers/panel/ (EuiPanel with `color`
// and `paddingSize`; a panel only for content that needs attention), components/display/title/
// (EuiTitle with `size` and a heading element; no margin), components/display/description-list/
// (EuiDescriptionList with `listItems`, `type="responsiveColumn"`, `compressed` and `columnWidths`
// with two CSS width values), components/navigation/link/ (EuiLink with `href`),
// components/display/text/ (EuiText with `size` and a <p> as its direct child),
// components/layout/flex/ (EuiFlexGroup with `gutterSize`, `alignItems`, `justifyContent`,
// `responsive` and `wrap`; EuiFlexItem with `grow`), components/layout/spacer/ (EuiSpacer with
// `size`).
// Rules: PG-16 and D-6a (the title is a panel title: `h2`, size `xs`), A-4 (the link text tells
// what the link opens), A-13 (a link inside the app opens in the same tab), F-13 (each value
// through format.ts), IM-2 (no custom CSS).
import {
  EuiDescriptionList,
  EuiFlexGroup,
  EuiFlexItem,
  EuiLink,
  EuiPanel,
  EuiSpacer,
  EuiText,
  EuiTitle,
} from '@elastic/eui';
import type { ActivePlan } from '../data/DataSource';
import { ACTIVE_PLAN_HASH, CREATE_PLAN, NEW_PLAN_HASH } from '../plan/PlanPages';
import {
  BUDGET_SOURCE_BOOK_TEXT,
  BUDGET_SOURCE_BOOK_TITLE,
  BUDGET_SOURCE_PLAN_TITLE,
  budgetSourceFacts,
  VIEW_ACTIVE_PLAN,
} from './overview';

export interface BudgetSourceProps {
  /**
   * The active plan that gives a budget month of the period (`planOfBudget()` of forecast.ts, D10).
   * `null`: the budget comes from entries of the book, and no active plan covers them (D6).
   */
  plan: Pick<ActivePlan, 'name' | 'approved' | 'first_month'> | null;
}

/** The block that tells where the budget of the period comes from. */
export function BudgetSource({ plan }: BudgetSourceProps) {
  return (
    <EuiPanel color="subdued" paddingSize="m" data-test-subj="overviewBudgetSource">
      <EuiFlexGroup gutterSize="m" alignItems="baseline" justifyContent="spaceBetween" responsive={false} wrap>
        <EuiFlexItem grow={false}>
          {/* PG-16, D-6a: a panel title is xs. */}
          <EuiTitle size="xs">
            <h2>{plan ? BUDGET_SOURCE_PLAN_TITLE : BUDGET_SOURCE_BOOK_TITLE}</h2>
          </EuiTitle>
        </EuiFlexItem>
        <EuiFlexItem grow={false}>
          {plan ? (
            <EuiLink href={ACTIVE_PLAN_HASH}>{VIEW_ACTIVE_PLAN}</EuiLink>
          ) : (
            <EuiLink href={NEW_PLAN_HASH}>{CREATE_PLAN}</EuiLink>
          )}
        </EuiFlexItem>
      </EuiFlexGroup>
      <EuiSpacer size="s" />
      {plan ? (
        // `responsiveColumn`: on a small screen each term is above its value. On a larger screen the
        // term column has 1 part of 5 and is never narrower than its longest term. With `column`
        // and `[1, 4]`, the term "Freigegeben am" breaks inside the word in a narrow window.
        <EuiDescriptionList
          type="responsiveColumn"
          compressed
          columnWidths={['minmax(max-content, 1fr)', '4fr']}
          listItems={budgetSourceFacts(plan)}
        />
      ) : (
        <EuiText size="s">
          <p>{BUDGET_SOURCE_BOOK_TEXT}</p>
        </EuiText>
      )}
    </EuiPanel>
  );
}
