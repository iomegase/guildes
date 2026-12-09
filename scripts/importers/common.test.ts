import { describe, expect, it } from 'vitest';
import { binomial, parseCsv } from './common';

describe('importeurs — outils communs', () => {
  it('CSV avec guillemets et séparateur', () => {
    const rows = parseCsv('a;b\n"x;1";"dit ""oui"""\n2;3\n', ';');
    expect(rows).toEqual([
      { a: 'x;1', b: 'dit "oui"' },
      { a: '2', b: '3' },
    ]);
  });
  it('binôme latin normalisé', () => {
    expect(binomial('Malus domestica Borkh.')).toBe('malus domestica');
    expect(binomial('Prunus domestica subsp. syriaca')).toBe('prunus domestica');
    expect(binomial('Mentha x piperita')).toBe('mentha x piperita');
    expect(binomial('Mentha × piperita L.')).toBe('mentha x piperita');
  });
});
