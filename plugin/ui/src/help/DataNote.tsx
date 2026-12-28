// DataNote: the text line directly below a chart, a table, a grid or a tree (spec #450, Q6).
// EUI pages (read December 2026, CR-15, IM-1):
//   components/display/text/ (EuiText `size="xs"` for small text; `color="subdued"` is a named
//     color of the text; EuiText styles the `p` inside it),
//   components/layout/spacer/ (EuiSpacer `size="s"`).
// Rules: H-35 (one form: `EuiText` with `size="xs"` and `color="subdued"`, directly below the
// element; 2 sentences at maximum; only facts of the data), CR-14 and PG-14 (the subdued text of
// the theme has a contrast of 4.5:1 on the panel in each display mode), IM-2 (no custom CSS).
import type { ReactNode } from 'react';
import { EuiSpacer, EuiText } from '@elastic/eui';

export interface DataNoteProps {
  /**
   * The text of the line: 2 sentences at maximum (`NOTE_MAX_SENTENCES` of `noteText.ts`), only
   * facts of the data (H-35). A text becomes one paragraph. `TimeChart` gives a row of items.
   */
  children: ReactNode;
  'data-test-subj'?: string;
}

/** The text line below an element, with the space above it. Render it directly after the element. */
export function DataNote({ children, 'data-test-subj': dataTestSubj = 'dataNote' }: DataNoteProps) {
  return (
    <>
      <EuiSpacer size="s" />
      <EuiText size="xs" color="subdued" data-test-subj={dataTestSubj}>
        {typeof children === 'string' ? <p>{children}</p> : children}
      </EuiText>
    </>
  );
}
