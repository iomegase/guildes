import { CONFIDENCE_WEIGHT, type Edge, type RelationIndex } from './relations';
import type { Plant } from './types';

export interface CompanionEntry {
  plant: Plant;
  edge: Edge;
  /** Pertinence pour l'utilisateur (plus haut = mieux) : sert à l'ordre d'affichage. */
  relevance: number;
}

export interface CompanionGroup {
  /** Rôle commun aux plantes du groupe (mécanisme de la règle : « fixation d’azote »…). */
  mechanism: string;
  entries: CompanionEntry[];
}

export interface RankedCompanions {
  /** Associations documentées pour cette plante précise (paires), les plus fortes d'abord. */
  known: CompanionEntry[];
  /** Associations déduites d'une fonction (règles), regroupées par rôle ; chaque groupe trié par pertinence. */
  groups: CompanionGroup[];
  antagonists: CompanionEntry[];
}

/**
 * Pertinence d'une plante associée, pour un utilisateur donné :
 * adaptée à son terrain, d'une autre strate (pas de concurrence pour la lumière), fiche vérifiée,
 * indigène ou européenne, avec photo et nom français, et association forte et bien établie.
 * `siteScore` : 0-100 (0 = exclue sur ce terrain) ; absent = pas de terrain renseigné.
 */
export function companionRelevance(plant: Plant, other: Plant, edge: Edge, siteScore?: number): number {
  // Exclue sur ce terrain : toujours en fin de liste.
  if (siteScore === 0) return -100 + edge.strength;
  let r = ((siteScore ?? 70) / 100) * 4;
  if (other.strata[0] !== plant.strata[0]) r += 2;
  if (!other.estimated?.length) r += 1.5;
  if (other.traits?.native === 'FR') r += 1;
  else if (other.traits?.native === 'EUROPE') r += 0.5;
  if (other.photo) r += 0.5;
  if (other.common !== other.latin) r += 0.5;
  r += edge.strength * CONFIDENCE_WEIGHT[edge.confidence];
  return r;
}

/** Classe les associations d'une plante : connues d'abord, puis groupes par rôle, chacun du plus au moins pertinent. */
export function rankCompanions(plant: Plant, byId: Map<string, Plant>, idx: RelationIndex, siteScore?: (p: Plant) => number | undefined): RankedCompanions {
  const known: CompanionEntry[] = [];
  const antagonists: CompanionEntry[] = [];
  const groups = new Map<string, CompanionEntry[]>();
  for (const [id, edge] of idx.neighbors(plant.id)) {
    const other = byId.get(id);
    if (!other) continue;
    const entry = { plant: other, edge, relevance: companionRelevance(plant, other, edge, siteScore?.(other)) };
    if (edge.type === 'ANTAGONIST') antagonists.push(entry);
    else if (edge.origin === 'pair') known.push(entry);
    else groups.set(edge.mechanism, [...(groups.get(edge.mechanism) ?? []), entry]);
  }
  const byRelevance = (a: CompanionEntry, b: CompanionEntry) => b.relevance - a.relevance || a.plant.common.localeCompare(b.plant.common, 'fr');
  const strength = (e: CompanionEntry) => e.edge.strength * CONFIDENCE_WEIGHT[e.edge.confidence];
  known.sort((a, b) => strength(b) - strength(a) || byRelevance(a, b));
  antagonists.sort((a, b) => Number(b.edge.origin === 'pair') - Number(a.edge.origin === 'pair') || strength(b) - strength(a) || byRelevance(a, b));
  return {
    known,
    // Groupes : le plus pertinent en tête (meilleure plante du groupe), puis le plus fourni.
    groups: [...groups]
      .map(([mechanism, entries]) => ({ mechanism, entries: entries.sort(byRelevance) }))
      .sort((a, b) => b.entries[0].relevance - a.entries[0].relevance || b.entries.length - a.entries.length),
    antagonists,
  };
}
