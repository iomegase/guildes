import { describe, expect, it } from 'vitest';
import { completeness, type Plant } from '../src';

const p: Plant = {
  id: 'menthe',
  latin: 'Mentha spicata',
  common: 'Menthe verte',
  family: 'Lamiaceae',
  strata: ['HERBACEOUS'],
  categories: [],
  functions: [],
  lifecycle: 'PERENNIAL',
  phMin: 5.5,
  phMax: 7.5,
  water: 3,
  usdaMin: 4,
  light: ['SUN'],
  height: 0.6,
  width: 0.6,
  growth: 'FAST',
  yearsToMaturity: 1,
  hydromorphyTolerance: 0,
  source: 'test',
};

describe('fiabilité', () => {
  it('un champ critique estimé compte pour moitié, mais la fiche reste utilisable', () => {
    const full = completeness(p);
    const est = completeness({ ...p, estimated: ['phMin', 'phMax'] });
    expect(full.critical).toBe(1);
    expect(est.critical).toBeCloseTo(11 / 12);
    expect(est.usable).toBe(true);
    expect(est.score).toBeLessThan(full.score);
  });
});
