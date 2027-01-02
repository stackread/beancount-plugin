import { vi } from 'vitest';

/** The texts of React for invalid HTML nesting, for example a `<div>` in a `<p>`. */
const NESTING = /validateDOMNesting|cannot appear as a descendant/;

/**
 * Replaces `console.error` for one test, so that the test can read the messages of React about
 * invalid HTML nesting. Call `restore()` at the end of the test.
 */
export function watchNestingErrors() {
  const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
  return {
    /** The calls of `console.error` about invalid nesting up to now. */
    errors: () => spy.mock.calls.filter((call) => NESTING.test(String(call[0]))),
    restore: () => spy.mockRestore(),
  };
}
