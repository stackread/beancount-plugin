// Render a component inside EuiProvider and EuiContext with the German texts (src/i18n.ts).
import type { ReactElement } from 'react';
import { render } from '@testing-library/react';
import { EuiContext, EuiProvider } from '@elastic/eui';
import { euiI18nMapping } from '../i18n';

/**
 * The component inside the two providers. `rerender` of the result of `renderWithEui` replaces the
 * providers too, so each element mounts again. A test that must keep the elements of the page
 * gives `rerender` the result of this function.
 */
export function withEui(ui: ReactElement) {
  return (
    <EuiProvider colorMode="light">
      <EuiContext i18n={{ mapping: euiI18nMapping }}>{ui}</EuiContext>
    </EuiProvider>
  );
}

export function renderWithEui(ui: ReactElement) {
  return render(withEui(ui));
}
