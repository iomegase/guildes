import { availabilityMonths, FOOD_GROUPS, plantAreaM2, type FoodData, type FoodGroup } from './autonomy';
import { evaluatePlant } from './filter';
import { toxicityInfo } from './toxicity';
import { careScore, careSystems, type BodySystem, type CareData } from './care';
import { completeness } from './quality';
import { RelationIndex } from './relations';
import {
  Category,
  DEFAULT_FILTERS,
  FilterOptions,
  Plant,
  PlantFunction,
  SiteConditions,
  Stratum,
} from './types';

export type GuildProfile = 'MAX_ASSOCIATIONS' | 'FRUITIER' | 'MEDICINAL' | 'POTAGER' | 'BALANCED' | 'NOURRICIERE' | 'SOIN';

export const PROFILE_LABEL_FR: Record<GuildProfile, string> = {
  MAX_ASSOCIATIONS: 'Maximum d’associations',
  FRUITIER: 'Fruitière productive',
  MEDICINAL: 'Médicinale & aromatique',
  POTAGER: 'Potagère',
  BALANCED: 'Équilibrée',
  NOURRICIERE: 'Nourricière',
  SOIN: 'Jardin de soins',
};

const KEY_FUNCTIONS: PlantFunction[] = [
  'NITROGEN_FIXER',
  'DYNAMIC_ACCUMULATOR',
  'MELLIFEROUS',
  'PEST_REPELLENT',
  'BENEFICIAL_ATTRACTOR',
  'GROUNDCOVER',
  'MULCH',
];

/** Part de la surface de la guilde que peut occuper chaque strate (strates superposées). */
const STRATUM_CAPACITY: Record<Stratum, number> = {
  CANOPY: 1.0,
  SUBCANOPY: 0.8,
  SHRUB: 0.8,
  HERBACEOUS: 0.8,
  GROUNDCOVER: 1.2,
  RHIZOSPHERE: 0.5,
  CLIMBER: Infinity, // limitées par le nombre de supports
};

const WOODY: Stratum[] = ['CANOPY', 'SUBCANOPY', 'SHRUB'];

/** Nombre conseillé de plantes par strate dans une guilde. */
const STRATUM_SOFT_MAX: Record<Stratum, number> = {
  CANOPY: 1,
  SUBCANOPY: 2,
  SHRUB: 3,
  CLIMBER: 2,
  HERBACEOUS: 5,
  GROUNDCOVER: 3,
  RHIZOSPHERE: 2,
};

export interface GuildRequest {
  plants: Plant[];
  index: RelationIndex;
  /** Plante pivot imposée. */
  pivotId?: string;
  /** Plantes déjà choisies par l'utilisateur. */
  fixedIds?: string[];
  excludeIds?: string[];
  site?: SiteConditions;
  filters?: FilterOptions;
  /** Catégories souhaitées en priorité. */
  categories?: Category[];
  areaM2?: number;
  maxPlants?: number;
  beamWidth?: number;
  /** Rendements (profil « Nourricière ») : sans eux, ce profil se comporte comme « Équilibrée ». */
  food?: Map<string, FoodData>;
  /** Poids de chaque groupe d'aliments (ex. 1 - couverture actuelle) : les manques comptent davantage. Défaut : 1. */
  foodWeights?: Partial<Record<FoodGroup, number>>;
  /** Pharmacopées (profil « Jardin de soins ») : sans elles, ce profil se comporte comme « Médicinale ». */
  care?: Map<string, CareData>;
  /** Besoins de soin visés ; vide = tous les systèmes du corps. */
  careNeeds?: BodySystem[];
}

export interface Association {
  a: string;
  b: string;
  mechanism: string;
  confidence: string;
  positive: boolean;
}

export interface GuildMember {
  plant: Plant;
  siteScore: number;
  partners: { id: string; common: string; mechanism: string; positive: boolean }[];
}

