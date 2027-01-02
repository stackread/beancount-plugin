import { useRef } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EuiToolTip } from '@elastic/eui';
import { renderWithEui, withEui } from '../test/renderWithEui';
import { iconTypes } from '../test/iconTypes';
import { INFO_POPOVER_ICON, InfoPopover } from './InfoPopover';

const LABEL = 'Letzte Buchung anzeigen';
const TITLE = 'Letzte Buchung';
/** A time in ms of the fake timers that is longer than each delay of a tooltip of EUI. */
const TOOLTIP_WAIT = 2000;

function renderPopover() {
  return renderWithEui(
    <InfoPopover label={LABEL} title={TITLE} data-test-subj="infoPopover">
      <p>Die letzte Buchung ist 6 Tage her.</p>
      <p>Importiere im Chat einen Kontoauszug.</p>
    </InfoPopover>,
  );
}

const button = () => screen.getByRole('button', { name: LABEL });

describe('InfoPopover', () => {
  // The first test of the file: EUI writes `data-icon-type` only on the first load of an icon.
  it('shows the information icon of EUI in the primary color (H-7)', async () => {
    // EUI 124 has no icon "iInCircle": an unknown name shows an empty button.
    expect(INFO_POPOVER_ICON).toBe('info');
    expect(iconTypes).toContain(INFO_POPOVER_ICON);
    renderPopover();
    await waitFor(() => expect(button().querySelector('.euiIcon')).toHaveAttribute('data-icon-type', 'info'));
    expect(button().className).toMatch(/primary/);
  });

  it('shows a button with the accessible name and no popover at the start (H-7, CR-2)', () => {
    renderPopover();
    expect(button()).toBeInTheDocument();
    expect(button().tagName).toBe('BUTTON');
    expect(button()).toHaveAttribute('data-test-subj', 'infoPopover');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByText(TITLE)).toBeNull();
  });

  it('opens a popover that is named by its title and holds the content (H-8, H-9)', async () => {
    const user = userEvent.setup();
    renderPopover();
    await user.click(button());
    const popover = await screen.findByRole('dialog', { name: TITLE });
    expect(within(popover).getByText(TITLE)).toBeInTheDocument();
    expect(within(popover).getByText('Die letzte Buchung ist 6 Tage her.').tagName).toBe('P');
    expect(within(popover).getByText('Importiere im Chat einen Kontoauszug.').tagName).toBe('P');
    // H-10, BU-11: no footer and no action.
    expect(within(popover).queryByRole('button')).toBeNull();
    expect(within(popover).queryByRole('link')).toBeNull();
  });

  it('opens with the Enter key and closes with Escape; the focus goes back to the button (PG-12)', async () => {
    const user = userEvent.setup();
    renderPopover();
    await user.tab();
    expect(button()).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(await screen.findByRole('dialog', { name: TITLE })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(button()).toHaveFocus());
  });

  it('closes on a second click on the button and on a click outside (H-7)', async () => {
    const user = userEvent.setup();
    renderWithEui(
      <>
        <InfoPopover label={LABEL} title={TITLE}>
          <p>Text.</p>
        </InfoPopover>
        <p>Außerhalb</p>
      </>,
    );
    await user.click(button());
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    await user.click(button());
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await user.click(button());
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    await user.click(screen.getByText('Außerhalb'));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('shows no tooltip on hover and on focus (A-11)', async () => {
    // The tooltip of EUI shows after a delay: the test moves the time of fake timers.
    // `shouldAdvanceTime`: Testing Library waits for a timer of 0 ms after each action of the user.
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      renderWithEui(
        <>
          <InfoPopover label={LABEL} title={TITLE}>
            <p>Text.</p>
          </InfoPopover>
          <EuiToolTip content="Kontrolle">
            <button type="button">Mit Tooltip</button>
          </EuiToolTip>
        </>,
      );
      await user.hover(button());
      await user.tab();
      expect(button()).toHaveFocus();
      act(() => void vi.advanceTimersByTime(TOOLTIP_WAIT));
      expect(screen.queryByRole('tooltip')).toBeNull();
      expect(button()).not.toHaveAttribute('title');
      // The control: after the same time, a button with a tooltip of EUI shows its tooltip.
      await user.hover(screen.getByRole('button', { name: 'Mit Tooltip' }));
      act(() => void vi.advanceTimersByTime(TOOLTIP_WAIT));
      expect(screen.getByRole('tooltip')).toHaveTextContent('Kontrolle');
    } finally {
      vi.useRealTimers();
    }
  });
});

/** A page part that removes the component on a click of a test, as new data do. */
function Removable({ show, withTarget = true }: { show: boolean; withTarget?: boolean }) {
  const titleRef = useRef<HTMLHeadingElement>(null);
  return (
    <>
      <h1 ref={titleRef} tabIndex={-1}>
        Titel
      </h1>
      <button type="button">Anderes</button>
      {show && (
        <InfoPopover label={LABEL} title={TITLE} focusOnRemove={withTarget ? () => titleRef.current : undefined}>
          <p>Text.</p>
        </InfoPopover>
      )}
    </>
  );
}

describe('InfoPopover: the component goes away (PG-12)', () => {
  const heading = () => screen.getByRole('heading', { name: 'Titel' });

  it('gives the focus to the named element when the focus is on its button', async () => {
    const user = userEvent.setup();
    const { rerender } = renderWithEui(<Removable show />);
    await user.click(button());
    await screen.findByRole('dialog');
    await user.keyboard('{Escape}');
    await waitFor(() => expect(button()).toHaveFocus());
    rerender(withEui(<Removable show={false} />));
    expect(screen.queryByRole('button', { name: LABEL })).toBeNull();
    expect(heading()).toHaveFocus();
  });

  it('gives the focus to the named element when the focus is in its open popover', async () => {
    const user = userEvent.setup();
    const { rerender } = renderWithEui(<Removable show />);
    await user.click(button());
    const popover = await screen.findByRole('dialog');
    // EUI moves the focus into the panel, which is in a portal.
    await waitFor(() => expect(popover.contains(document.activeElement)).toBe(true));
    rerender(withEui(<Removable show={false} />));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.queryByRole('button', { name: LABEL })).toBeNull();
    await waitFor(() => expect(heading()).toHaveFocus());
  });

  it('leaves the focus where it is when the focus is on another element', async () => {
    const user = userEvent.setup();
    const { rerender } = renderWithEui(<Removable show />);
    const other = screen.getByRole('button', { name: 'Anderes' });
    await user.click(other);
    rerender(withEui(<Removable show={false} />));
    expect(other).toHaveFocus();
  });

  it('goes away without an error when the caller names no element', async () => {
    const user = userEvent.setup();
    const { rerender } = renderWithEui(<Removable show withTarget={false} />);
    await user.click(button());
    await screen.findByRole('dialog');
    rerender(withEui(<Removable show={false} withTarget={false} />));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(heading()).not.toHaveFocus();
  });
});
