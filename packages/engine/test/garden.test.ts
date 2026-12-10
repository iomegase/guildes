import { describe, expect, it } from 'vitest';
import { bestGuildFor, cropAffinity, RelationIndex, suggestCrops, type FoodData, type Plant } from '../src';

const P = (id: string, extra: Partial<Plant> = {}): Plant =>
  ({ id, latin: `Genus${id} sp`, common: id, family: 'X', strata: ['HERBACEOUS'], categories: [], functions: [], lifecycle: 'ANNUAL', phMin: 5.5, phMax: 7.5, water: 3, usdaMin: 5, light: ['SUN'], height: 1, width: 0.5, growth: 'FAST', yearsToMaturity: 0, hydromorphyTolerance: 0, source: 't', ...extra }) as Plant;
const F = (plantId: string, extra: Partial<FoodData> = {}): FoodData => ({ plantId, group: 'LEGUME', unit: 'M2', yieldKg: 2, edibleFraction: 1, harvestMonths: [8], storageMonths: 0, per100g: { kcal: 30, protein: 1, fat: 0, carbs: 5 }, source: 't', ...extra });
const pair = (a: string, b: string, type: 'COMPANION' | 'ANTAGONIST', strength = 2) => ({ a, b, type, strength, confidence: 'OBSERVED', mechanism: type === 'COMPANION' ? 'azote' : 'allélopathie', source: 't' }) as any;

const plants = [
  P('pommier', { strata: ['SUBCANOPY'], lifecycle: 'PERENNIAL' }),
  P('trefle', { strata: ['GROUNDCOVER'], lifecycle: 'PERENNIAL' }),
  P('noyer', { strata: ['CANOPY'], lifecycle: 'PERENNIAL' }),
  P('haricot'),
  P('courge'),
  P('tomate'),
];
const food = new Map(['haricot', 'courge', 'tomate'].map((id) => [id, F(id)]));
const idx = new RelationIndex(plants, [pair('haricot', 'pommier', 'COMPANION'), pair('courge', 'trefle', 'COMPANION', 1), pair('tomate', 'pommier', 'COMPANION'), pair('tomate', 'noyer', 'ANTAGONIST')], []);

describe('potager de la guilde', () => {
  it('affinité : positives moins incompatibilités', () => {
    expect(cropAffinity(idx, 'haricot', ['pommier', 'trefle']).score).toBe(2);
    expect(cropAffinity(idx, 'tomate', ['pommier', 'noyer']).score).toBe(-1);
  });
  it('range une culture dans la guilde où elle est le mieux associée', () => {
    const guilds = [{ id: 'g-noyer', memberIds: ['noyer'] }, { id: 'g-pommier', memberIds: ['pommier'] }];
    expect(bestGuildFor(idx, 'tomate', guilds)).toBe('g-pommier');
    expect(bestGuildFor(idx, 'haricot', [])).toBeUndefined();
  });
  it('suggère les cultures qui profitent de la guilde, sans incompatibilité ni doublon', () => {
    const s = suggestCrops(idx, plants, food, ['pommier', 'trefle', 'noyer'], { exclude: new Set(['courge']) });
    expect(s.map((x) => x.plant.id)).toEqual(['haricot']); // tomate : incompatible avec le noyer ; courge : déjà au potager
  });
});

describe('variété des cultures suggérées', () => {
  it('une culture aux bénéfices variés passe devant une culture liée à tous par le même mécanisme', () => {
    const trees = ['a', 'b', 'c', 'd'].map((id) => P(id, { strata: ['SUBCANOPY'], lifecycle: 'PERENNIAL' }));
    const crops = [P('feve'), P('capucine')];
    const all = [...trees, ...crops];
    const pairs = [
      ...trees.map((t) => ({ ...pair('feve', t.id, 'COMPANION'), mechanism: 'azote' })),
      { ...pair('capucine', 'a', 'COMPANION'), mechanism: 'attire les auxiliaires' },
      { ...pair('capucine', 'b', 'COMPANION'), mechanism: 'plante piège' },
      { ...pair('capucine', 'c', 'COMPANION'), mechanism: 'couvre-sol' },
    ];
    const s = suggestCrops(new RelationIndex(all, pairs, []), all, new Map(crops.map((c) => [c.id, F(c.id)])), trees.map((t) => t.id));
    expect(s.map((x) => x.plant.id)).toEqual(['capucine', 'feve']);
  });
});
