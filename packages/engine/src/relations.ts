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
  if (s.notCategory && p.categories.includes(s.notCategory)) return false;
  if (s.stratum && !p.strata.includes(s.stratum)) return false;
  if (s.lifecycle && p.lifecycle !== s.lifecycle) return false;
  if (s.woody != null && WOODY.has(p.strata[0]) !== s.woody) return false;
  return true;
}

/**
 * Index symétrique des relations : paires explicites (prioritaires) puis règles génériques.
 * Une paire explicite remplace toute règle pour le même couple.
 *
 * Les règles ne sont pas déroulées en paires (des millions avec une base de plusieurs milliers de plantes) :
 * chaque plante reçoit un masque des côtés de règle qu'elle satisfait, et l'arête d'un couple est calculée à la demande.
 */
export class RelationIndex {
  private pairs = new Map<string, Map<string, Edge>>();
  private fromMask = new Map<string, number[]>();
  private toMask = new Map<string, number[]>();
  private ruleEdges: Edge[];

  constructor(private plants: Plant[], pairs: PlantRelation[], private rules: RelationRule[]) {
    this.ruleEdges = rules.map((r) => ({ type: r.type, strength: r.strength, mechanism: r.mechanism, confidence: r.confidence, origin: 'rule' as const }));
    for (const p of plants) {
      this.fromMask.set(p.id, rules.map((r) => (matches(p, r.from) ? 1 : 0)));
      this.toMask.set(p.id, rules.map((r) => (matches(p, r.to) ? 1 : 0)));
    }
    const ids = new Set(plants.map((p) => p.id));
    for (const r of pairs) {
      if (!ids.has(r.a) || !ids.has(r.b)) continue;
      const e: Edge = { type: r.type, strength: r.strength, mechanism: r.mechanism, confidence: r.confidence, origin: 'pair' };
      for (const [x, y] of [
        [r.a, r.b],
        [r.b, r.a],
      ]) {
        if (!this.pairs.has(x)) this.pairs.set(x, new Map());
        this.pairs.get(x)!.set(y, e);
      }
    }
  }

  /** Arête issue des règles : un antagonisme l'emporte sur un compagnonnage, sinon la plus forte (ordre des règles). */
  private ruleEdge(a: string, b: string): Edge | undefined {
    if (a === b) return undefined;
    const fa = this.fromMask.get(a), ta = this.toMask.get(a), fb = this.fromMask.get(b), tb = this.toMask.get(b);
    if (!fa || !ta || !fb || !tb) return undefined;
    let best: Edge | undefined;
    for (let i = 0; i < this.ruleEdges.length; i++) {
      if (!((fa[i] && tb[i]) || (fb[i] && ta[i]))) continue;
      const e = this.ruleEdges[i];
      if (!best) best = e;
      else if (e.type === 'ANTAGONIST' && best.type === 'COMPANION') best = e;
      else if (e.type === best.type && e.strength * CONFIDENCE_WEIGHT[e.confidence] > best.strength * CONFIDENCE_WEIGHT[best.confidence]) best = e;
    }
    return best;
  }

  get(a: string, b: string): Edge | undefined {
    return this.pairs.get(a)?.get(b) ?? this.ruleEdge(a, b);
  }

  neighbors(a: string): [string, Edge][] {
    const out: [string, Edge][] = [];
    const explicit = this.pairs.get(a);
    for (const p of this.plants) {
      const e = explicit?.get(p.id) ?? this.ruleEdge(a, p.id);
      if (e) out.push([p.id, e]);
    }
    return out;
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
