import { describe, expect, it } from 'vitest';
import { climateFromStations, daysBelow, estimateExtremeMin, coldTail, type ClimateStation } from '../src';

// Valeurs réelles Météo-France 1991-2020 (moyenne des minimales absolues annuelles, mesurée sur les données mensuelles),
// utilisées pour calibrer le modèle : jours avec Tn ≤ 0, ≤ −5, ≤ −10 °C → minimale extrême moyenne.
describe('climat : minimale extrême estimée à partir des jours froids', () => {
  it('Aurillac (632 m) : réel −11,7 °C', () => {
    expect(estimateExtremeMin(70.6, 17.2, 2.9)!).toBeCloseTo(-11.7, 0);
  });
  it('Lanvéoc, côte bretonne : réel −2,9 °C', () => {
    expect(Math.abs(estimateExtremeMin(8.5, 0.2, 0)! - -2.9)).toBeLessThan(1);
  });
  it('Le Monêtier-les-Bains (1459 m), haute montagne : réel −18,7 °C, à moins de 3 °C', () => {
    expect(Math.abs(estimateExtremeMin(180.3, 94.5, 39.7)! - -18.7)).toBeLessThan(3);
  });
  it('climat doux : seul le gel est connu → pente type', () => {
    const t = estimateExtremeMin(3, 0, 0)!;
    expect(t).toBeLessThan(-1);
    expect(t).toBeGreaterThan(-5);
  });
  it('aucun jour de gel : pas d’estimation (outre-mer)', () => {
    expect(estimateExtremeMin(0, 0, 0)).toBeUndefined();
  });
  it('le modèle retrouve les comptages', () => {
    const tail = coldTail(70.6, 17.2, 2.9)!;
    expect(daysBelow(tail, 0)).toBeGreaterThan(55);
    expect(daysBelow(tail, 0)).toBeLessThan(85);
    expect(daysBelow(tail, -10)).toBeLessThan(daysBelow(tail, -5));
  });
});

const station = (id: string, lat: number, lon: number, alt: number, extra: Partial<ClimateStation> = {}): ClimateStation => ({
  id,
  name: id,
  lat,
  lon,
  alt,
  rain: [90, 76, 79, 108, 107, 82, 71, 88, 107, 100, 118, 106],
  tmin: [-0.5, -0.8, 1.7, 4, 7.6, 10.7, 12.5, 12.4, 9.1, 6.9, 2.8, 0.3],
  tmax: [6.9, 8.1, 11.9, 14.5, 18.4, 22.2, 24.6, 24.6, 20.5, 16.2, 10.7, 7.7],
  frost: 70.6,
  below5: 17.2,
  below10: 2.9,
  ...extra,
});

describe('climat : normales de la station la plus proche', () => {
  const aurillac = station('AURILLAC', 44.891, 2.419, 632);
  const lointaine = station('LOIN', 48.8, 2.3, 50);

  it('terrain à la même altitude que la station : mêmes valeurs', () => {
    const r = climateFromStations([aurillac, lointaine], 2.43, 44.9, 632)!;
    expect(r.summary.annualRain).toBe(1132);
    expect(r.summary.summerRain).toBe(241);
    expect(r.summary.monthlyTmin[0]).toBe(-0.5);
    expect(r.summary.frostDaysPerYear).toBeGreaterThan(60);
    expect(r.summary.usdaZone).toBe(8); // −11,7 °C → 8a
    expect(r.summary.source).toBe('meteo-france');
    expect(r.stations.map((s) => s.name)).toEqual(['AURILLAC']);
    expect(r.stations[0].distanceKm).toBeLessThan(2);
  });

  it('terrain 500 m plus haut : plus froid, plus de gel, zone plus basse', () => {
    const bas = climateFromStations([aurillac], 2.43, 44.9, 632)!;
    const haut = climateFromStations([aurillac], 2.43, 44.9, 1132)!;
    expect(haut.summary.monthlyTmin[0]).toBeCloseTo(-0.5 - 500 * 0.0065, 1);
    expect(haut.summary.frostDaysPerYear).toBeGreaterThan(bas.summary.frostDaysPerYear);
    expect(haut.summary.meanAnnualExtremeMin).toBeLessThan(bas.summary.meanAnnualExtremeMin - 2.5);
    expect(haut.summary.usdaZone).toBeLessThan(bas.summary.usdaZone);
  });

  it('préfère une station proche en altitude à une station un peu plus proche mais en vallée', () => {
    const vallee = station('VALLEE', 44.905, 2.43, 300);
    const plateau = station('PLATEAU', 44.95, 2.43, 900);
    const r = climateFromStations([vallee, plateau], 2.43, 44.9, 950, { k: 1 })!;
    expect(r.stations[0].name).toBe('PLATEAU');
  });

  it('aucune station à moins de 50 km : rien (repli sur un autre service)', () => {
    expect(climateFromStations([lointaine], 2.43, 44.9, 632)).toBeUndefined();
  });
});
