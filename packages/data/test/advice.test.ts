import { describe, expect, it } from 'vitest';
import { actionPlan, groundPrep, howToPlant, lastFrostMonth, mulchFor, phAdvice, plantingWindow, targetPhRange } from '@guildes/engine';
import { PLANT_BY_ID } from '../src';

const P = (id: string) => PLANT_BY_ID.get(id)!;

describe('conseils', () => {
  it('plage de pH cible d’une guilde', () => {
    const r = targetPhRange([P('pommier'), P('consoude'), P('cassissier'), P('tomate')]);
    expect(r.min).toBe(6);
    expect(r.max).toBe(7);
    const acid = targetPhRange([P('pommier'), P('myrtillier-geant'), P('consoude')]);
    expect(acid.outliers.length).toBeGreaterThan(0);
  });
  it('remonter le pH : dolomie, étalé sur plusieurs années, doses selon texture', () => {
    const a = phAdvice({ currentPh: 5, target: { min: 6, max: 7 }, texture: 'ARGILEUX', areaM2: 200 });
    expect(a.direction).toBe('UP');
    expect(a.years).toBe(2);
    expect(a.products[0].name).toMatch(/Dolomie/);
    expect(a.products[0].total![0]).toBeGreaterThan(a.products[0].per100m2[0]);
    const s = phAdvice({ currentPh: 5, target: { min: 6, max: 7 }, texture: 'SABLEUX' });
    expect(s.products[0].per100m2[1]).toBeLessThan(a.products[0].per100m2[1]);
  });
  it('baisser le pH : soufre, alerte sol calcaire', () => {
    const a = phAdvice({ currentPh: 8, target: { min: 4.5, max: 5.5 } });
    expect(a.direction).toBe('DOWN');
    expect(a.products[0].name).toMatch(/Soufre/);
    expect(a.warnings.join(' ')).toMatch(/calcaire/);
  });
  it('pH adapté : pas de correction', () => {
    expect(phAdvice({ currentPh: 6.5, target: { min: 6, max: 7 } }).direction).toBe('NONE');
  });
  it('préparation MSV selon la couverture initiale', () => {
    expect(groundPrep('RONCES_FOUGERE').map((s) => s.title).join(' ')).toMatch(/épuiser/);
    expect(groundPrep('PRAIRIE')[1].detail).toMatch(/carton/);
  });
  it('paillage selon la strate', () => {
    expect(mulchFor(P('pommier')).material).toMatch(/BRF/);
    expect(mulchFor(P('myrtillier-geant')).material).toMatch(/pin/);
    expect(mulchFor(P('tomate')).material).toMatch(/Foin/);
  });
  it('calendrier : racines nues, gelées tardives en altitude', () => {
    expect(plantingWindow(P('pommier'), { usdaZone: 8, altitude: 200 }).months).toContain(12);
    expect(plantingWindow(P('pommier'), { usdaZone: 6, altitude: 800 }).months).not.toContain(1);
    expect(lastFrostMonth({ altitude: 600 })).toBe(5);
    expect(plantingWindow(P('tomate'), { altitude: 600 }).months).toEqual([5, 6]);
    expect(howToPlant(P('pommier'))[0].title).toMatch(/Trou/);
  });
  it('plan d’action sur 3 ans', () => {
    const plan = actionPlan({ plants: [P('pommier'), P('consoude'), P('cassissier'), P('tomate')], site: { altitude: 600 } });
    expect(plan.some((t) => t.year === 1 && /ligneux/.test(t.title))).toBe(true);
    expect(plan.some((t) => /Chop and drop/.test(t.title))).toBe(true);
    expect(plan.some((t) => t.year === 3 && /récoltes/.test(t.title))).toBe(true);
    expect(plan[0].month).toBe(9);
  });
});