export interface GuildProposal {
  profile: GuildProfile;
  label: string;
  members: GuildMember[];
  score: number;
  breakdown: { associations: number; strata: number; functions: number; roots: number; categories: number; site: number; food: number; care: number; penalties: number };
  associations: Association[];
  missingFunctions: PlantFunction[];
  areaM2: number;
  warnings: string[];
}

export interface Suggestion {
  plant: Plant;
  gain: number;
  partners: { id: string; common: string; mechanism: string; positive: boolean }[];
}

interface Ctx {
  byId: Map<string, Plant>;
  idx: RelationIndex;
  siteScore: Map<string, number>;
  prefs: Map<Category, number>;
  assocWeight: number;
  area: number;
  /** Profil « Nourricière » : rendements et poids par groupe. */
  food?: Map<string, FoodData>;
  foodWeights?: Record<FoodGroup, number>;
  /** Profil « Jardin de soins ». */
  care?: Map<string, CareData>;
  careNeeds?: BodySystem[];
}

/** Production annuelle à maturité d'un pied (kg comestibles) ; planches : rendement au m² × emprise. */
export function plantAnnualKg(p: Plant, f: FoodData): number {
  const qty = f.unit === 'PLANT' ? 1 : plantAreaM2(p);
  return qty * f.yieldKg * f.edibleFraction;
}

/** Valeur nourricière d'une plante : groupe recherché, quantité (rendement décroissant), conservation ; estimation = moins de poids. */
function foodValue(p: Plant, ctx: Ctx): number {
  const f = ctx.food?.get(p.id);
  if (!f || !ctx.foodWeights) return 0;
  const v = ctx.foodWeights[f.group] * 2 * Math.log1p(plantAnnualKg(p, f)) + Math.min(f.storageMonths, 6) * 0.15;
  return f.estimated ? v * 0.6 : v;
}

interface State {
  ids: string[];
  score: number;
}

function footprint(p: Plant): number {
  return Math.PI * (p.width / 2) ** 2;
}

function profileContext(profile: GuildProfile, base: Category[] = []): { prefs: Map<Category, number>; assocWeight: number } {
  const prefs = new Map<Category, number>();
  for (const c of base) prefs.set(c, 2);
  let assocWeight = 1;
  switch (profile) {
    case 'MAX_ASSOCIATIONS':
      assocWeight = 2.5;
      break;
    case 'FRUITIER':
      prefs.set('FRUITIER', 3);
      break;
    case 'MEDICINAL':
    case 'SOIN':
      prefs.set('PPAM', 3);
      break;
    case 'POTAGER':
      prefs.set('LEGUME', 3);
      break;
    case 'BALANCED':
      break;
  }
  return { prefs, assocWeight };
}

