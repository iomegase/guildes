import { describe, expect, it } from 'vitest';
import { matchByStratum, proposeGuilds, STRATA, suggestNext } from '@guildes/engine';
import { getRelationIndex, PAIRS, PLANTS } from '../src';

describe('intégrité de la base plantes', () => {
  it('ids et noms latins uniques', () => {
    expect(new Set(PLANTS.map((p) => p.id)).size).toBe(PLANTS.length);
    expect(new Set(PLANTS.map((p) => p.latin)).size).toBe(PLANTS.length);
  });
  it('valeurs cohérentes', () => {
    for (const p of PLANTS) {
      expect(p.phMin, p.id).toBeLessThan(p.phMax);
      expect(p.phMin, p.id).toBeGreaterThanOrEqual(3.5);
      expect(p.phMax, p.id).toBeLessThanOrEqual(9);
      expect(p.height, p.id).toBeGreaterThan(0);
      expect(p.width, p.id).toBeGreaterThan(0);
      expect(p.usdaMin, p.id).toBeGreaterThanOrEqual(1);
      expect(p.strata.length, p.id).toBeGreaterThan(0);
    }
  });
  it('toutes les strates et catégories sont couvertes', () => {
    for (const s of STRATA) expect(PLANTS.some((p) => p.strata[0] === s), s).toBe(true);
    for (const c of ['LEGUME', 'FRUITIER', 'PPAM', 'SERVICE'] as const)
      expect(PLANTS.filter((p) => p.categories.includes(c)).length, c).toBeGreaterThan(20);
  });
  it('les paires référencent des plantes existantes', () => {
    const ids = new Set(PLANTS.map((p) => p.id));
    for (const r of PAIRS) {
      expect(ids.has(r.a), r.a).toBe(true);
      expect(ids.has(r.b), r.b).toBe(true);
    }
  });
});

describe('scénarios réels', () => {
  const index = getRelationIndex();
  const pyrenees = { ph: 6.2, usdaZone: 7, altitude: 600, annualRain: 1000, summerRain: 200 };

  it('filtrage < 50 ms sur toute la base', () => {
    const t0 = performance.now();
    const res = matchByStratum(PLANTS, pyrenees);
    const dt = performance.now() - t0;
    expect(dt).toBeLessThan(50);
    expect(res.SUBCANOPY.find((r) => r.plant.id === 'olivier')?.status).toBe('excluded');
  });

  it('règles resserrées : l’aubépine pollinise le pommier, mais deux fruitiers ne se « pollinisent » pas par règle', () => {
    expect(index.get('aubepine', 'pommier')?.mechanism).toBe('pollinisation');
    expect(index.get('cerisier', 'pommier')?.mechanism).not.toBe('pollinisation');
  });

  it('le noyer n’accepte pas de solanacées ni de pommier', () => {
    expect(index.isBlocking('noyer', 'tomate')).toBe(true);
    expect(index.isBlocking('noyer', 'pommier')).toBe(true);
  });

  it('guildes du pommier : contrastées, riches en associations, sans blocage', () => {
    const t0 = performance.now();
    const list = proposeGuilds({ plants: PLANTS, index, pivotId: 'pommier', site: pyrenees });
    const dt = performance.now() - t0;
    expect(dt).toBeLessThan(5000);
    expect(list.length).toBeGreaterThanOrEqual(2);
    for (const g of list) {
      const ids = g.members.map((m) => m.plant.id);
      expect(ids).toContain('pommier');
      for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) expect(index.isBlocking(ids[i], ids[j])).toBe(false);
      expect(g.associations.filter((a) => a.positive).length).toBeGreaterThan(5);
      expect(new Set(g.members.map((m) => m.plant.strata[0])).size).toBeGreaterThanOrEqual(4);
    }
    const fruit = list.find((g) => g.profile === 'FRUITIER');
    const med = list.find((g) => g.profile === 'MEDICINAL');
    if (fruit && med) {
      const nb = (g: typeof fruit, c: string) => g.members.filter((m) => m.plant.categories.includes(c as never)).length;
      expect(nb(fruit, 'FRUITIER')).toBeGreaterThanOrEqual(nb(med, 'FRUITIER'));
      expect(nb(med, 'PPAM')).toBeGreaterThanOrEqual(nb(fruit, 'PPAM'));
    }
  });

  it('sans pH : un myrtillier pivot reste proposable sur sol calcaire', () => {
    const site = { ...pyrenees, ph: 8 };
    const off = { usePh: false, useClimate: true, useAltitude: true, useWater: true };
    const list = proposeGuilds({ plants: PLANTS, index, pivotId: 'myrtillier-geant', site, filters: off });
    expect(list[0].members.length).toBeGreaterThan(3);
  });

  it('suggestions explicables', () => {
    const s = suggestNext({ plants: PLANTS, index, site: pyrenees }, ['pommier', 'consoude']);
    expect(s.length).toBeGreaterThan(5);
    expect(s[0].partners.length).toBeGreaterThan(0);
  });
});

describe('traits et fiabilité', () => {
  it('fruitiers domestiqués : pas indigènes de France (pommier, poirier, prunier, noyer)', () => {
    const byId = new Map(PLANTS.map((p) => [p.id, p]));
    for (const id of ['pommier', 'poirier', 'prunier', 'noyer']) expect(byId.get(id)?.traits?.native, id).not.toBe('FR');
  });
  it('les traits référencent des plantes existantes', async () => {
    const { TRAITS } = await import('../src');
    const ids = new Set(PLANTS.map((p) => p.id));
    for (const id of TRAITS.keys()) expect(ids.has(id), id).toBe(true);
  });
  it('tous les fruitiers ligneux ont une pollinisation renseignée', () => {
    const woody = PLANTS.filter((p) => p.categories.includes('FRUITIER') && ['CANOPY', 'SUBCANOPY', 'SHRUB'].includes(p.strata[0]));
    const missing = woody.filter((p) => !p.traits?.pollination).map((p) => p.id);
    expect(missing, missing.join(',')).toEqual([]);
  });
  it('score de fiabilité : toutes les fiches curées sont utilisables', async () => {
    const { completeness } = await import('@guildes/engine');
    for (const p of PLANTS) expect(completeness(p).usable, p.id).toBe(true);
    const pommier = completeness(PLANTS.find((p) => p.id === 'pommier')!);
    const radis = completeness(PLANTS.find((p) => p.id === 'radis')!);
    expect(pommier.score).toBeGreaterThan(radis.score);
  });
  it('alertes pollinisation et gel tardif dans les guildes', () => {
    const index = getRelationIndex();
    const g = proposeGuilds({ plants: PLANTS, index, pivotId: 'kiwai' })[0];
    expect(g.warnings.join(' ')).toMatch(/Kiwaï : planter au moins un pied mâle/);
  });
});
