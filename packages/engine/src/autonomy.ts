// Calcul d'autonomie alimentaire végétarienne d'un jardin-forêt.
import type { Plant } from './types';

export type FoodGroup = 'FRUIT' | 'LEGUME' | 'PROTEO' | 'NOIX_GRAINES' | 'FECULENT';

export const FOOD_GROUPS: FoodGroup[] = ['FRUIT', 'LEGUME', 'PROTEO', 'NOIX_GRAINES', 'FECULENT'];

export const FOOD_GROUP_LABEL_FR: Record<FoodGroup, string> = {
  FRUIT: 'Fruits',
  LEGUME: 'Légumes',
  PROTEO: 'Légumineuses sèches',
  NOIX_GRAINES: 'Fruits à coque et graines',
  FECULENT: 'Féculents et céréales',
};

export interface Nutrients {
  kcal: number;
  protein: number; // g
  fat: number; // g
  carbs: number; // g
}

export interface FoodData {
  plantId: string;
  group: FoodGroup;
  /** Rendement exprimé par plante (vivaces, ligneux) ou par m² (cultures en planches). */
  unit: 'PLANT' | 'M2';
  /** Rendement à maturité (kg de produit récolté). */
  yieldKg: number;
  /** Part comestible du produit récolté (ex. noix en coque → 0,45). */
  edibleFraction: number;
  /** Mois de récolte (1-12). */
  harvestMonths: number[];
  /** Nombre de mois de conservation après la dernière récolte. */
  storageMonths: number;
  per100g: Nutrients;
  source: string;
  /** Rendement et valeurs estimés (plante sans fiche alimentaire vérifiée) : affichés comme estimation, moins de poids. */
  estimated?: boolean;
}

/** Besoins indicatifs d'un adulte végétarien, par an (kg de partie comestible). */
export const GROUP_NEEDS_KG_PER_ADULT: Record<FoodGroup, number> = {
  FRUIT: 120,
  LEGUME: 150,
  PROTEO: 18,
  NOIX_GRAINES: 8,
  FECULENT: 70,
};

/** Besoins nutritionnels indicatifs d'un adulte, par jour. */
export const NUTRIENT_NEEDS_PER_ADULT_DAY: Omit<Nutrients, 'carbs'> = { kcal: 2200, protein: 60, fat: 70 };

export interface GardenComposition {
  /** Plantes comptées à l'unité (arbres, arbustes, vivaces des guildes et haies). */
  plants: { plantId: string; count: number }[];
  /** Cultures en planches / clairières (surface en m²). */
  beds: { plantId: string; areaM2: number }[];
}

/** Facteur de production selon l'âge : 0 au début, 1 à maturité ; annuelles : 1 dès la 1re année. */
/**
 * Surface de culture d'un pied (m²), pour convertir un rendement au m² : plafonnée à 4 m².
 * La largeur d'une grimpante ou d'une courge est son étalement (jusqu'à 15 m), pas la surface cultivée qu'elle représente.
 */
export function plantAreaM2(p: Plant): number {
  return Math.min(4, Math.max(0.05, Math.PI * (p.width / 2) ** 2));
}

export function maturityFactor(plant: Plant, year: number): number {
  if (plant.lifecycle !== 'PERENNIAL') return 1;
  const m = Math.max(1, plant.yearsToMaturity);
  const start = Math.floor(m * 0.3);
  if (year <= start) return 0;
  return Math.min(1, (year - start) / (m - start));
}

/** Mois où le produit est disponible (récolte + conservation), indices 0-11. */
export function availabilityMonths(f: FoodData): number[] {
  const months = new Set(f.harvestMonths.map((m) => m - 1));
  const last = Math.max(...f.harvestMonths) - 1;
  // Récolte à cheval sur l'année (ex. 11, 12, 1) : on part du dernier mois de la séquence.
  const sorted = [...f.harvestMonths].sort((a, b) => a - b);
  let end = last;
  for (let i = 1; i < sorted.length; i++) if (sorted[i] - sorted[i - 1] > 1) end = sorted[i - 1] - 1;
  for (let k = 1; k <= Math.min(11, f.storageMonths); k++) months.add((end + k) % 12);
  return [...months].sort((a, b) => a - b);
}

