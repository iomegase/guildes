import { describe, expect, it } from 'vitest';
import type { Plant } from '@guildes/engine';
import { estimateFood } from '../src/food-estimate';

const base: Omit<Plant, 'id' | 'latin' | 'common'> = {
  family: 'Rosaceae',
  strata: ['SUBCANOPY'],
  categories: [],
  functions: ['EDIBLE'],
  lifecycle: 'PERENNIAL',
  phMin: 5.5,
  phMax: 7.5,
  water: 3,
  usdaMin: 5,
  light: ['SUN'],
  height: 6,
  width: 4,
  growth: 'MEDIUM',
  yearsToMaturity: 6,
  hydromorphyTolerance: 0,
  source: 'permapeople',
};
const P = (extra: Partial<Plant> = {}): Plant => ({ ...base, id: 'x', latin: 'Genus x', common: 'x', ...extra });

describe('rendement estimé des plantes importées', () => {
  it('petit arbre à fruits : fruits, par pied, marqué estimé', () => {
    expect(estimateFood(P(), ['Fruit', 'Leaves'])).toMatchObject({ group: 'FRUIT', unit: 'PLANT', yieldKg: 15, estimated: true });
  });
  it('graines : légumineuse sèche, fruit à coque d’arbre, céréale, autre graine', () => {
    expect(estimateFood(P({ family: 'Fabaceae', strata: ['HERBACEOUS'], lifecycle: 'ANNUAL' }), ['Seed'])).toMatchObject({ group: 'PROTEO', unit: 'M2' });
    expect(estimateFood(P({ strata: ['CANOPY'], family: 'Juglandaceae' }), ['Seed'])).toMatchObject({ group: 'NOIX_GRAINES', yieldKg: 8 });
    expect(estimateFood(P({ strata: ['HERBACEOUS'], family: 'Amaranthaceae', lifecycle: 'ANNUAL' }), ['Seed', 'Leaves'])).toMatchObject({ group: 'FECULENT' });
    expect(estimateFood(P({ strata: ['HERBACEOUS'], family: 'Asteraceae', lifecycle: 'ANNUAL' }), ['Seed'])).toMatchObject({ group: 'NOIX_GRAINES', unit: 'M2' });
  });
  it('feuilles et racines : légumes (au m² pour une annuelle, par pied pour une vivace)', () => {
    expect(estimateFood(P({ strata: ['HERBACEOUS'], lifecycle: 'ANNUAL' }), ['Leaves'])).toMatchObject({ group: 'LEGUME', unit: 'M2' });
    expect(estimateFood(P({ strata: ['HERBACEOUS'] }), ['Root'])).toMatchObject({ group: 'LEGUME', unit: 'PLANT', yieldKg: 0.5 });
  });
  it('fruit-légume annuel (courge) compté en légume', () => {
    expect(estimateFood(P({ strata: ['CLIMBER'], lifecycle: 'ANNUAL', categories: ['FRUITIER'] }), ['Fruit', 'Seed'])).toMatchObject({ group: 'LEGUME', unit: 'M2' });
  });
  it('sève, écorce, nectar seuls : pas de rendement compté', () => {
    expect(estimateFood(P(), ['Sap', 'Inner bark'])).toBeUndefined();
  });
});
