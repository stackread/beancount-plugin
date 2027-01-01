import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  keepHashQuery,
  readHashParam,
  replaceHash,
  SEARCH_PARAM,
  splitHashQuery,
  withHashParam,
  withHashQuery,
  writeHashParam,
} from './hashQuery';

afterEach(() => {
  window.history.replaceState(null, '', window.location.pathname);
});

describe('hashQuery (spec #81 Q7, PG-3)', () => {
  it('splits the hash into the path and the search text', () => {
    expect(splitHashQuery('#buchungen?q=betrag%3E100')).toEqual({ path: '#buchungen', query: 'betrag>100' });
    expect(splitHashQuery('#buchungen/b-60/verlauf?q=status%3Aoffen')).toEqual({ path: '#buchungen/b-60/verlauf', query: 'status:offen' });
    expect(splitHashQuery('#buchungen')).toEqual({ path: '#buchungen', query: '' });
    expect(splitHashQuery('#buchungen?x=1')).toEqual({ path: '#buchungen', query: '' });
    expect(splitHashQuery('')).toEqual({ path: '', query: '' });
  });

  it('reads a text with a space, an umlaut, a quote and a plus sign as the page wrote it', () => {
    const text = 'empfänger:"Bäckerei am Platz" betrag<-50 a+b';
    expect(splitHashQuery(withHashQuery('#buchungen', text))).toEqual({ path: '#buchungen', query: text });
    expect(withHashQuery('#buchungen', 'betrag<-50')).toBe('#buchungen?q=betrag%3C-50');
  });

  it('reads the search text of the current hash', () => {
    window.location.hash = '#buchungen?q=betrag%3E100';
    expect(readHashParam(SEARCH_PARAM)).toBe('betrag>100');
    window.location.hash = '#buchungen';
    expect(readHashParam(SEARCH_PARAM)).toBe('');
  });

  it('writes the search text with history.replaceState and keeps the path', () => {
    window.location.hash = '#buchungen/b-60';
    const replaceState = vi.spyOn(window.history, 'replaceState');
    const onHashChange = vi.fn();
    window.addEventListener('hashchange', onHashChange);
    const entries = window.history.length;
    writeHashParam(SEARCH_PARAM, 'status:offen');
    expect(window.location.hash).toBe('#buchungen/b-60?q=status%3Aoffen');
    writeHashParam(SEARCH_PARAM, 'status:neu');
    expect(window.location.hash).toBe('#buchungen/b-60?q=status%3Aneu');
    expect(replaceState).toHaveBeenCalledTimes(2);
    expect(window.history.length).toBe(entries);
    expect(onHashChange).not.toHaveBeenCalled();
    window.removeEventListener('hashchange', onHashChange);
    replaceState.mockRestore();
  });

  it('removes "?q=" for an empty search text', () => {
    window.location.hash = '#buchungen?q=status%3Aoffen';
    writeHashParam(SEARCH_PARAM, '');
    expect(window.location.hash).toBe('#buchungen');
    writeHashParam(SEARCH_PARAM, 'a');
    writeHashParam(SEARCH_PARAM, '   ');
    expect(window.location.hash).toBe('#buchungen');
  });

  it('writes the search text also without a page in the hash', () => {
    writeHashParam(SEARCH_PARAM, 'a');
    expect(window.location.hash).toBe('#?q=a');
    expect(window.location.search).toBe('');
    writeHashParam(SEARCH_PARAM, '');
    expect(window.location.hash).toBe('');
  });

  it('keeps the search text for a new path', () => {
    window.location.hash = '#buchungen?q=status%3Aoffen';
    expect(keepHashQuery('#buchungen/b-60')).toBe('#buchungen/b-60?q=status%3Aoffen');
    window.location.hash = '#buchungen';
    expect(keepHashQuery('#buchungen/b-60')).toBe('#buchungen/b-60');
  });

  it('sets and removes "q" and keeps each other parameter (spec #247 Q4)', () => {
    expect(withHashQuery('#bericht/unterschiede?jahr=2025', 'kategorie:auto')).toBe(
      '#bericht/unterschiede?jahr=2025&q=kategorie%3Aauto',
    );
    expect(withHashQuery('#bericht/unterschiede?jahr=2025&q=alt', 'neu')).toBe('#bericht/unterschiede?jahr=2025&q=neu');
    expect(withHashQuery('#bericht/unterschiede?jahr=2025&q=alt', '')).toBe('#bericht/unterschiede?jahr=2025');
    expect(withHashQuery('#bericht/unterschiede?q=alt', ' ')).toBe('#bericht/unterschiede');
    expect(withHashQuery('#buchungen', 'betrag>100')).toBe('#buchungen?q=betrag%3E100');
    // A space is "%20", as before spec #247.
    expect(withHashQuery('#buchungen', 'a b')).toBe('#buchungen?q=a%20b');
  });

  it('writes the search text and keeps "jahr="', () => {
    window.location.hash = '#bericht/unterschiede?jahr=2025';
    writeHashParam(SEARCH_PARAM, 'auto');
    expect(window.location.hash).toBe('#bericht/unterschiede?jahr=2025&q=auto');
    writeHashParam(SEARCH_PARAM, '');
    expect(window.location.hash).toBe('#bericht/unterschiede?jahr=2025');
  });

  it('keeps each parameter of the current hash for a new path', () => {
    window.location.hash = '#bericht/unterschiede?jahr=2025&q=auto';
    expect(keepHashQuery('#bericht/unterschiede/a-01')).toBe('#bericht/unterschiede/a-01?jahr=2025&q=auto');
    // A parameter of the new path replaces the one of the current hash.
    expect(keepHashQuery('#bericht/unterschiede/a-01?jahr=2024')).toBe('#bericht/unterschiede/a-01?jahr=2024&q=auto');
  });

  it('replaces the hash without an entry in the browser history', () => {
    const entries = window.history.length;
    replaceHash('#bericht/prognose/zahlungen/6?q=miete');
    expect(window.location.hash).toBe('#bericht/prognose/zahlungen/6?q=miete');
    replaceHash('#');
    expect(window.location.hash).toBe('');
    expect(window.history.length).toBe(entries);
  });
});

