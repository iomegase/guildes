import { describe, expect, it } from 'vitest';
import {
  evaluatePlant,
  formatUsdaZone,
  matchByStratum,
  Plant,
  RelationIndex,
  slopeAspect,
  summarizeDaily,
  usdaZoneFromTmin,
  correctTemperatureForAltitude,
  siteWaterIndex,
  optimizeGuild,
  proposeGuilds,
  suggestNext,
} from '../src';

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
const P = (id: string, extra: Partial<Plant> = {}): Plant => ({ ...base, id, latin: `Genus ${id}`, common: id, ...extra });

describe('climat', () => {
  it('zone USDA', () => {
    // 7a : −17,8 à −15 °C ; 7b : −15 à −12,2 °C ; 8a : −12,2 à −9,4 °C
    expect(usdaZoneFromTmin(-16)).toBe(7);
    expect(formatUsdaZone(usdaZoneFromTmin(-16))).toBe('7a');
    expect(formatUsdaZone(usdaZoneFromTmin(-13))).toBe('7b');
    expect(formatUsdaZone(usdaZoneFromTmin(-11))).toBe('8a');
    expect(usdaZoneFromTmin(-30)).toBeCloseTo(4.5);
  });
  it('correction d’altitude', () => {
    expect(correctTemperatureForAltitude(10, 0, 1000)).toBeCloseTo(3.5);
  });
  it('résumé de séries quotidiennes', () => {
    const days = [];
    for (const y of ['2020', '2021'])
      for (let m = 1; m <= 12; m++)
        days.push({ date: `${y}-${String(m).padStart(2, '0')}-15`, tmin: m === 1 ? -10 : 5, tmax: 20, precip: 60 });
    const s = summarizeDaily(days);
    expect(s.years).toBe(2);
    expect(s.annualRain).toBe(720);
    expect(s.meanAnnualExtremeMin).toBe(-10);
    expect(s.frostDaysPerYear).toBe(1);
    expect(formatUsdaZone(s.usdaZone)).toBe('8a');
  });
});

describe('terrain', () => {
  it('pente vers le sud', () => {
    // Le terrain descend vers le sud : altitudes plus hautes au nord.
    const z = [110, 110, 110, 100, 100, 100, 90, 90, 90];
    const r = slopeAspect(z, 10);
    expect(r.aspectDeg).toBe(180);
    expect(r.slopeDeg).toBeCloseTo(45, 0);
  });
  it('pente vers l’est', () => {
    const z = [10, 5, 0, 10, 5, 0, 10, 5, 0];
    expect(slopeAspect(z, 10).aspectDeg).toBe(90);
  });
  it('plat', () => {
    expect(slopeAspect(new Array(9).fill(500), 10)).toEqual({ slopeDeg: 0, aspectDeg: null });
  });
});

