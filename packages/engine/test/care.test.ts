import { describe, expect, it } from 'vitest';
import { careScore, careSystems, optimizeGuild, RelationIndex, type CareData, type Plant } from '../src';

const C = (extra: Partial<CareData>): CareData => ({ plantId: 'x', uses: [], evidence: 'E1', risk: 'R0', riskReasons: [], sources: [], ...extra });

describe('pharmacopées', () => {
  const melisse = C({ uses: [{ tradition: 'EUROPE', systems: ['NERVEUX', 'DIGESTIF'], properties: ['sédative'] }, { tradition: 'MOYEN_ORIENT', systems: ['NERVEUX'], properties: [] }], ema: true });
  const plantain = C({ uses: [{ tradition: 'EUROPE', systems: ['CUTANE', 'RESPIRATOIRE'], properties: ['cicatrisante'] }] });
  it('compte les traditions concordantes par système', () => {
    expect(careSystems(melisse).get('NERVEUX')).toBe(2);
  });
  it('une plante qui répond au besoin passe devant ; deux traditions renforcent', () => {
    expect(careScore(melisse, ['NERVEUX'])).toBeGreaterThan(careScore(plantain, ['NERVEUX']));
    expect(careScore(plantain, ['NERVEUX'])).toBe(0);
  });
  it('risque élevé : fortement pénalisé', () => {
    expect(careScore({ ...melisse, risk: 'R3' }, ['NERVEUX'])).toBeLessThan(0);
  });
});



describe('profil Jardin de soins', () => {
  const base: Omit<Plant, 'id' | 'latin' | 'common'> = {
    family: 'Lamiaceae', strata: ['HERBACEOUS'], categories: [], functions: [], lifecycle: 'PERENNIAL', phMin: 5.5, phMax: 7.5, water: 3, usdaMin: 5,
    light: ['SUN', 'PART'], height: 0.6, width: 0.5, growth: 'MEDIUM', yearsToMaturity: 2, hydromorphyTolerance: 0, source: 'test',
  };
  const P = (id: string, extra: Partial<Plant> = {}): Plant => ({ ...base, id, latin: `G${id} sp`, common: id, ...extra });
  const plants = [
    P('pommier', { strata: ['SUBCANOPY'], width: 4, height: 5, categories: ['FRUITIER'] }),
    P('melisse'), P('plantain'), P('digitale'), P('fraisier', { strata: ['GROUNDCOVER'] }),
  ];
  const care = new Map<string, CareData>([
    ['melisse', C({ plantId: 'melisse', uses: [{ tradition: 'EUROPE', systems: ['NERVEUX'], properties: [] }] })],
    ['plantain', C({ plantId: 'plantain', uses: [{ tradition: 'EUROPE', systems: ['CUTANE'], properties: [] }] })],
    ['digitale', C({ plantId: 'digitale', uses: [{ tradition: 'EUROPE', systems: ['NERVEUX', 'CARDIO'], properties: [] }], risk: 'R3' })],
  ]);
  const req = { plants, index: new RelationIndex(plants, [], []), pivotId: 'pommier', maxPlants: 3, areaM2: 30, care, careNeeds: ['NERVEUX' as const] };
  it('retient la plante qui répond au besoin, écarte la plante à risque élevé', () => {
    const ids = optimizeGuild(req, 'SOIN').members.map((m) => m.plant.id);
    expect(ids).toContain('melisse');
    expect(ids).not.toContain('digitale');
  });
});
