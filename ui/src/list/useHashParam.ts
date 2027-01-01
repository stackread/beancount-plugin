// The search text of a table as a state that a parameter of the URL hash keeps (PG-3, spec #451). A
// second table on the same page has its own parameter. No EUI component.
import { useCallback, useEffect, useState } from 'react';
import { readHashParam, writeHashParam } from './hashQuery';

/**
 * The text of the parameter `name` of the hash, and the function that changes it. A change replaces
 * the hash without an entry in the browser history. The text follows a change of the hash from
 * outside, for example a link or the "back" button of the browser.
 */
export function useHashParam(name: string): [text: string, change: (text: string) => void] {
  const [text, setText] = useState(() => readHashParam(name));
  useEffect(() => {
    const onHashChange = () => setText(readHashParam(name));
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [name]);
  const change = useCallback(
    (next: string) => {
      setText(next);
      writeHashParam(name, next);
    },
    [name],
  );
  return [text, change];
}