export interface ItemProduction {
  plantId: string;
  group: FoodGroup;
  kg: number; // comestible
  nutrients: Nutrients;
  months: number[];
}

export interface Production {
  items: ItemProduction[];
  byGroup: Record<FoodGroup, number>;
  monthlyByGroup: Record<FoodGroup, number[]>;
  nutrients: Nutrients;
}

export function gardenProduction(
  comp: GardenComposition,
  plants: Map<string, Plant>,
  food: Map<string, FoodData>,
  year: number,
): Production {
  const byGroup = Object.fromEntries(FOOD_GROUPS.map((g) => [g, 0])) as Record<FoodGroup, number>;
  const monthlyByGroup = Object.fromEntries(FOOD_GROUPS.map((g) => [g, new Array(12).fill(0)])) as Record<FoodGroup, number[]>;
  const nutrients: Nutrients = { kcal: 0, protein: 0, fat: 0, carbs: 0 };
  const items: ItemProduction[] = [];
  const add = (plantId: string, qty: number, unit: 'PLANT' | 'M2') => {
    const f = food.get(plantId);
    const p = plants.get(plantId);
    if (!f || !p || qty <= 0) return;
    // Une plante en planche dont la donnée est « par plante » : densité approximée par l'emprise.
    const perUnit = f.unit === unit ? qty : unit === 'M2' ? qty / plantAreaM2(p) : qty * plantAreaM2(p);
    const kg = perUnit * f.yieldKg * f.edibleFraction * maturityFactor(p, year);
    if (kg <= 0) return;
    const n: Nutrients = {
      kcal: f.per100g.kcal * kg * 10,
      protein: f.per100g.protein * kg * 10,
      fat: f.per100g.fat * kg * 10,
      carbs: f.per100g.carbs * kg * 10,
    };
    const months = availabilityMonths(f);
    for (const m of months) monthlyByGroup[f.group][m] += kg / months.length;
    byGroup[f.group] += kg;
    for (const k of Object.keys(nutrients) as (keyof Nutrients)[]) nutrients[k] += n[k];
    items.push({ plantId, group: f.group, kg, nutrients: n, months });
  };
  for (const x of comp.plants) add(x.plantId, x.count, 'PLANT');
  for (const x of comp.beds) add(x.plantId, x.areaM2, 'M2');
  return { items, byGroup, monthlyByGroup, nutrients };
}

export interface AutonomyReport {
  year: number;
  production: Production;
  people?: number;
  level: number;
  needs?: { byGroup: Record<FoodGroup, number>; nutrients: Omit<Nutrients, 'carbs'> };
  /** Taux de couverture (0-1+) par groupe et par nutriment, si un nombre de personnes est donné. */
  coverage?: { byGroup: Record<FoodGroup, number>; kcal: number; protein: number; fat: number };
  /** Couverture mensuelle fruits + légumes (0-1+) si personnes ; sinon part relative au mois moyen. */
  monthlyFreshIndex: number[];
  /** Mois de soudure (indices 0-11). */
  soudure: number[];
  gaps: FoodGroup[];
}

