import { describe, expect, it } from 'vitest';
import { countActiveCriteria, filterCatalogue, type Plant } from '../src';

const base: Omit<Plant, 'id' | 'latin' | 'common'> = {
  family: 'Rosaceae',
  strata: ['SUBCANOPY'],
  categories: ['FRUITIER'],
  functions: ['EDIBLE'],
  lifecycle: 'PERENNIAL',
  phMin: 6,
  phMax: 7,
  water: 3,
  usdaMin: 5,
  light: ['SUN'],
  height: 5,
  width: 4,
  growth: 'MEDIUM',
  yearsToMaturity: 4,
  hydromorphyTolerance: 0,
  source: 'test',
};
const mk = (common: string, extra: Partial<Plant> = {}): Plant => ({ ...base, id: common, latin: `Genus ${common}`, common, ...extra });
const names = (ps: Plant[]) => ps.map((p) => p.common);

describe('catalogue : filterCatalogue', () => {
  it('aucun critère → toutes, triées', () => {
    const ps = [mk('Zinnia'), mk('Érable'), mk('abricotier')];
    expect(names(filterCatalogue(ps, {}))).toEqual(['abricotier', 'Érable', 'Zinnia']);
  });

  it('recherche insensible aux accents, à la casse, aux espaces', () => {
    const ps = [mk('Érable champêtre', { latin: 'Acer campestre' }), mk('Pommier', { latin: 'Malus domestica' }), mk('Sureau noir')];
    expect(names(filterCatalogue(ps, { query: '  ERABLE ' }))).toEqual(['Érable champêtre']);
    expect(names(filterCatalogue(ps, { query: 'malus' }))).toEqual(['Pommier']);
    expect(names(filterCatalogue(ps, { query: 'sureau   noir' }))).toEqual(['Sureau noir']);
  });

  it('OU dans un groupe, ET entre groupes', () => {
    const ps = [
      mk('Groseillier', { categories: ['FRUITIER'], strata: ['SHRUB'] }),
      mk('Pommier', { categories: ['FRUITIER'], strata: ['SUBCANOPY'] }),
      mk('Artichaut', { categories: ['LEGUME'], strata: ['SHRUB'] }),
      mk('Sureau', { categories: ['PPAM'], strata: ['SHRUB'] }),
    ];
    expect(names(filterCatalogue(ps, { categories: ['FRUITIER', 'LEGUME'], strata: ['SHRUB'] }))).toEqual(['Artichaut', 'Groseillier']);
  });

  it('strate secondaire', () => {
    const ps = [mk('Capucine', { strata: ['CLIMBER', 'GROUNDCOVER'] }), mk('Pommier')];
    expect(names(filterCatalogue(ps, { strata: ['GROUNDCOVER'] }))).toEqual(['Capucine']);
  });

  it('eau, lumière, rusticité', () => {
    const ps = [
      mk('Sec', { water: 2 }),
      mk('Moyen', { water: 3 }),
      mk('Frais', { water: 4 }),
      mk('Mouillé', { water: 5 }),
    ];
    expect(names(filterCatalogue(ps, { waterMin: 3, waterMax: 4 }))).toEqual(['Frais', 'Moyen']);

    const lights = [mk('Ombre', { light: ['PART', 'SHADE'] }), mk('Soleil', { light: ['SUN'] })];
    expect(names(filterCatalogue(lights, { light: ['SHADE'] }))).toEqual(['Ombre']);

    const zones = [mk('Annuelle', { usdaMin: 1 }), mk('Zone6', { usdaMin: 6 }), mk('Zone7', { usdaMin: 7 })];
    expect(names(filterCatalogue(zones, { hardyToZone: 6 }))).toEqual(['Annuelle', 'Zone6']);
  });

  it('indigène et non toxique', () => {
    const ps = [
      mk('Indigène', { traits: { native: 'FR' } }),
      mk('Européenne', { traits: { native: 'EUROPE' } }),
      mk('Inconnue'),
      mk('Toxique', { traits: { native: 'FR', toxicity: 'fruits toxiques crus' } }),
    ];
    expect(names(filterCatalogue(ps, { nativeFR: true }))).toEqual(['Indigène', 'Toxique']);
    expect(names(filterCatalogue(ps, { nonToxic: true }))).toEqual(['Européenne', 'Inconnue', 'Indigène']);
  });

  it('fonctions (OU)', () => {
    const ps = [mk('Aulne', { functions: ['NITROGEN_FIXER'] }), mk('Bourrache', { functions: ['MELLIFEROUS'] }), mk('Ortie', { functions: ['MULCH'] })];
    expect(names(filterCatalogue(ps, { functions: ['NITROGEN_FIXER', 'MELLIFEROUS'] }))).toEqual(['Aulne', 'Bourrache']);
  });
});

describe('catalogue : countActiveCriteria', () => {
  it('compte les groupes actifs, hors recherche', () => {
    expect(countActiveCriteria({ query: 'x' })).toBe(0);
    expect(countActiveCriteria({ categories: [], strata: ['SHRUB'], nonToxic: true })).toBe(2);
    expect(countActiveCriteria({ waterMin: 2, waterMax: 4 })).toBe(1);
  });
});
