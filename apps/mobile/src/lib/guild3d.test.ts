import { describe, expect, it } from 'vitest';
import type { Plant } from '@guildes/engine';
import { guildBodies, sceneExtent } from './guild3d';

const mk = (id: string, strata: Plant['strata'], height: number, width: number) => ({ id, common: id, latin: id, strata, height, width }) as unknown as Plant;
const plants = new Map([
  ['pommier', mk('pommier', ['SUBCANOPY'], 5, 4)],
  ['noyer', mk('noyer', ['CANOPY'], 20, 15)],
  ['cassis', mk('cassis', ['SHRUB'], 1.5, 1.2)],
  ['fraisier', mk('fraisier', ['GROUNDCOVER'], 0.2, 0.4)],
  ['consoude', mk('consoude', ['HERBACEOUS'], 1, 0.6)],
  ['vigne', mk('vigne', ['CLIMBER'], 8, 2)],
  ['ail', mk('ail', ['RHIZOSPHERE'], 0.5, 0.2)],
]);
const of = (id: string) => plants.get(id);

describe('guildBodies : volumes 3D d’une guilde', () => {
  it('place chaque plante au point du plan (y du plan → z de la scène) avec sa taille adulte', () => {
    const [b] = guildBodies([{ plantId: 'pommier', x: 2, y: 3 }], of);
    expect(b).toMatchObject({ id: 'pommier', stratum: 'SUBCANOPY', shape: 'tree', x: 2, z: -3, height: 5, radius: 2 });
    expect(b.crownBase).toBeGreaterThan(0);
    expect(b.crownBase).toBeLessThan(b.height);
  });

  it('une forme par strate', () => {
    const shapes = guildBodies([...plants.keys()].map((plantId) => ({ plantId, x: 0, y: 0 })), of).map((b) => [b.id, b.shape]);
    expect(Object.fromEntries(shapes)).toEqual({
      pommier: 'tree', noyer: 'tree', cassis: 'shrub', fraisier: 'ground', consoude: 'herb', vigne: 'climber', ail: 'root',
    });
  });

  it('ignore les plantes inconnues et borne les tailles nulles', () => {
    const bodies = guildBodies([{ plantId: 'inconnue', x: 0, y: 0 }, { plantId: 'zero', x: 0, y: 0 }], (id) => (id === 'zero' ? mk('zero', ['SHRUB'], 0, 0) : undefined));
    expect(bodies).toHaveLength(1);
    expect(bodies[0].height).toBeGreaterThan(0);
    expect(bodies[0].radius).toBeGreaterThan(0);
  });

  it('les racines sont sous le sol', () => {
    const [b] = guildBodies([{ plantId: 'ail', x: 0, y: 0 }], of);
    expect(b.height).toBeLessThan(0);
  });
});

describe('sceneExtent', () => {
  it('englobe l’emprise au sol et la plante la plus haute', () => {
    const bodies = guildBodies([{ plantId: 'noyer', x: 0, y: 0 }, { plantId: 'cassis', x: 6, y: 0 }], of);
    expect(sceneExtent(bodies)).toEqual({ radius: 7.5, top: 20 });
  });
  it('scène vide : taille par défaut', () => {
    expect(sceneExtent([])).toEqual({ radius: 3, top: 2 });
  });
});
