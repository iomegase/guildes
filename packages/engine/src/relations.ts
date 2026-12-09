import { Confidence, Plant, PlantRelation, RelationRule, RelationType, Selector } from './types';

export const CONFIDENCE_WEIGHT: Record<Confidence, number> = {
  SCIENTIFIC: 1,
  OBSERVED: 0.8,
  TRADITIONAL: 0.6,
};

export interface Edge {
  type: RelationType;
  strength: number;
  mechanism: string;
  confidence: Confidence;
  /** Règle explicite (paire) ou générique (famille, fonction…). */
  origin: 'pair' | 'rule';
}

const WOODY = new Set(['CANOPY', 'SUBCANOPY', 'SHRUB']);

export function genusOf(p: Plant): string {
  return p.latin.split(' ')[0];
}

export function matches(p: Plant, s: Selector): boolean {
  if (s.id && p.id !== s.id) return false;
  if (s.genus && genusOf(p) !== s.genus) return false;
  if (s.family && p.family !== s.family) return false;
  if (s.fn && !p.functions.includes(s.fn)) return false;
  if (s.category && !p.categories.includes(s.category)) return false;
  if (s.stratum && !p.strata.includes(s.stratum)) return false;
  if (s.lifecycle && p.lifecycle !== s.lifecycle) return false;
  if (s.woody != null && WOODY.has(p.strata[0]) !== s.woody) return false;
  return true;
}

/**
 * Index symétrique des relations : paires explicites (prioritaires) puis règles génériques.
 * Une paire explicite remplace toute règle pour le même couple.
 */
export class RelationIndex {
  private edges = new Map<string, Map<string, Edge>>();

  constructor(private plants: Plant[], pairs: PlantRelation[], rules: RelationRule[]) {
    const ids = new Set(plants.map((p) => p.id));
    for (const rule of rules) {
      const from = plants.filter((p) => matches(p, rule.from));
      const to = plants.filter((p) => matches(p, rule.to));
      for (const a of from)
        for (const b of to) {
          if (a.id === b.id) continue;
          this.put(a.id, b.id, { ...rule, origin: 'rule' }, false);
        }
    }
    for (const r of pairs) {
      if (!ids.has(r.a) || !ids.has(r.b)) continue;
      this.put(r.a, r.b, { type: r.type, strength: r.strength, mechanism: r.mechanism, confidence: r.confidence, origin: 'pair' }, true);
    }
  }

  private put(a: string, b: string, e: Edge, override: boolean) {
    for (const [x, y] of [
      [a, b],
      [b, a],
    ]) {
      if (!this.edges.has(x)) this.edges.set(x, new Map());
      const m = this.edges.get(x)!;
      const prev = m.get(y);
      if (!prev || override) {
        m.set(y, e);
        continue;
      }
      // Entre deux règles : un antagonisme l'emporte, sinon la plus forte.
      if (prev.origin === 'pair') continue;
      if (e.type === 'ANTAGONIST' && prev.type === 'COMPANION') m.set(y, e);
      else if (e.type === prev.type && e.strength * CONFIDENCE_WEIGHT[e.confidence] > prev.strength * CONFIDENCE_WEIGHT[prev.confidence]) m.set(y, e);
    }
  }

  get(a: string, b: string): Edge | undefined {
    return this.edges.get(a)?.get(b);
  }

  neighbors(a: string): [string, Edge][] {
    return [...(this.edges.get(a)?.entries() ?? [])];
  }

  /** Valeur signée d'une paire : positif = bénéfique. */
  value(a: string, b: string): number {
    const e = this.get(a, b);
    if (!e) return 0;
    const v = e.strength * CONFIDENCE_WEIGHT[e.confidence];
    return e.type === 'COMPANION' ? v : -2 * v;
  }

  isBlocking(a: string, b: string): boolean {
    const e = this.get(a, b);
    return !!e && e.type === 'ANTAGONIST' && e.strength >= 2;
  }
}