export function autonomyReport(args: {
  comp: GardenComposition;
  plants: Map<string, Plant>;
  food: Map<string, FoodData>;
  year: number;
  people?: number;
  /** Niveau d'autonomie visé (0-1). */
  level?: number;
}): AutonomyReport {
  const { comp, plants, food, year } = args;
  const level = args.level ?? 1;
  const production = gardenProduction(comp, plants, food, year);
  const fresh = production.monthlyByGroup.FRUIT.map((v, i) => v + production.monthlyByGroup.LEGUME[i]);
  let monthlyFreshIndex: number[];
  let needs: AutonomyReport['needs'];
  let coverage: AutonomyReport['coverage'];
  let gaps: FoodGroup[] = [];
  const people = args.people && args.people > 0 ? args.people : undefined;
  if (people) {
    const byGroup = Object.fromEntries(FOOD_GROUPS.map((g) => [g, GROUP_NEEDS_KG_PER_ADULT[g] * people * level])) as Record<FoodGroup, number>;
    const nut = {
      kcal: NUTRIENT_NEEDS_PER_ADULT_DAY.kcal * 365 * people * level,
      protein: NUTRIENT_NEEDS_PER_ADULT_DAY.protein * 365 * people * level,
      fat: NUTRIENT_NEEDS_PER_ADULT_DAY.fat * 365 * people * level,
    };
    needs = { byGroup, nutrients: nut };
    coverage = {
      byGroup: Object.fromEntries(FOOD_GROUPS.map((g) => [g, production.byGroup[g] / byGroup[g]])) as Record<FoodGroup, number>,
      kcal: production.nutrients.kcal / nut.kcal,
      protein: production.nutrients.protein / nut.protein,
      fat: production.nutrients.fat / nut.fat,
    };
    const monthlyNeed = (byGroup.FRUIT + byGroup.LEGUME) / 12;
    monthlyFreshIndex = fresh.map((v) => v / monthlyNeed);
    gaps = FOOD_GROUPS.filter((g) => coverage!.byGroup[g] < 0.8);
  } else {
    const avg = fresh.reduce((a, b) => a + b, 0) / 12;
    monthlyFreshIndex = fresh.map((v) => (avg > 0 ? v / avg : 0));
  }
  const threshold = people ? 0.5 : 0.35;
  const total = fresh.reduce((a, b) => a + b, 0);
  const soudure = total > 0 ? monthlyFreshIndex.map((v, i) => (v < threshold ? i : -1)).filter((i) => i >= 0) : [];
  return { year, production, people, level, needs, coverage, monthlyFreshIndex, soudure, gaps };
}

export interface GapSuggestion {
  plant: Plant;
  food: FoodData;
  reason: string;
  /** Production comestible par m² d'emprise dans les mois / groupes ciblés. */
  score: number;
}

const MONTHS_FR = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
export const monthLabelFr = (i: number) => MONTHS_FR[i];

/**
 * Plantes qui comblent le mieux les manques : les meilleures de chaque groupe déficitaire
 * (par kg comestible / m² d'emprise) puis les meilleures pour les mois de soudure.
 */
export function suggestForGaps(report: AutonomyReport, plants: Plant[], food: Map<string, FoodData>, perGroup = 3, allowed?: (p: Plant) => boolean): GapSuggestion[] {
  const soudure = new Set(report.soudure);
  const cands = plants
    .map((p) => ({ p, f: food.get(p.id) }))
    .filter((x): x is { p: Plant; f: FoodData } => !!x.f && (!allowed || allowed(x.p)))
    .map(({ p, f }) => {
      const footprint = f.unit === 'M2' ? 1 : Math.max(0.1, Math.PI * (p.width / 2) ** 2);
      // Rendement estimé (plante sans fiche vérifiée) : moins de poids qu'un rendement documenté.
      const kgPerM2 = ((f.yieldKg * f.edibleFraction) / footprint) * (f.estimated ? 0.6 : 1);
      const months = availabilityMonths(f);
      return { p, f, kgPerM2, months, inSoudure: months.filter((m) => soudure.has(m)) };
    });
  const out = new Map<string, GapSuggestion>();
  for (const g of report.gaps) {
    cands
      .filter((c) => c.f.group === g)
      .sort((a, b) => b.kgPerM2 - a.kgPerM2)
      .slice(0, perGroup)
      .forEach((c) =>
        out.set(c.p.id, { plant: c.p, food: c.f, score: Math.round(c.kgPerM2 * 100) / 100, reason: `comble le manque en ${FOOD_GROUP_LABEL_FR[g].toLowerCase()}` }),
      );
  }
  if (soudure.size) {
    cands
      .filter((c) => (c.f.group === 'FRUIT' || c.f.group === 'LEGUME') && c.inSoudure.length > 0)
      .map((c) => ({ ...c, s: c.kgPerM2 * (c.inSoudure.length / c.months.length) }))
      .sort((a, b) => b.s - a.s)
      .slice(0, perGroup + 1)
      .forEach((c) => {
        const prev = out.get(c.p.id);
        const reason = `disponible en ${c.inSoudure.map(monthLabelFr).join(', ')} (soudure)`;
        out.set(c.p.id, { plant: c.p, food: c.f, score: Math.round(c.s * 100) / 100, reason: prev ? `${prev.reason} · ${reason}` : reason });
      });
  }
  return [...out.values()];
}
