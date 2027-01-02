import { afterEach, describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useHashParam } from './useHashParam';

afterEach(() => {
  window.history.replaceState(null, '', window.location.pathname);
});

describe('useHashParam (PG-3)', () => {
  it('gives the parameter of the hash and writes a new text into it', () => {
    window.location.hash = '#plan/aktiv?q=giro&schulden=kredit';
    const { result } = renderHook(() => useHashParam('schulden'));
    expect(result.current[0]).toBe('kredit');
    act(() => result.current[1]('karte'));
    expect(result.current[0]).toBe('karte');
    expect(window.location.hash).toBe('#plan/aktiv?q=giro&schulden=karte');
  });

  it('follows a new hash, for example the "back" button of the browser', () => {
    window.location.hash = '#plan/aktiv?q=giro';
    const { result } = renderHook(() => useHashParam('q'));
    act(() => {
      window.history.replaceState(null, '', '#plan/aktiv?q=sparkonto');
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });
    expect(result.current[0]).toBe('sparkonto');
  });
});