describe('filtrage', () => {
  const apple = P('pommier', { altMax: 1200 });
  it('exclut pH trop acide avec raison lisible', () => {
    const r = evaluatePlant(apple, { ph: 5.2 });
    expect(r.status).toBe('excluded');
    expect(r.reasons[0].message).toMatch(/pH trop acide/);
  });
  it('tolérance de pH en limite', () => {
    const r = evaluatePlant(apple, { ph: 5.8 });
    expect(r.status).toBe('ok');
    expect(r.reasons.some((x) => x.code === 'PH_EDGE')).toBe(true);
  });
  it('interrupteur pH désactivé', () => {
    const r = evaluatePlant(apple, { ph: 4 }, { usePh: false, useClimate: true, useAltitude: true, useWater: true });
    expect(r.status).toBe('ok');
  });
  it('rusticité et altitude', () => {
    expect(evaluatePlant(apple, { usdaZone: 4 }).reasons[0].code).toBe('TOO_COLD');
    expect(evaluatePlant(apple, { altitude: 1500 }).reasons[0].code).toBe('TOO_HIGH');
  });
  it('les annuelles ignorent la rusticité', () => {
    const tomato = P('tomate', { lifecycle: 'ANNUAL', usdaMin: 1, strata: ['HERBACEOUS'] });
    expect(evaluatePlant(tomato, { usdaZone: 3 }).status).toBe('ok');
  });
  it('eau : site sec', () => {
    expect(siteWaterIndex({ annualRain: 600, summerRain: 80 })).toBe(1);
    const r = evaluatePlant(P('x', { water: 4 }), { annualRain: 600, summerRain: 80 });
    expect(r.reasons.some((x) => x.code === 'TOO_DRY')).toBe(true);
  });
  it('eau : plante de bord d’eau sur sol non engorgé (aulne, Cantal 1 150 mm)', () => {
    const alder = P('aulne', { water: 5, hydromorphyTolerance: 2 });
    const site = { annualRain: 1150, summerRain: 250 };
    const r = evaluatePlant(alder, site);
    expect(r.reasons.some((x) => x.code === 'NEEDS_WET_SOIL')).toBe(true);
    expect(r.score).toBeLessThanOrEqual(70);
    // Sol engorgé : l’aulne est à sa place.
    expect(evaluatePlant(alder, { ...site, hydromorphy: 2 }).reasons.some((x) => x.code.startsWith('NEEDS_WET') || x.code.includes('DRY'))).toBe(false);
    // Une plante d’eau 4 n’est pas concernée.
    expect(evaluatePlant(P('y', { water: 4 }), site).reasons).toEqual([]);
  });
  it('groupe par strate et trie', () => {
    const res = matchByStratum([apple, P('b', { strata: ['SHRUB'], phMin: 4, phMax: 5 })], { ph: 6.5 });
    expect(res.SUBCANOPY[0].plant.id).toBe('pommier');
    expect(res.SHRUB[0].status).toBe('excluded');
  });
});

describe('guildes', () => {
  const plants: Plant[] = [
    P('pommier'),
    P('noyer', { latin: 'Juglans regia', strata: ['CANOPY'], width: 6, family: 'Juglandaceae' }),
    P('consoude', { strata: ['HERBACEOUS'], functions: ['DYNAMIC_ACCUMULATOR', 'MULCH'], width: 0.8, categories: ['SERVICE'] }),
    P('trefle', { strata: ['GROUNDCOVER'], functions: ['NITROGEN_FIXER', 'GROUNDCOVER'], width: 0.5, categories: ['SERVICE'], family: 'Fabaceae' }),
    P('ciboulette', { strata: ['HERBACEOUS'], functions: ['PEST_REPELLENT'], width: 0.3, categories: ['LEGUME', 'PPAM'] }),
    P('vigne', { strata: ['CLIMBER'], width: 2 }),
    P('tomate', { strata: ['HERBACEOUS'], lifecycle: 'ANNUAL', categories: ['LEGUME'], family: 'Solanaceae', width: 0.6 }),
  ];
  const index = new RelationIndex(
    plants,
    [
      { a: 'pommier', b: 'consoude', type: 'COMPANION', strength: 2, mechanism: 'accumulateur', confidence: 'OBSERVED' },
      { a: 'pommier', b: 'ciboulette', type: 'COMPANION', strength: 2, mechanism: 'tavelure', confidence: 'TRADITIONAL' },
      { a: 'pommier', b: 'noyer', type: 'ANTAGONIST', strength: 2, mechanism: 'juglone', confidence: 'SCIENTIFIC' },
    ],
    [
      { from: { fn: 'NITROGEN_FIXER' }, to: { woody: true }, type: 'COMPANION', strength: 2, mechanism: 'azote', confidence: 'OBSERVED' },
      { from: { genus: 'Juglans' }, to: { family: 'Solanaceae' }, type: 'ANTAGONIST', strength: 3, mechanism: 'juglone', confidence: 'SCIENTIFIC' },
    ],
  );

  it('index symétrique et règles', () => {
    expect(index.get('consoude', 'pommier')?.type).toBe('COMPANION');
    expect(index.get('trefle', 'pommier')?.origin).toBe('rule');
    expect(index.isBlocking('noyer', 'tomate')).toBe(true);
  });

  it('guilde autour d’un pivot, sans antagonisme bloquant', () => {
    const g = optimizeGuild({ plants, index, pivotId: 'pommier', areaM2: 30 }, 'MAX_ASSOCIATIONS');
    const ids = g.members.map((m) => m.plant.id);
    expect(ids).toContain('pommier');
    expect(ids).toContain('consoude');
    expect(ids).toContain('trefle');
    expect(ids).not.toContain('noyer');
    expect(g.associations.filter((a) => a.positive).length).toBeGreaterThan(2);
  });

  it('une grimpante exige un support ligneux', () => {
    const g = optimizeGuild({ plants: plants.filter((p) => !['pommier', 'noyer'].includes(p.id)), index });
    expect(g.members.map((m) => m.plant.id)).not.toContain('vigne');
  });

  it('propositions multiples', () => {
    const list = proposeGuilds({ plants, index, pivotId: 'pommier' });
    expect(list.length).toBeGreaterThanOrEqual(1);
    for (const g of list) expect(g.members.map((m) => m.plant.id)).toContain('pommier');
  });

  it('suggestions pour une guilde manuelle', () => {
    const s = suggestNext({ plants, index }, ['pommier']);
    expect(s[0].gain).toBeGreaterThan(0);
    expect(s.map((x) => x.plant.id)).not.toContain('noyer');
    const consoude = s.find((x) => x.plant.id === 'consoude');
    expect(consoude?.partners[0].mechanism).toBe('accumulateur');
  });

  it('respecte les filtres du site (pivot toujours gardé)', () => {
    const g = optimizeGuild({ plants, index, pivotId: 'pommier', site: { ph: 4 } });
    expect(g.members.map((m) => m.plant.id)).toEqual(['pommier']);
  });
});

