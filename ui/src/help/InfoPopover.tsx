// InfoPopover: an information icon that opens a popover with a title and a short text. It is the
// help for a fact or a concept of one setting or group (H-7 to H-10, spec #457). It knows nothing
// about the page that uses it.
// EUI pages (read December 2026, CR-15, IM-1):
//   patterns/help-content/ (an information icon in the primary color directly after the setting;
//     a popover on click; a header; 2 to 3 short paragraphs; the footer is optional),
//   components/containers/popover/ (`button`, `isOpen`, `closePopover`, `anchorPosition`,
//     `aria-labelledby` with the id of EuiPopoverTitle, `panelRef`; the trigger takes the keyboard
//     focus; no opening on hover or focus; Escape and a click outside close it),
//   components/navigation/buttons/button/ (EuiButtonIcon with `iconType`, `color="primary"` and
//     the required `aria-label`),
//   components/display/text/ (EuiText with raw HTML elements as direct children).
// Rules: H-7 (the icon `info` in the primary color; EUI 124 has no icon `iInCircle`), H-8 (a title
// in sentence case without a period), H-9 (the caller gives 2 or 3 short paragraphs), H-10 and
// BU-11 (no footer: the component has no action), A-11 (a button that opens a popover has no
// tooltip; this is a recorded difference to the EUI page of the buttons), CR-2 and A-2 (the
// caller gives the accessible name), PG-12 (the keyboard opens and closes the popover, and the
// focus is not lost when the component goes away), IM-2 (no custom CSS: the popover has the
// default width of EUI).
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { EuiButtonIcon, EuiPopover, EuiPopoverTitle, EuiText, useGeneratedHtmlId } from '@elastic/eui';

/** The icon of the button (H-7). EUI 124 has no icon `iInCircle`. */
export const INFO_POPOVER_ICON = 'info';

export interface InfoPopoverProps {
  /** The accessible name of the icon button: a verb and a noun, "Letzte Buchung anzeigen" (CR-2). */
  label: string;
  /** The title of the popover. It names the popover for a screen reader (H-8). */
  title: string;
  /** The content: 2 or 3 short paragraphs, each in a `<p>` (H-9). */
  children: ReactNode;
  /** The test id of the icon button. */
  'data-test-subj'?: string;
  /**
   * Gives the element that gets the focus when the component goes away while the focus is on its
   * button or in its popover (PG-12). The element must take the focus from code: give it
   * `tabIndex={-1}` if it is no control. Without this prop, the browser moves the focus to the
   * document. The component calls the function only at that moment.
   */
  focusOnRemove?: () => HTMLElement | null;
}

/**
 * When the component goes away with the focus, the focus goes to the element of the caller
 * (PG-12). The hook gives the refs of the two parts that can have the focus: the button and the
 * panel. EUI puts the panel into a portal: it is not a child of the button in the DOM.
 */
function useFocusOnRemove(focusOnRemove: InfoPopoverProps['focusOnRemove']) {
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLElement | null>(null);
  // The function of the last render, for the cleanup of the effect of step 2.
  const targetRef = useRef(focusOnRemove);
  useEffect(() => {
    targetRef.current = focusOnRemove;
  });

  // Step 1: the cleanup of a layout effect runs before React removes the elements, so
  // `activeElement` is still the button or a part of the panel.
  const hadFocus = useRef(false);
  useLayoutEffect(
    () => () => {
      const active = document.activeElement;
      hadFocus.current =
        active !== null && Boolean(buttonRef.current?.contains(active) || panelRef.current?.contains(active));
    },
    [],
  );
  // Step 2: the cleanup of an effect runs after React removed the elements. Before that, the focus
  // trap of the open popover takes the focus back into its panel.
  useEffect(
    () => () => {
      if (hadFocus.current) targetRef.current?.()?.focus();
    },
    [],
  );
  return { buttonRef, panelRef };
}

/** An information icon with a popover: a title and the short text of the caller. */
export function InfoPopover({ label, title, children, 'data-test-subj': testId, focusOnRemove }: InfoPopoverProps) {
  const [isOpen, setIsOpen] = useState(false);
  const titleId = useGeneratedHtmlId({ prefix: 'infoPopoverTitle' });
  const { buttonRef, panelRef } = useFocusOnRemove(focusOnRemove);

  return (
    <EuiPopover
      isOpen={isOpen}
      closePopover={() => setIsOpen(false)}
      anchorPosition="downLeft"
      aria-labelledby={titleId}
      panelRef={(panel) => {
        panelRef.current = panel;
      }}
      button={
        <EuiButtonIcon
          iconType={INFO_POPOVER_ICON}
          color="primary"
          aria-label={label}
          buttonRef={buttonRef}
          onClick={() => setIsOpen((open) => !open)}
          data-test-subj={testId}
        />
      }
    >
      <EuiPopoverTitle id={titleId}>{title}</EuiPopoverTitle>
      <EuiText size="s">{children}</EuiText>
    </EuiPopover>
  );
}
