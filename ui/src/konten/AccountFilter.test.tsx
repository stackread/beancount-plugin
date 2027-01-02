import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EuiFilterGroup } from '@elastic/eui';
import { demoHousehold } from '../demo/haushalt';
import { renderWithEui } from '../test/renderWithEui';
import { AccountFilter, SHOW_ALL_ACCOUNTS } from './AccountFilter';
import { accountTree } from './accountTree';

const demo = demoHousehold();
const tree = accountTree({ accounts: demo.accounts, entries: demo.entries, categories: demo.categories, today: demo.today });

/** The filter with the selection as its state, as a page keeps it. */
function Filter({ first = [] as string[] }) {
  const [selected, setSelected] = useState(first);
  return (
    <>
      <EuiFilterGroup>
        <AccountFilter tree={tree} selected={selected} onChange={setSelected} />
      </EuiFilterGroup>
      <output>{selected.join(',')}</output>
    </>
  );
}

const button = () => document.querySelector<HTMLButtonElement>('button.euiFilterButton')!;
const list = () => screen.getByRole('listbox', { name: 'Konto' });
const option = (name: string) => within(list()).getByText(name, { exact: true }).closest('li')!;
const selection = () => document.querySelector('output')?.textContent;

describe('AccountFilter (spec #459, D5 and D6)', { timeout: 30000 }, () => {
  it('shows the number of rows, and the number of selected rows with a selection', async () => {
    renderWithEui(<Filter first={['Assets:Depot']} />);
    expect(button()).toHaveTextContent('Konto');
    expect(within(button()).getByText('1')).toBeInTheDocument();
    expect(button().className).toContain('hasActiveFilters');
  });

  it('applies each click at once and stays open', async () => {
    renderWithEui(<Filter />);
    await userEvent.click(button());
    fireEvent.click(option('Sparkonto'));
    expect(selection()).toBe('Assets:Sparkonto');
    expect(button()).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(option('Bank › Giro'));
    expect(selection()).toBe('Assets:Sparkonto,Assets:Bank:Giro');
    expect(option('Bank › Giro')).toHaveAttribute('aria-checked', 'true');
    // A selected parent includes the rows below it.
    fireEvent.click(option('Bank'));
    expect(selection()).toBe('Assets:Sparkonto,Assets:Bank');
    expect(option('Bank › Giro')).toHaveAttribute('aria-checked', 'false');
    // A click on a selected row removes it.
    fireEvent.click(option('Sparkonto'));
    expect(selection()).toBe('Assets:Bank');
    expect(list()).toBeInTheDocument();
  });

  it('stays open at a new place when the page keeps the open state (`isOpen`, `onOpenChange`)', async () => {
    /** A page that shows the filter at one of two places: a selection moves it. */
    function Moving() {
      const [selected, setSelected] = useState<string[]>([]);
      const [isOpen, setIsOpen] = useState(false);
      const filter = <AccountFilter tree={tree} selected={selected} onChange={setSelected} isOpen={isOpen} onOpenChange={setIsOpen} />;
      return selected.length === 0 ? (
        <EuiFilterGroup>{filter}</EuiFilterGroup>
      ) : (
        <section data-test-subj="second">
          <EuiFilterGroup>{filter}</EuiFilterGroup>
        </section>
      );
    }
    renderWithEui(<Moving />);
    await userEvent.click(button());
    fireEvent.click(option('Sparkonto'));
    expect(button().closest('[data-test-subj="second"]')).not.toBeNull();
    expect(button()).toHaveAttribute('aria-expanded', 'true');
    expect(option('Sparkonto')).toHaveAttribute('aria-checked', 'true');
    // The button closes the popover through the state of the page.
    await userEvent.click(button());
    await waitFor(() => expect(screen.queryByRole('listbox', { name: 'Konto' })).not.toBeInTheDocument());
  });

  it('removes the selection with "Alle Konten anzeigen", which is not active without a selection', async () => {
    renderWithEui(<Filter first={['Assets:Depot']} />);
    await userEvent.click(button());
    await userEvent.click(screen.getByRole('button', { name: SHOW_ALL_ACCOUNTS }));
    expect(selection()).toBe('');
    expect(screen.getByRole('button', { name: SHOW_ALL_ACCOUNTS })).toBeDisabled();
  });

  it('searches the paths of the rows', async () => {
    renderWithEui(<Filter />);
    await userEvent.click(button());
    await userEvent.type(screen.getByRole('searchbox', { name: 'Konten und Kategorien durchsuchen' }), 'giro');
    // The list marks the match, so the text of a row is in more than one element.
    const texts = within(list()).getAllByRole('option').map((row) => row.querySelector('.euiSelectableListItem__text')?.textContent ?? '');
    expect(texts.some((text) => text.includes('Bank › Giro'))).toBe(true);
    expect(texts.some((text) => text.includes('Sparkonto'))).toBe(false);
  });
});
