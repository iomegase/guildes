import type { Plant, Stratum } from '@guildes/engine';

/** Silhouette dessinée pour une strate. */
export type Shape = 'tree' | 'shrub' | 'herb' | 'ground' | 'climber' | 'root';

export interface Body3D {
  id: string;
  name: string;
  stratum: Stratum;
  shape: Shape;
  /** Mètres vers l'est (x du plan). */
  x: number;
  /** Mètres vers le sud : le nord du plan (y > 0) part au fond de la scène (z < 0). */
  z: number;
  /** Hauteur adulte en mètres ; négative pour les racines (profondeur sous le sol). */
  height: number;
  /** Demi-largeur adulte en mètres. */
  radius: number;
  /** Hauteur du bas de la couronne (arbres) ; 0 pour les autres formes. */
  crownBase: number;
}

const SHAPE: Record<Stratum, Shape> = {
  CANOPY: 'tree',
  SUBCANOPY: 'tree',
  SHRUB: 'shrub',
  CLIMBER: 'climber',
  HERBACEOUS: 'herb',
  GROUNDCOVER: 'ground',
  RHIZOSPHERE: 'root',
};

/** Tailles minimales : une fiche sans dimension reste visible. */
const MIN_H = 0.15;
const MIN_R = 0.1;

export function guildBodies(members: { plantId: string; x: number; y: number }[], plantOf: (id: string) => Plant | undefined): Body3D[] {
  const out: Body3D[] = [];
  for (const m of members) {
    const p = plantOf(m.plantId);
    if (!p) continue;
    const stratum = p.strata[0];
    const shape = SHAPE[stratum];
    const h = Math.max(MIN_H, p.height || 0);
    out.push({
      id: p.id,
      name: p.common,
      stratum,
      shape,
      x: m.x,
      z: -m.y,
      height: shape === 'root' ? -h : h,
      radius: Math.max(MIN_R, (p.width || 0) / 2),
      // Couronne d'arbre : le tiers inférieur reste en tronc nu.
      crownBase: shape === 'tree' ? h * 0.35 : 0,
    });
  }
  return out;
}

/** Rayon au sol et hauteur maximale de la scène, pour cadrer la caméra et l'échelle. */
export function sceneExtent(bodies: Body3D[]): { radius: number; top: number } {
  let radius = 3;
  let top = 2;
  for (const b of bodies) {
    radius = Math.max(radius, Math.hypot(b.x, b.z) + b.radius);
    top = Math.max(top, b.height);
  }
  return { radius, top };
}
