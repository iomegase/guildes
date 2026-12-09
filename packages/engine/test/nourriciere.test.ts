import { describe, expect, it } from 'vitest';
import { gardenProduction, optimizeGuild, RelationIndex, type FoodData, type Plant } from '../src';

const base: Omit<Plant, 'id' | 'latin' | 'common'> = {
  family: 'Rosaceae',
  strata: ['HERBACEOUS'],
  categories: [],
  functions: [],
  lifecycle: 'PERENNIAL',
  phMin: 5.5,
  phMax: 7.5,
  water: 3,
  usdaMin: 5,
  light: ['SUN', 'PART'],
  height: 1,
  width: 0.6,
  growth: 'MEDIUM',
  yearsToMaturity: 2,
  hydromorphyTolerance: 0,
  source: 'test',
};
const P = (id: string, extra: Partial<Plant> = {}): Plant => ({ ...base, id, latin: `Genus${id} sp`, common: id, ...extra });
const F = (plantId: string, group: FoodData['group'], yieldKg: number, extra: Partial<FoodData> = {}): FoodData => ({
  plantId, group, unit: 'PLANT', yieldKg, edibleFraction: 1, harvestMonths: [9], storageMonths: 0, per100g: { kcal: 100, protein: 2, fat: 1, carbs: 20 }, source: 'test', ...extra,
});

describe('profil Nourricière', () => {
  const plants = [
    P('pommier', { strata: ['SUBCANOPY'], width: 4, height: 5, categories: ['FRUITIER'] }),
    P('noisetier', { strata: ['SHRUB'], width: 3, height: 4 }),
    P('sureau', { strata: ['SHRUB'], width: 3, height: 4, functions: ['MELLIFEROUS', 'BENEFICIAL_ATTRACTOR'] }), // très « associatif », ne nourrit pas
    P('oseille', { strata: ['HERBACEOUS'] }),
    P('consoude', { strata: ['HERBACEOUS'], functions: ['DYNAMIC_ACCUMULATOR', 'MULCH'] }),
    P('trefle', { strata: ['GROUNDCOVER'], functions: ['NITROGEN_FIXER', 'GROUNDCOVER'] }),
  ];
  const food = new Map(
    [F('pommier', 'FRUIT', 40), F('noisetier', 'NOIX_GRAINES', 4, { storageMonths: 8, harvestMonths: [9, 10] }), F('oseille', 'LEGUME', 1, { harvestMonths: [4, 5, 6] })].map((f) => [f.plantId, f]),
  );
  const index = new RelationIndex(plants, [], [
    { from: { fn: 'MELLIFEROUS' }, to: { category: 'FRUITIER' }, type: 'COMPANION', strength: 2, confidence: 'OBSERVED', mechanism: 'pollinisation' },
  ]);
  const req = { plants, index, pivotId: 'pommier', food, maxPlants: 4, areaM2: 30 };

  it('comble le manque désigné (fruits à coque) et produit plus que la guilde équilibrée', () => {
    const nour = optimizeGuild({ ...req, foodWeights: { NOIX_GRAINES: 2, FRUIT: 0.2, LEGUME: 0.5 } }, 'NOURRICIERE');
    const bal = optimizeGuild(req, 'BALANCED');
    const ids = nour.members.map((m) => m.plant.id);
    expect(ids).toContain('noisetier');
    const kg = (g: typeof nour) => gardenProduction({ plants: g.members.map((m) => ({ plantId: m.plant.id, count: 1 })), beds: [] }, new Map(plants.map((p) => [p.id, p])), food, 10).byGroup;
    const sum = (o: Record<string, number>) => Object.values(o).reduce((a, b) => a + b, 0);
    expect(sum(kg(nour))).toBeGreaterThan(sum(kg(bal)));
    expect(nour.breakdown.food).toBeGreaterThan(0);
  });

  it('sans rendements fournis : se comporte comme une guilde ordinaire', () => {
    const g = optimizeGuild({ plants, index, pivotId: 'pommier', maxPlants: 4, areaM2: 30 }, 'NOURRICIERE');
    expect(g.breakdown.food).toBe(0);
  });
});

describe('rendement d’une plante en planche', () => {
  it('une grimpante annuelle étalée sur 15 m ne compte pas pour 177 m² de culture', async () => {
    const { plantAnnualKg } = await import('../src');
    const courge = P('courge', { strata: ['CLIMBER'], lifecycle: 'ANNUAL', width: 15 });
    expect(plantAnnualKg(courge, F('courge', 'LEGUME', 2, { unit: 'M2' }))).toBe(8); // 4 m² au plus × 2 kg/m²
  });
});

describe('describeGuild', () => {
  it('résume une guilde composée à la main : strates dans l’ordre, associations, fonctions absentes', async () => {
    const { describeGuild } = await import('../src');
    const plants = [
      P('trefle', { strata: ['GROUNDCOVER'], functions: ['NITROGEN_FIXER', 'GROUNDCOVER'] }),
      P('pommier', { strata: ['SUBCANOPY'], width: 4, categories: ['FRUITIER'] }),
      P('consoude', { functions: ['DYNAMIC_ACCUMULATOR', 'MULCH'] }),
    ];
    const index = new RelationIndex(plants, [{ a: 'trefle', b: 'pommier', type: 'COMPANION', strength: 2, confidence: 'OBSERVED', mechanism: 'azote', source: 't' } as any], []);
    const g = describeGuild({ plants, index }, ['trefle', 'pommier', 'consoude', 'inconnue']);
    expect(g.members.map((m) => m.plant.id)).toEqual(['pommier', 'consoude', 'trefle']);
    expect(g.associations.filter((a) => a.positive)).toHaveLength(1);
    expect(g.missingFunctions).toContain('MELLIFEROUS');
    expect(g.missingFunctions).not.toContain('NITROGEN_FIXER');
  });
});
