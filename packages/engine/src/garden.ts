import { isPresentableFood, type FoodData } from './autonomy';
import type { RelationIndex } from './relations';
import type { Plant } from './types';

/** Lien entre une culture du potager et une plante de la guilde. */
export interface CropPartner {
  id: string;
  mechanism: string;
  positive: boolean;
  strength: number;
}

/**
 * Affinité d'une culture avec les plantes d'une guilde : somme des associations positives,
 * moins les incompatibilités (comptées 1,5 fois : une culture doit d'abord ne pas nuire).
 */
export function cropAffinity(idx: RelationIndex, cropId: string, memberIds: string[]): { score: number; partners: CropPartner[] } {
  const partners: CropPartner[] = [];
  let score = 0;
  for (const id of memberIds) {
    if (id === cropId) continue;
    const e = idx.get(cropId, id);
    if (!e) continue;
    const positive = e.type === 'COMPANION';
    score += positive ? e.strength : -1.5 * Math.abs(e.strength);
    partners.push({ id, mechanism: e.mechanism, positive, strength: e.strength });
  }
  partners.sort((a, b) => Number(b.positive) - Number(a.positive) || b.strength - a.strength);
  return { score, partners };
}

/** La guilde où une culture a la meilleure affinité (à égalité : la première de la liste, la plus récente). */
export function bestGuildFor(idx: RelationIndex, cropId: string, guilds: { id: string; memberIds: string[] }[]): string | undefined {
  let best: { id: string; score: number } | undefined;
  for (const g of guilds) {
    const { score } = cropAffinity(idx, cropId, g.memberIds);
    if (!best || score > best.score) best = { id: g.id, score };
  }
  return best?.id;
}

/** Une plante est-elle une culture de potager (au m², ou annuelle / bisannuelle basse) ? */
export function isBedCrop(p: Plant, f: FoodData | undefined): boolean {
  if (!f) return false;
  if (f.unit === 'M2') return true;
  return p.lifecycle !== 'PERENNIAL' && ['HERBACEOUS', 'GROUNDCOVER', 'RHIZOSPHERE'].includes(p.strata[0]);
}

export interface CropSuggestion {
  plant: Plant;
  food: FoodData;
  score: number;
  partners: CropPartner[];
}

/**
 * Cultures qui profitent le plus d'une guilde : associations positives avec ses plantes, aucune incompatibilité,
 * fiches vérifiées d'abord à affinité égale.
 */
export function suggestCrops(
  idx: RelationIndex,
  plants: Plant[],
  food: Map<string, FoodData>,
  memberIds: string[],
  opts: { exclude?: Set<string>; allowed?: (p: Plant) => boolean; limit?: number } = {},
): CropSuggestion[] {
  const out: CropSuggestion[] = [];
  for (const p of plants) {
    const f = food.get(p.id);
    if (!f || !isBedCrop(p, f) || !isPresentableFood(p, f) || opts.exclude?.has(p.id) || memberIds.includes(p.id)) continue;
    if (opts.allowed && !opts.allowed(p)) continue;
    const a = cropAffinity(idx, p.id, memberIds);
    if (a.score <= 0 || a.partners.some((x) => !x.positive)) continue;
    out.push({ plant: p, food: f, ...a });
  }
  // Classement : variété des bénéfices (chaque mécanisme compte une fois, sinon « fixation d'azote » avec chaque arbre
  // écrase tout), puis l'affinité ; les cultures au rendement vérifié d'abord, les estimées pour compléter.
  const rank = (c: CropSuggestion) => 3 * new Set(c.partners.filter((x) => x.positive).map((x) => x.mechanism)).size + Math.min(c.score, 6);
  const sorted = out.sort((a, b) => rank(b) - rank(a) || b.score - a.score);
  return [...sorted.filter((c) => !c.food.estimated), ...sorted.filter((c) => c.food.estimated)].slice(0, opts.limit ?? 6);
}
