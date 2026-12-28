import { describe, expect, it } from 'vitest';
import { NOTE_MAX_SENTENCES, sentenceCount } from './noteText';

describe('sentenceCount', () => {
  it('has the limit of H-35', () => {
    expect(NOTE_MAX_SENTENCES).toBe(2);
  });

  it('counts the sentences of a text', () => {
    expect(sentenceCount('')).toBe(0);
    expect(sentenceCount('Juni 2026 ist der laufende Monat.')).toBe(1);
    expect(sentenceCount('Juni 2026 ist der laufende Monat. Seine Spalte hat einen grauen Hintergrund.')).toBe(2);
    expect(sentenceCount('Eins. Zwei. Ist das drei?')).toBe(3);
  });

  it('does not count a period inside a date or an amount', () => {
    expect(sentenceCount('Konten: Saldo am 07.12.2026. Kategorien: Summe für Jänner–Dezember 2026.')).toBe(2);
    expect(sentenceCount('Die Fläche zeigt den Bereich unter dem Überziehungsrahmen (−1.000 €).')).toBe(1);
  });

  it('counts a text without an end mark as one sentence', () => {
    expect(sentenceCount('Über Budget: schattierter Bereich über der Linie „Budget“ (400 €)')).toBe(1);
    expect(sentenceCount('Ein Satz. Ein Rest ohne Punkt')).toBe(2);
  });
});