/** Score total d'un ensemble de plantes (recalcul complet, utilisé pour le résultat final). */
function scoreSet(ids: string[], ctx: Ctx) {
  const plants = ids.map((id) => ctx.byId.get(id)!);
  // Associations positives : rendement décroissant par mécanisme (3 fixateurs d'azote
  // autour d'un pommier n'apportent pas 3 fois plus d'azote). Antagonismes : cumulés.
  let associations = 0;
  const received = new Map<string, Map<string, number[]>>();
  const push = (id: string, mech: string, v: number) => {
    if (!received.has(id)) received.set(id, new Map());
    const m = received.get(id)!;
    if (!m.has(mech)) m.set(mech, []);
    m.get(mech)!.push(v);
  };
  for (let i = 0; i < ids.length; i++)
    for (let j = i + 1; j < ids.length; j++) {
      const e = ctx.idx.get(ids[i], ids[j]);
      if (!e) continue;
      const v = ctx.idx.value(ids[i], ids[j]);
      if (v < 0) associations += v * ctx.assocWeight;
      else {
        push(ids[i], e.mechanism, v);
        push(ids[j], e.mechanism, v);
      }
    }
  for (const mechs of received.values())
    for (const vals of mechs.values()) {
      vals.sort((a, b) => b - a);
      const v = vals[0] + 0.2 * vals.slice(1).reduce((a, b) => a + b, 0);
      associations += (v / 2) * ctx.assocWeight;
    }
  const strataSet = new Set(plants.map((p) => p.strata[0]));
  const strata = 3 * strataSet.size;
  const fnSet = new Set<PlantFunction>();
  for (const p of plants) for (const f of p.functions) if (KEY_FUNCTIONS.includes(f)) fnSet.add(f);
  const functions = 2 * fnSet.size;
  // Complémentarité racinaire : des profondeurs différentes partagent mieux l'eau et les nutriments.
  const depths = new Set(plants.map((p) => p.traits?.rootDepth).filter(Boolean));
  const roots = 1.5 * depths.size;
  // Profil nourricier : production utile, et récoltes étalées sur l'année (moins de mois de soudure).
  let food = 0;
  if (ctx.foodWeights) {
    const months = new Set<number>();
    for (const p of plants) {
      food += foodValue(p, ctx);
      const f = ctx.food?.get(p.id);
      if (f) for (const m of availabilityMonths(f)) months.add(m);
    }
    food += 0.4 * months.size;
  }
  // Jardin de soins : intérêt médicinal de chaque plante, et besoins couverts par la guilde.
  let care = 0;
  if (ctx.care) {
    const covered = new Set<BodySystem>();
    for (const p of plants) {
      const c = ctx.care.get(p.id);
      care += careScore(c, ctx.careNeeds);
      if (c) for (const sys of careSystems(c).keys()) if (!ctx.careNeeds?.length || ctx.careNeeds.includes(sys)) covered.add(sys);
    }
    care += 2 * covered.size;
  }
  let categories = 0;
  let site = 0;
  let penalties = 0;
  const hasCanopy = plants.some((p) => p.strata[0] === 'CANOPY' || p.strata[0] === 'SUBCANOPY');
  // Équilibre des strates : au-delà d'un nombre conseillé par strate, pénalité.
  const perStratum = new Map<Stratum, number>();
  for (const p of plants) perStratum.set(p.strata[0], (perStratum.get(p.strata[0]) ?? 0) + 1);
  for (const [s, n] of perStratum) penalties += Math.max(0, n - STRATUM_SOFT_MAX[s]) * 3;
  for (const p of plants) {
    categories += Math.max(0, ...p.categories.map((c) => ctx.prefs.get(c) ?? 0));
    site += ((ctx.siteScore.get(p.id) ?? 70) - 60) / 20;
    penalties += lightPenalty(p, hasCanopy);
    if (p.invasive) penalties += 1;
  }
  return {
    total: associations + strata + functions + roots + categories + site + food + care - penalties,
    breakdown: { associations, strata, functions, roots, categories, site, food, care, penalties },
    fnSet,
  };
}

function lightPenalty(p: Plant, hasCanopy: boolean): number {
  if (!hasCanopy || p.strata[0] === 'CANOPY' || p.strata[0] === 'SUBCANOPY') return 0;
  const sunOnly = p.light.length === 1 && p.light[0] === 'SUN';
  if (!sunOnly) return 0;
  // Les annuelles iront en lisière / clairière : pénalité légère.
  return p.lifecycle === 'ANNUAL' ? 0.5 : 1.5;
}

/** Vérifie qu'un candidat peut entrer dans l'ensemble (antagonismes, place, support). */
function canAdd(ids: string[], cand: Plant, ctx: Ctx): boolean {
  if (ids.includes(cand.id)) return false;
  for (const id of ids) if (ctx.idx.isBlocking(id, cand.id)) return false;
  const s = cand.strata[0];
  const members = ids.map((id) => ctx.byId.get(id)!);
  if (s === 'CLIMBER') {
    const supports = members.filter((m) => WOODY.includes(m.strata[0]) && m.height >= 2).length;
    const climbers = members.filter((m) => m.strata[0] === 'CLIMBER').length;
    return climbers < supports;
  }
  const used = members.filter((m) => m.strata[0] === s).reduce((acc, m) => acc + footprint(m), 0);
  return used + footprint(cand) <= ctx.area * STRATUM_CAPACITY[s];
}

