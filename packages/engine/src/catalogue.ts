// Catalogue : recherche et filtres combinables sur toute la base plantes, indépendamment du terrain.
// OU à l'intérieur d'un groupe (Fruitiers ou Légumes), ET entre groupes (Fruitiers et Arbustes).
import type { Category, Light, Plant, PlantFunction, Stratum } from './types';

export interface CatalogueCriteria {
  query?: string;
  categories?: Category[];
  /** Toutes les strates de la plante comptent, pas seulement la principale. */
  strata?: Stratum[];
  functions?: PlantFunction[];
  /** La plante tolère au moins une des lumières choisies. */
  light?: Light[];
  waterMin?: 1 | 2 | 3 | 4 | 5;
  waterMax?: 1 | 2 | 3 | 4 | 5;
  /** Supporte au moins cette zone USDA : usdaMin <= zone (les annuelles, usdaMin 1, passent toujours). */
  hardyToZone?: number;
  /** Indigène en France (traits.native === 'FR') ; les fiches sans l'information sont exclues. */
  nativeFR?: boolean;
  /** Aucune toxicité connue (traits.toxicity absent). */
  nonToxic?: boolean;
}

/** Minuscules, sans accents, espaces réduits. */
export function normalizeText(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

const anyOf = <T>(wanted: T[] | undefined, has: readonly T[]) => !wanted?.length || wanted.some((w) => has.includes(w));

export function filterCatalogue(plants: Plant[], c: CatalogueCriteria): Plant[] {
  const q = normalizeText(c.query ?? '');
  return plants
    .filter(
      (p) =>
        (!q || normalizeText(p.common).includes(q) || normalizeText(p.latin).includes(q)) &&
        anyOf(c.categories, p.categories) &&
        anyOf(c.strata, p.strata) &&
        anyOf(c.functions, p.functions) &&
        anyOf(c.light, p.light) &&
        (c.waterMin == null || p.water >= c.waterMin) &&
        (c.waterMax == null || p.water <= c.waterMax) &&
        (c.hardyToZone == null || p.usdaMin <= c.hardyToZone) &&
        (!c.nativeFR || p.traits?.native === 'FR') &&
        (!c.nonToxic || !p.traits?.toxicity),
    )
    .sort((a, b) => a.common.localeCompare(b.common, 'fr'));
}

/** Nombre de groupes de critères actifs (la recherche par nom n'est pas comptée). */
export function countActiveCriteria(c: CatalogueCriteria): number {
  return [
    !!c.categories?.length,
    !!c.strata?.length,
    !!c.functions?.length,
    !!c.light?.length,
    c.waterMin != null || c.waterMax != null,
    c.hardyToZone != null,
    !!c.nativeFR,
    !!c.nonToxic,
  ].filter(Boolean).length;
}
