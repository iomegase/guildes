import type { Plant } from './types';

/** Champs indispensables au filtrage et à l'optimisation. */
const CRITICAL: ((p: Plant) => boolean)[] = [
  (p) => p.strata.length > 0,
  (p) => Number.isFinite(p.phMin) && Number.isFinite(p.phMax) && p.phMin < p.phMax,
  (p) => p.usdaMin >= 1,
  (p) => p.water >= 1 && p.water <= 5,
  (p) => p.light.length > 0,
  (p) => p.height > 0 && p.width > 0,
];

/** Champs complémentaires (traits). */
const OPTIONAL: ((p: Plant) => boolean)[] = [
  (p) => p.functions.length > 0,
  (p) => p.traits?.rootSystem != null && p.traits?.rootDepth != null,
  (p) => p.traits?.floweringMonths != null,
  (p) => p.traits?.succession != null,
  (p) => p.traits?.native != null,
  (p) => p.traits?.droughtTolerance != null,
  (p) => p.traits?.propagation != null,
  (p) => !(p.strata.some((s) => s === 'CANOPY' || s === 'SUBCANOPY' || s === 'SHRUB') && p.categories.includes('FRUITIER')) || p.traits?.pollination != null,
];

export interface Completeness {
  /** 0-1 : champs critiques présents. */
  critical: number;
  /** 0-1 : score global (critiques 70 %, complémentaires 30 %). */
  score: number;
  /** Utilisable par l'optimiseur de guildes. */
  usable: boolean;
}

export function completeness(p: Plant): Completeness {
  const c = CRITICAL.filter((f) => f(p)).length / CRITICAL.length;
  const o = OPTIONAL.filter((f) => f(p)).length / OPTIONAL.length;
  return { critical: c, score: Math.round((0.7 * c + 0.3 * o) * 100) / 100, usable: c === 1 };
}
