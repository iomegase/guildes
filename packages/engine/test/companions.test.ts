import { describe, expect, it } from 'vitest';
import { rankCompanions, RelationIndex, type Plant } from '../src';

const base: Omit<Plant, 'id' | 'latin' | 'common'> = {
  family: 'Rosaceae',
  strata: ['SUBCANOPY'],
  categories: [],
  functions: [],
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

describe('classement des associations', () => {
  const pommier = P('pommier', { categories: ['FRUITIER'] });
  const fixers = {
    // Même strate que le pommier, fiche importée avec pH estimé : en bas du groupe.
    importe: P('importe', { functions: ['NITROGEN_FIXER'], estimated: ['phMin', 'phMax'] }),
    // Autre strate, fiche vérifiée, indigène : en tête.
    trefle: P('trefle', { strata: ['GROUNDCOVER'], functions: ['NITROGEN_FIXER'], traits: { native: 'FR' } }),
    // Bonne fiche mais exclue sur ce terrain.
    exclu: P('exclu', { strata: ['GROUNDCOVER'], functions: ['NITROGEN_FIXER'] }),
  };
  const consoude = P('consoude', { strata: ['HERBACEOUS'], functions: ['GROUNDCOVER'] });
  const noyer = P('noyer', { latin: 'Juglans regia', strata: ['CANOPY'] });
  const plants = [pommier, ...Object.values(fixers), consoude, noyer];
  const idx = new RelationIndex(
    plants,
    [{ a: 'consoude', b: 'pommier', type: 'COMPANION', strength: 3, mechanism: 'accumulateur', confidence: 'OBSERVED' }],
    [
      { from: { fn: 'NITROGEN_FIXER' }, to: { category: 'FRUITIER' }, type: 'COMPANION', strength: 2, confidence: 'OBSERVED', mechanism: 'fixation d’azote' },
      { from: { fn: 'GROUNDCOVER' }, to: { category: 'FRUITIER' }, type: 'COMPANION', strength: 1, confidence: 'OBSERVED', mechanism: 'couvre-sol' },
      { from: { genus: 'Juglans' }, to: { category: 'FRUITIER' }, type: 'ANTAGONIST', strength: 2, confidence: 'SCIENTIFIC', mechanism: 'juglone' },
    ],
  );
  const r = rankCompanions(pommier, new Map(plants.map((p) => [p.id, p])), idx, (p) => (p.id === 'exclu' ? 0 : 90));

  it('associations documentées à part, avant les associations par fonction', () => {
    expect(r.known.map((e) => e.plant.id)).toEqual(['consoude']); // la paire l'emporte sur la règle couvre-sol
  });

  it('regroupées par rôle, chaque groupe trié par pertinence', () => {
    expect(r.groups.map((g) => g.mechanism)).toEqual(['fixation d’azote']);
    // Exclue sur ce terrain : dernière, même avec une meilleure fiche.
    expect(r.groups[0].entries.map((e) => e.plant.id)).toEqual(['trefle', 'importe', 'exclu']);
  });

  it('antagonismes séparés', () => {
    expect(r.antagonists.map((e) => e.plant.id)).toEqual(['noyer']);
  });
});