function partnersOf(id: string, ids: string[], ctx: Ctx) {
  const out: { id: string; common: string; mechanism: string; positive: boolean }[] = [];
  for (const other of ids) {
    if (other === id) continue;
    const e = ctx.idx.get(id, other);
    if (e) out.push({ id: other, common: ctx.byId.get(other)!.common, mechanism: e.mechanism, positive: e.type === 'COMPANION' });
  }
  return out.sort((a, b) => Number(b.positive) - Number(a.positive));
}

function buildCtx(req: GuildRequest, profile: GuildProfile): { ctx: Ctx; pool: Plant[]; seed: string[] } {
  const byId = new Map(req.plants.map((p) => [p.id, p]));
  const filters = req.filters ?? DEFAULT_FILTERS;
  const siteScore = new Map<string, number>();
  const exclude = new Set(req.excludeIds ?? []);
  const seed = [...new Set([...(req.pivotId ? [req.pivotId] : []), ...(req.fixedIds ?? [])])].filter((id) => byId.has(id));
  const pool: Plant[] = [];
  for (const p of req.plants) {
    if (exclude.has(p.id)) continue;
    // Fiches incomplètes : consultables, mais pas proposées automatiquement.
    if (!seed.includes(p.id) && !completeness(p).usable) continue;
    if (req.site) {
      const r = evaluatePlant(p, req.site, filters);
      siteScore.set(p.id, r.score);
      if (r.status === 'excluded' && !seed.includes(p.id)) continue;
    }
    pool.push(p);
  }
  // Surface : au moins l'emprise de la plus grande plante imposée.
  const minArea = Math.max(0, ...seed.map((id) => footprint(byId.get(id)!)));
  const area = Math.max(req.areaM2 ?? 60, minArea);
  const { prefs, assocWeight } = profileContext(profile, req.categories);
  const nourish = profile === 'NOURRICIERE' && !!req.food;
  const foodWeights = nourish ? (Object.fromEntries(FOOD_GROUPS.map((g) => [g, req.foodWeights?.[g] ?? 1])) as Record<FoodGroup, number>) : undefined;
  const soin = profile === 'SOIN' && !!req.care;
  const ctx: Ctx = { byId, idx: req.index, siteScore, prefs, assocWeight, area, food: nourish ? req.food : undefined, foodWeights, care: soin ? req.care : undefined, careNeeds: soin ? req.careNeeds : undefined };
  return { ctx, pool: preselect(pool, seed, ctx), seed };
}

/** Candidats gardés par strate quand la base est grande : la recherche reste rapide sur téléphone. */
export const CANDIDATES_PER_STRATUM = 40;

/**
 * Présélection : sur une grande base (milliers de plantes importées), la recherche ne teste pas tous les candidats
 * à chaque étape. Chaque plante reçoit un score a priori (adaptation au terrain, catégorie souhaitée, fonctions clés,
 * associations avec les plantes imposées, fiche vérifiée) et on garde les meilleures de chaque strate.
 */
function preselect(pool: Plant[], seed: string[], ctx: Ctx): Plant[] {
  if (pool.length <= CANDIDATES_PER_STRATUM * 7) return pool;
  const prior = (p: Plant) => {
    let s = ((ctx.siteScore.get(p.id) ?? 70) - 60) / 20;
    s += Math.max(0, ...p.categories.map((c) => ctx.prefs.get(c) ?? 0));
    s += 2 * p.functions.filter((f) => KEY_FUNCTIONS.includes(f)).length;
    for (const id of seed) s += ctx.idx.value(id, p.id) * ctx.assocWeight;
    if (p.estimated?.length) s -= 1; // fiche importée avec des valeurs estimées : à score égal, la fiche vérifiée passe devant
    s += foodValue(p, ctx);
    if (ctx.care) s += careScore(ctx.care.get(p.id), ctx.careNeeds);
    return s;
  };
  const byStratum = new Map<Stratum, { p: Plant; s: number }[]>();
  for (const p of pool) {
    if (seed.includes(p.id)) continue;
    const list = byStratum.get(p.strata[0]) ?? [];
    list.push({ p, s: prior(p) });
    byStratum.set(p.strata[0], list);
  }
  const kept = pool.filter((p) => seed.includes(p.id));
  for (const list of byStratum.values()) {
    list.sort((a, b) => b.s - a.s || a.p.id.localeCompare(b.p.id));
    kept.push(...list.slice(0, CANDIDATES_PER_STRATUM).map((x) => x.p));
  }
  return kept;
}