describe('a named parameter of the hash (spec #451, PG-3)', () => {
  it('reads the parameter with this name, and "" without it', () => {
    window.location.hash = '#plan/aktiv?ansicht=konten&q=saldo%3C0&schulden=zinssatz%3E4%20kredit';
    expect(readHashParam('schulden')).toBe('zinssatz>4 kredit');
    expect(readHashParam('q')).toBe('saldo<0');
    expect(readHashParam('baum')).toBe('');
    window.location.hash = '#plan/aktiv';
    expect(readHashParam('schulden')).toBe('');
  });

  it('sets, replaces and removes one parameter and keeps the text of each other one', () => {
    const hash = '#plan/aktiv?ansicht=konten&q=a%20b';
    expect(withHashParam(hash, 'schulden', 'zinssatz>4')).toBe('#plan/aktiv?ansicht=konten&q=a%20b&schulden=zinssatz%3E4');
    expect(withHashParam('#plan/aktiv?schulden=alt&q=a%20b', 'schulden', 'neu')).toBe('#plan/aktiv?q=a%20b&schulden=neu');
    expect(withHashParam('#plan/aktiv?schulden=alt&q=a%20b', 'schulden', ' ')).toBe('#plan/aktiv?q=a%20b');
    expect(withHashParam('#plan/aktiv?schulden=alt', 'schulden', '')).toBe('#plan/aktiv');
  });

  it('writes the parameter into the current hash without an entry in the browser history', () => {
    window.location.hash = '#plan/aktiv?ansicht=konten&q=giro';
    const entries = window.history.length;
    writeHashParam('schulden', 'kredit');
    expect(window.location.hash).toBe('#plan/aktiv?ansicht=konten&q=giro&schulden=kredit');
    writeHashParam('schulden', '');
    expect(window.location.hash).toBe('#plan/aktiv?ansicht=konten&q=giro');
    expect(window.history.length).toBe(entries);
  });
});
