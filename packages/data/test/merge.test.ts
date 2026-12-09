import { describe, expect, it } from 'vitest';
import type { Plant } from '@guildes/engine';
import { isPlantOverlay, mergePlants, type PlantOverlay } from '../src/merge';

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
  source: 'curation-v0.1',
};
const P = (id: string, latin: string, extra: Partial<Plant> = {}): Plant => ({ ...base, id, latin, common: id, ...extra });
const ov = (source: string, records: PlantOverlay['records']): PlantOverlay => ({ source, licence: 'test', importedAt: '2026-12-09', records });

describe('fusion des imports plantes', () => {
  it('ne perd aucune variété partageant un nom latin, et les enrichit toutes', () => {
    const curated = [P('chou', 'Brassica oleracea'), P('brocoli', 'Brassica oleracea var. italica'), P('kale', 'Brassica oleracea var. sabellica')];
    const { plants } = mergePlants(curated, [ov('usda-plants', [{ latin: 'Brassica oleracea L.', altMax: 1200 }])]);
    expect(plants.map((p) => p.id)).toEqual(['chou', 'brocoli', 'kale']);
    expect(plants.every((p) => p.altMax === 1200)).toBe(true);
  });

  it('la curation reste prioritaire, sauf source préférée', () => {
    const curated = [P('pommier', 'Malus domestica', { phMin: 6, phMax: 7 })];
    const o = ov('baseflor', [{ latin: 'Malus domestica', phMin: 5.5, phMax: 7.5, altMax: 1500 }]);
    const kept = mergePlants(curated, [o]).plants[0];
    expect([kept.phMin, kept.phMax, kept.altMax]).toEqual([6, 7, 1500]);
    const preferred = mergePlants(curated, [o], { prefer: 'baseflor' }).plants[0];
    expect([preferred.phMin, preferred.phMax]).toEqual([5.5, 7.5]);
  });

  it('ne modifie pas les plantes passées en entrée', () => {
    const curated = [P('pommier', 'Malus domestica')];
    mergePlants(curated, [ov('usda-plants', [{ latin: 'Malus domestica', altMax: 900 }])]);
    expect(curated[0].altMax).toBeUndefined();
  });

  it('traits fusionnés champ par champ', () => {
    const curated = [P('pommier', 'Malus domestica', { traits: { pollination: 'CROSS' } })];
    const { plants } = mergePlants(curated, [ov('pfaf', [{ latin: 'Malus domestica', traits: { pollination: 'SELF', rootDepth: 'MEDIUM' } }])]);
    expect(plants[0].traits).toEqual({ pollination: 'CROSS', rootDepth: 'MEDIUM' });
  });

  it('provenance par champ', () => {
    const curated = [P('pommier', 'Malus domestica')];
    const { provenance } = mergePlants(curated, [ov('usda-plants', [{ latin: 'Malus domestica', altMax: 900, traits: { native: 'EUROPE' } }])]);
    expect(provenance.pommier).toEqual({ '*': 'curation-v0.1', altMax: 'usda-plants', 'traits.native': 'usda-plants' });
  });

  it('valeurs aberrantes rejetées (et signalées), le reste de la fiche est gardé', () => {
    const curated = [P('pommier', 'Malus domestica')];
    const { plants, report } = mergePlants(curated, [
      ov('pfaf', [{ latin: 'Malus domestica', altMax: -50, water: 0 as never, light: ['SUN', 'NIGHT' as never], traits: { droughtTolerance: 2 } }]),
    ]);
    expect(plants[0].altMax).toBeUndefined();
    expect(plants[0].water).toBe(3);
    expect(plants[0].traits?.droughtTolerance).toBe(2);
    expect(report.rejected.map((r) => r.field).sort()).toEqual(['altMax', 'light', 'water']);
  });

  it('plante inconnue ajoutée si complète et valide, avec un id unique', () => {
    const curated = [P('aulne-glutineux', 'Alnus glutinosa')];
    const { plants, report } = mergePlants(curated, [
      ov('baseflor', [
        { latin: 'Alnus incana', common: 'Aulne blanc', strata: ['CANOPY'], phMin: 5, phMax: 7.5, height: 15 },
        { latin: 'Alnus viridis', strata: ['SHRUB'], phMin: 5 },
        { latin: 'Alnus cordata', strata: ['CANOPY'], phMin: 8, phMax: 6, height: 20 },
      ]),
    ]);
    const added = plants.find((p) => p.latin === 'Alnus incana')!;
    expect(added).toMatchObject({ id: 'alnus-incana', common: 'Aulne blanc', strata: ['CANOPY'], source: 'baseflor', water: 3, light: ['SUN'] });
    expect(plants).toHaveLength(2);
    expect(report.added).toEqual(['alnus-incana']);
    expect(report.rejected.map((r) => r.latin).sort()).toEqual(['Alnus cordata', 'Alnus viridis']);
  });

  it('une même plante inconnue dans deux sources est ajoutée une seule fois puis enrichie', () => {
    const { plants } = mergePlants(
      [],
      [
        ov('baseflor', [{ latin: 'Alnus incana', strata: ['CANOPY'], phMin: 5, phMax: 7.5, height: 15 }]),
        ov('usda-plants', [{ latin: 'Alnus incana L.', usdaMin: 2 }]),
      ],
    );
    expect(plants).toHaveLength(1);
    expect(plants[0].usdaMin).toBe(2);
  });
});

describe('reconnaissance des fichiers d’import', () => {
  it('seuls les fichiers de plantes (source + records) sont des overlays', () => {
    expect(isPlantOverlay(ov('usda-plants', []))).toBe(true);
    expect(isPlantOverlay({ importedAt: 'x', items: {} })).toBe(false); // photos.json, ciqual-food.json
    expect(isPlantOverlay([{ id: 'x' }])).toBe(false); // plants.merged.json
    expect(isPlantOverlay(null)).toBe(false);
  });
});

describe('valeurs par défaut des plantes ajoutées', () => {
  it('plante sans pH : plage de jardin standard 5,5-7,5, marquée « défaut » ; pH à moitié renseigné : rejet', () => {
    const { plants, provenance, report } = mergePlants(
      [],
      [ov('permapeople', [{ latin: 'Mentha spicata', strata: ['HERBACEOUS'], height: 0.6 }, { latin: 'Mentha aquatica', strata: ['HERBACEOUS'], height: 0.6, phMin: 5 }])],
    );
    expect(plants.map((p) => [p.latin, p.phMin, p.phMax])).toEqual([['Mentha spicata', 5.5, 7.5]]);
    expect(provenance['mentha-spicata']).toMatchObject({ phMin: 'défaut', phMax: 'défaut' });
    expect(report.rejected.map((r) => r.latin)).toEqual(['Mentha aquatica']);
  });

  it('sont marquées « défaut » dans la provenance', () => {
    const { provenance } = mergePlants([], [ov('baseflor', [{ latin: 'Alnus incana', strata: ['CANOPY'], phMin: 5, phMax: 7.5, height: 15, water: 4 }])]);
    expect(provenance['alnus-incana']).toMatchObject({ '*': 'baseflor', usdaMin: 'défaut', light: 'défaut' });
    expect(provenance['alnus-incana'].water).toBeUndefined();
  });
});