/** Optimise une guilde pour un profil donné (beam search). */
export function optimizeGuild(req: GuildRequest, profile: GuildProfile = 'BALANCED'): GuildProposal {
  const { ctx, pool, seed } = buildCtx(req, profile);
  const maxPlants = req.maxPlants ?? 15;
  const beamWidth = req.beamWidth ?? 6;
  const minGain = 0.5;

  let beam: State[] = [{ ids: seed, score: scoreSet(seed, ctx).total }];
  const finished: State[] = [];

  for (let step = seed.length; step < maxPlants; step++) {
    const next = new Map<string, State>();
    for (const st of beam) {
      const gains: { id: string; score: number }[] = [];
      for (const cand of pool) {
        if (!canAdd(st.ids, cand, ctx)) continue;
        const ids = [...st.ids, cand.id];
        const score = scoreSet(ids, ctx).total;
        if (score - st.score > minGain) gains.push({ id: cand.id, score });
      }
      if (gains.length === 0) {
        finished.push(st);
        continue;
      }
      gains.sort((a, b) => b.score - a.score);
      for (const g of gains.slice(0, beamWidth)) {
        const ids = [...st.ids, g.id];
        const key = [...ids].sort().join('|');
        if (!next.has(key)) next.set(key, { ids, score: g.score });
      }
    }
    if (next.size === 0) break;
    beam = [...next.values()].sort((a, b) => b.score - a.score).slice(0, beamWidth);
  }
  finished.push(...beam);
  const best = finished.sort((a, b) => b.score - a.score)[0];
  return toProposal(best.ids, ctx, profile);
}

function toProposal(ids: string[], ctx: Ctx, profile: GuildProfile): GuildProposal {
  const s = scoreSet(ids, ctx);
  const associations: Association[] = [];
  for (let i = 0; i < ids.length; i++)
    for (let j = i + 1; j < ids.length; j++) {
      const e = ctx.idx.get(ids[i], ids[j]);
      if (e) associations.push({ a: ids[i], b: ids[j], mechanism: e.mechanism, confidence: e.confidence, positive: e.type === 'COMPANION' });
    }
  const order: Stratum[] = ['CANOPY', 'SUBCANOPY', 'SHRUB', 'CLIMBER', 'HERBACEOUS', 'GROUNDCOVER', 'RHIZOSPHERE'];
  const members = ids
    .map((id) => ({ plant: ctx.byId.get(id)!, siteScore: ctx.siteScore.get(id) ?? 70, partners: partnersOf(id, ids, ctx) }))
    .sort((a, b) => order.indexOf(a.plant.strata[0]) - order.indexOf(b.plant.strata[0]));
  const missingFunctions = KEY_FUNCTIONS.filter((f) => !s.fnSet.has(f));
  const warnings: string[] = [];
  if (associations.some((a) => !a.positive)) warnings.push('Contient des antagonismes faibles : espacer les plantes concernées.');
  for (const m of members) {
    const pol = m.plant.traits?.pollination;
    if (pol !== 'CROSS' && pol !== 'DIOECIOUS') continue;
    const genus = m.plant.latin.split(' ')[0];
    const partner = members.some((o) => o.plant.id !== m.plant.id && o.plant.latin.split(' ')[0] === genus);
    if (!partner)
      warnings.push(
        pol === 'DIOECIOUS'
          ? `${m.plant.common} : planter au moins un pied mâle et un pied femelle.`
          : `${m.plant.common} : pollinisateur requis — prévoir une 2e variété compatible à proximité (moins de 50 m).`,
      );
  }
  const toxic = members.filter((m) => toxicityInfo(m.plant)?.level === 'danger').map((m) => m.plant.common);
  if (toxic.length)
    warnings.unshift(
      `Plante${toxic.length > 1 ? 's' : ''} toxique${toxic.length > 1 ? 's' : ''} : ${toxic.join(', ')}. Ne pas consommer ; à éviter près des enfants et des animaux.`,
    );
  const frost = members.filter((m) => m.plant.traits?.lateFrostSensitive).map((m) => m.plant.common);
  if (frost.length) warnings.push(`Floraison précoce (${frost.join(', ')}) : choisir des variétés tardives en zone de gelées.`);
  if (members.some((m) => m.plant.invasive)) warnings.push('Contient une plante envahissante : prévoir une barrière ou un emplacement dédié.');
  if (members.some((m) => m.plant.lifecycle === 'ANNUAL'))
    warnings.push('Les légumes annuels sont à placer en lisière ou dans les clairières de la guilde.');
  return {
    profile,
    label: PROFILE_LABEL_FR[profile],
    members,
    score: Math.round(s.total * 10) / 10,
    breakdown: roundAll(s.breakdown),
    associations,
    missingFunctions,
    areaM2: Math.round(ctx.area),
    warnings,
  };
}

