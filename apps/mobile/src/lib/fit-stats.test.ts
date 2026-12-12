import { describe, expect, it } from 'vitest';
import type { MatchResult, Plant, SiteConditions } from '@guildes/engine';
import { DEFAULT_FILTERS } from '@guildes/engine';
import { fitStats, fitVerdict } from './fit-stats';

const res = (score: number, codes: [string, 'exclude' | 'warn' | 'info'][]): MatchResult =>
  ({ score, status: codes.some(([, s]) => s === 'exclude') ? 'excluded' : score < 60 ? 'warning' : 'ok', reasons: codes.map(([code, severity]) => ({ code, severity, message: code })) }) as unknown as MatchResult;
const site: SiteConditions = { ph: 6.2, usdaZone: 6.5, altitude: 720, annualRain: 1100, aspectDeg: 0, slopeDeg: 12 } as SiteConditions;
const plant = { phMin: 6.5, phMax: 8, usdaMin: 5, lifecycle: 'PERENNIAL', altMax: 1200, water: 2, light: ['SUN'] } as unknown as Plant;

describe('fitVerdict', () => {
  it('libellé sobre selon le statut', () => {
    expect(fitVerdict(res(90, []))).toBe('Adaptée');
    expect(fitVerdict(res(50, []))).toBe('Adaptée sous conditions');
    expect(fitVerdict(res(0, [['TOO_COLD', 'exclude']]))).toBe('Non adaptée');
  });
});

describe('fitStats : besoin de la plante face au terrain, critère par critère', () => {
  it('valeurs comparées et état « conforme »', () => {
    const s = fitStats(res(100, []), plant, site, DEFAULT_FILTERS);
    expect(s.map((x) => [x.key, x.need, x.site, x.state])).toEqual([
      ['soil', '6,5 – 8', '6,2', 'ok'],
      ['climate', 'zone 5 min.', 'zone 6,5', 'ok'],
      ['altitude', `≤ ${(1200).toLocaleString('fr-FR')} m`, '720 m', 'ok'],
      ['water', '2 / 5', '4 / 5', 'ok'],
      ['light', 'soleil', 'versant nord, 12°', 'ok'],
    ]);
  });

  it('pénalités et exclusions sur le bon critère', () => {
    const by = Object.fromEntries(
      fitStats(res(0, [['PH_EDGE', 'warn'], ['TOO_HIGH', 'exclude'], ['TOO_DRY', 'warn'], ['TOXIC', 'info']]), plant, site, DEFAULT_FILTERS).map((x) => [x.key, x]),
    );
    expect([by.soil.state, by.altitude.state, by.water.state, by.climate.state]).toEqual(['edge', 'out', 'edge', 'ok']);
    expect(by.altitude.message).toBe('TOO_HIGH');
  });

  it('donnée absente ou filtre coupé : non évalué, sans valeur de terrain', () => {
    const s = fitStats(res(100, []), { ...plant, altMax: undefined }, { usdaZone: 7 } as SiteConditions, { ...DEFAULT_FILTERS, useClimate: false });
    expect(s.map((x) => x.state)).toEqual(['na', 'na', 'na', 'na', 'na']);
    expect(s.find((x) => x.key === 'altitude')!.need).toBe('–');
  });
});
