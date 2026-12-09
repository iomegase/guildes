import { describe, expect, it } from 'vitest';
import { autonomyReport, availabilityMonths, FOOD_GROUPS, maturityFactor, suggestForGaps, type GardenComposition } from '@guildes/engine';
import { FOOD, FOOD_BY_ID, PLANT_BY_ID, PLANTS } from '../src';

describe('données alimentaires', () => {
  it('chaque fiche pointe vers une plante existante, valeurs plausibles', () => {
    for (const f of FOOD) {
      expect(PLANT_BY_ID.has(f.plantId), f.plantId).toBe(true);
      expect(f.yieldKg, f.plantId).toBeGreaterThan(0);
      expect(f.edibleFraction, f.plantId).toBeLessThanOrEqual(1);
      expect(f.harvestMonths.every((m) => m >= 1 && m <= 12), f.plantId).toBe(true);
      expect(f.per100g.kcal, f.plantId).toBeGreaterThan(0);
      expect(f.per100g.protein + f.per100g.fat + f.per100g.carbs, f.plantId).toBeLessThan(100);
    }
  });
  it('tous les groupes sont représentés, dont les protéines végétales', () => {
    for (const g of FOOD_GROUPS) expect(FOOD.filter((f) => f.group === g).length, g).toBeGreaterThanOrEqual(4);
    const proteinRich = FOOD.filter((f) => f.per100g.protein >= 15).map((f) => f.plantId);
    for (const id of ['lentille', 'pois-chiche', 'haricot-sec', 'soja', 'lupin-blanc', 'noyer', 'courge-graines']) expect(proteinRich).toContain(id);
  });
  it('les légumes et fruitiers comestibles ont une fiche', () => {
    const missing = PLANTS.filter((p) => p.functions.includes('EDIBLE') && !p.functions.includes('AROMATIC') && p.categories.some((c) => c === 'LEGUME' || c === 'FRUITIER') && !FOOD_BY_ID.has(p.id));
    // Tolérance : quelques plantes marginales (feuilles de cédrèle, houblon…)
    expect(missing.length, missing.map((p) => p.id).join(',')).toBeLessThan(10);
  });
});

describe('calcul d’autonomie', () => {
  it('disponibilité : récolte + conservation, y compris à cheval sur l’année', () => {
    expect(availabilityMonths(FOOD_BY_ID.get('pommier')!)).toEqual([0, 1, 2, 7, 8, 9, 10, 11]);
    expect(availabilityMonths(FOOD_BY_ID.get('topinambour')!)).toEqual([0, 1, 2, 10, 11]);
  });
  it('maturité progressive des arbres', () => {
    const pommier = PLANT_BY_ID.get('pommier')!;
    expect(maturityFactor(pommier, 1)).toBe(0);
    expect(maturityFactor(pommier, 4)).toBe(1);
    expect(maturityFactor(PLANT_BY_ID.get('tomate')!, 0)).toBe(1);
  });

  const comp: GardenComposition = {
    plants: [
      { plantId: 'pommier', count: 4 },
      { plantId: 'poirier', count: 2 },
      { plantId: 'noyer', count: 1 },
      { plantId: 'noisetier', count: 4 },
      { plantId: 'cassissier', count: 4 },
      { plantId: 'framboisier', count: 10 },
      { plantId: 'chou-daubenton', count: 4 },
    ],
    beds: [
      { plantId: 'pomme-de-terre', areaM2: 40 },
      { plantId: 'tomate', areaM2: 10 },
      { plantId: 'courge', areaM2: 20 },
      { plantId: 'haricot-sec', areaM2: 40 },
      { plantId: 'carotte', areaM2: 10 },
      { plantId: 'poireau', areaM2: 10 },
    ],
  };
  const args = { comp, plants: PLANT_BY_ID, food: FOOD_BY_ID };

  it('sans nombre de personnes : production seule, pas de couverture', () => {
    const r = autonomyReport({ ...args, year: 6 });
    expect(r.coverage).toBeUndefined();
    expect(r.production.byGroup.FRUIT).toBeGreaterThan(200);
    expect(r.production.nutrients.protein).toBeGreaterThan(0);
  });

  it('avec 2 personnes : couvertures, manques et soudure de printemps', () => {
    const r = autonomyReport({ ...args, year: 6, people: 2, level: 1 });
    expect(r.coverage!.byGroup.FRUIT).toBeGreaterThan(0.8);
    expect(r.gaps).toContain('PROTEO');
    expect(r.soudure.some((m) => m >= 3 && m <= 5)).toBe(true); // avril-juin
    const sugg = suggestForGaps(r, PLANTS, FOOD_BY_ID);
    expect(sugg.length).toBeGreaterThan(3);
    expect(sugg.some((s) => s.food.group === 'PROTEO')).toBe(true);
  });

  it('les premières années, seuls les annuelles et petits fruits produisent', () => {
    const y1 = autonomyReport({ ...args, year: 1 });
    const y8 = autonomyReport({ ...args, year: 8 });
    expect(y1.production.items.find((i) => i.plantId === 'noyer')).toBeUndefined();
    expect(y8.production.byGroup.NOIX_GRAINES).toBeGreaterThan(0);
    expect(y8.production.byGroup.FRUIT).toBeGreaterThan(y1.production.byGroup.FRUIT);
  });
});

describe('cartes des manques', () => {
  it('une carte par groupe manquant, fiches vérifiées d’abord, jamais d’aquatique ni de nom latin estimé', async () => {
    const { gapCards } = await import('@guildes/engine');
    const r = autonomyReport({ comp: { plants: [], beds: [] }, plants: PLANT_BY_ID, food: FOOD_BY_ID, year: 10, people: 2, level: 0.3 });
    const cards = gapCards(r, PLANTS, FOOD_BY_ID);
    const groups = cards.filter((c) => c.kind === 'GROUP');
    expect(groups.length).toBe(r.gaps.length);
    for (const c of groups) {
      expect(c.missingKg).toBeGreaterThan(0);
      expect(c.coverAll).toBeGreaterThan(0);
      expect(c.options[0].food.estimated).toBeFalsy();
      for (const o of c.options) {
        expect(o.plant.water).toBeLessThan(5);
        if (o.food.estimated) expect(o.plant.common.toLowerCase()).not.toBe(o.plant.latin.toLowerCase());
        expect(o.gain).toBeGreaterThan(0);
      }
    }
  });
});