/**
 * Résumé d'une guilde déjà composée (enregistrée, modifiée à la main) : membres rangés par strate, associations,
 * fonctions clés absentes, mises en garde — le même contenu qu'une proposition, sans optimisation.
 */
export function describeGuild(req: Pick<GuildRequest, 'plants' | 'index' | 'areaM2'>, ids: string[]): GuildProposal {
  const byId = new Map(req.plants.map((p) => [p.id, p]));
  const known = [...new Set(ids)].filter((id) => byId.has(id));
  const ctx: Ctx = { byId, idx: req.index, siteScore: new Map(), prefs: new Map(), assocWeight: 1, area: req.areaM2 ?? 60 };
  return toProposal(known, ctx, 'BALANCED');
}

/** Fonctions clés d'une guilde (azote, accumulateur, mellifère, répulsif, auxiliaires, couvre-sol, paillage). */
export const GUILD_KEY_FUNCTIONS: readonly PlantFunction[] = KEY_FUNCTIONS;

function roundAll<T extends Record<string, number>>(o: T): T {
  return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Math.round(v * 10) / 10])) as T;
}

/** Propose plusieurs guildes contrastées (profils différents), sans doublons. */
export function proposeGuilds(
  req: GuildRequest,
  profiles: GuildProfile[] = ['MAX_ASSOCIATIONS', 'FRUITIER', 'MEDICINAL'],
): GuildProposal[] {
  const seen = new Set<string>();
  const out: GuildProposal[] = [];
  for (const p of profiles) {
    const g = optimizeGuild(req, p);
    const key = g.members.map((m) => m.plant.id).sort().join('|');
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(g);
  }
  return out;
}

/** Meilleurs compléments pour une guilde en cours de composition manuelle. */
export function suggestNext(req: GuildRequest, currentIds: string[], limit = 10, profile: GuildProfile = 'BALANCED'): Suggestion[] {
  const { ctx, pool } = buildCtx({ ...req, fixedIds: currentIds }, profile);
  const base = scoreSet(currentIds, ctx).total;
  const out: Suggestion[] = [];
  for (const cand of pool) {
    if (!canAdd(currentIds, cand, ctx)) continue;
    const ids = [...currentIds, cand.id];
    const gain = scoreSet(ids, ctx).total - base;
    if (gain <= 0) continue;
    out.push({ plant: cand, gain: Math.round(gain * 10) / 10, partners: partnersOf(cand.id, ids, ctx) });
  }
  return out.sort((a, b) => b.gain - a.gain).slice(0, limit);
}