describe('conseils : plan de compost', () => {
  it('omet les étapes sans objet (pas de « 0 à 0 kg »)', async () => {
    const { compostPlan } = await import('../src');
    const titles = compostPlan({ bedsM2: 0, trees: 3, shrubs: 0 }).map((s) => s.title);
    expect(titles).toEqual(['Arbres', 'Fabriquer sur place']);
    expect(compostPlan({ bedsM2: 0, trees: 3, shrubs: 0 }).some((s) => s.detail.includes('0 à 0'))).toBe(false);
  });
  it('garde toutes les étapes quand tout est présent', async () => {
    const { compostPlan } = await import('../src');
    expect(compostPlan({ bedsM2: 20, trees: 1, shrubs: 2 })).toHaveLength(4);
  });
});

describe('grande base (milliers de plantes importées)', () => {
  it('relations et guildes restent rapides, le pivot est gardé, les règles s’appliquent toujours', () => {
    const strata = ['CANOPY', 'SUBCANOPY', 'SHRUB', 'HERBACEOUS', 'GROUNDCOVER', 'CLIMBER', 'RHIZOSPHERE'] as const;
    const many: Plant[] = [P('pommier')];
    for (let i = 0; i < 5000; i++)
      many.push(
        P(`p${i}`, {
          latin: `Genus${i % 300} sp${i}`,
          strata: [strata[i % 7]],
          width: 0.5 + (i % 5),
          functions: i % 11 === 0 ? ['NITROGEN_FIXER'] : [],
          categories: i % 4 === 0 ? ['FRUITIER'] : [],
        }),
      );
    const t0 = performance.now();
    const index = new RelationIndex(many, [], [
      { from: { fn: 'NITROGEN_FIXER' }, to: { category: 'FRUITIER', woody: true }, type: 'COMPANION', strength: 2, confidence: 'OBSERVED', mechanism: 'azote' },
    ]);
    expect(performance.now() - t0).toBeLessThan(500);
    expect(index.get('p0', 'pommier')?.mechanism).toBe('azote'); // p0 : fixateur d'azote, pommier : fruitier ligneux
    const t1 = performance.now();
    const guilds = proposeGuilds({ plants: many, index, pivotId: 'pommier' });
    expect(performance.now() - t1).toBeLessThan(5000);
    for (const g of guilds) expect(g.members.some((m) => m.plant.id === 'pommier')).toBe(true);
  });
});
