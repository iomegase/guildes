import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseFiche } from './meteofrance-lib';

// Extrait de la fiche climatologique Météo-France d'Aurillac (Licence Ouverte).
const fiche = readFileSync(resolve(__dirname, 'fixtures/ficheclim-15014004-extrait.data'), 'utf8');

describe('importeur Météo-France — fiche climatologique', () => {
  it('lit altitude, normales mensuelles et jours froids', () => {
    const s = parseFiche(fiche)!;
    expect(s.alt).toBe(632);
    expect(s.name).toBe('AURILLAC');
    expect(s.tmin).toEqual([-0.5, -0.8, 1.7, 4, 7.6, 10.7, 12.5, 12.4, 9.1, 6.9, 2.8, 0.3]);
    expect(s.tmax[0]).toBe(6.9);
    expect(s.rain).toHaveLength(12);
    expect(s.rain[10]).toBe(117.8);
    expect([s.frost, s.below5, s.below10]).toEqual([70.6, 17.2, 2.9]);
  });
  it('fins de ligne Windows et « . » = 0', () => {
    const s = parseFiche(fiche.replace(/\n/g, '\r\n').replace('      2.9;\n', '         .;\n').replace('      2.9;\r\n', '         .;\r\n'))!;
    expect(s.below10).toBe(0);
  });
  it('fiche sans températures : ignorée', () => {
    expect(parseFiche(fiche.replace(/Température minimale \(Moyenne en °C\);/, 'Autre;'))).toBeUndefined();
  });
});
