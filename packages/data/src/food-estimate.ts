/**
 * Rendement estimé d'une plante comestible sans fiche alimentaire vérifiée (plantes importées de Permapeople).
 * Point de départ : les parties comestibles déclarées (fruit, graine, feuilles…), la strate et le cycle de vie.
 * Valeurs volontairement prudentes : espèces souvent sauvages, moins productives que les variétés cultivées.
 * Valeurs nutritionnelles : moyennes par type de produit (ordre de grandeur Ciqual), pas celles de l'espèce.
 * Le résultat est marqué `estimated` : l'app l'affiche comme estimation et lui donne moins de poids.
 */
import type { FoodData, FoodGroup, Nutrients, Plant, Stratum } from '@guildes/engine';

type Part = 'fruit' | 'nut' | 'pulse' | 'grain' | 'seed' | 'root' | 'greens';

const NUTRIENTS: Record<Part, Nutrients> = {
  fruit: { kcal: 55, protein: 0.8, fat: 0.3, carbs: 12 },
  nut: { kcal: 600, protein: 15, fat: 52, carbs: 12 },
  pulse: { kcal: 330, protein: 22, fat: 2, carbs: 50 },
  grain: { kcal: 340, protein: 11, fat: 3, carbs: 65 },
  seed: { kcal: 500, protein: 18, fat: 35, carbs: 25 },
  root: { kcal: 45, protein: 1.3, fat: 0.2, carbs: 9 },
  greens: { kcal: 28, protein: 2.5, fat: 0.4, carbs: 3 },
};

const GRAIN_FAMILIES = new Set(['Poaceae', 'Amaranthaceae', 'Polygonaceae', 'Chenopodiaceae']);
const WOODY: Stratum[] = ['CANOPY', 'SUBCANOPY', 'SHRUB', 'CLIMBER'];

/** Fruits (kg par pied à maturité) selon la strate. */
const FRUIT_KG: Record<Stratum, number> = { CANOPY: 30, SUBCANOPY: 15, SHRUB: 2, CLIMBER: 4, HERBACEOUS: 0.3, GROUNDCOVER: 0.3, RHIZOSPHERE: 0.3 };
/** Fruits à coque (kg en coque par pied). */
const NUT_KG: Partial<Record<Stratum, number>> = { CANOPY: 8, SUBCANOPY: 4, SHRUB: 1, CLIMBER: 1 };

/** Partie la plus nourrissante parmi celles déclarées comestibles. */
function mainPart(plant: Plant, parts: string[]): Part | undefined {
  const has = (...k: string[]) => k.some((x) => parts.includes(x));
  const woody = WOODY.includes(plant.strata[0]);
  const annual = plant.lifecycle !== 'PERENNIAL';
  // Fruit d'une annuelle (courge, tomatille…) : fruit-légume, compté avec les légumes.
  if (has('fruit')) return annual ? 'greens' : 'fruit';
  if (has('seed', 'seedpod')) {
    if (plant.family === 'Fabaceae') return 'pulse';
    if (woody) return 'nut';
    if (GRAIN_FAMILIES.has(plant.family)) return 'grain';
    return 'seed';
  }
  if (has('root', 'bulb', 'corm')) return 'root';
  if (has('fruit', 'leaves', 'shoots', 'stem', 'flowers', 'apical bud')) return 'greens';
  return undefined; // sève, écorce interne, nectar… : apport marginal, non compté
}

export function estimateFood(plant: Plant, edibleParts: string[]): FoodData | undefined {
  const parts = edibleParts.map((p) => p.trim().toLowerCase());
  const part = mainPart(plant, parts);
  if (!part) return undefined;
  const s = plant.strata[0];
  const woody = WOODY.includes(s);
  const annual = plant.lifecycle !== 'PERENNIAL';
  const base = { plantId: plant.id, per100g: NUTRIENTS[part], estimated: true, source: 'estimation Guildes (parties comestibles : Permapeople)' };
  const perM2 = (group: FoodGroup, yieldKg: number, harvestMonths: number[], storageMonths: number, edibleFraction = 1): FoodData => ({
    ...base,
    group,
    unit: 'M2',
    yieldKg,
    edibleFraction,
    harvestMonths,
    storageMonths,
  });
  const perPlant = (group: FoodGroup, yieldKg: number, harvestMonths: number[], storageMonths: number, edibleFraction = 1): FoodData => ({
    ...base,
    group,
    unit: 'PLANT',
    yieldKg,
    edibleFraction,
    harvestMonths,
    storageMonths,
  });
  switch (part) {
    case 'fruit':
      return perPlant('FRUIT', FRUIT_KG[s], woody ? [8, 9, 10] : [6, 7, 8], s === 'CANOPY' || s === 'SUBCANOPY' ? 1 : 0, 0.85);
    case 'nut':
      return perPlant('NOIX_GRAINES', NUT_KG[s] ?? 1, [9, 10], 8, 0.4);
    case 'pulse':
      return woody ? perPlant('PROTEO', 1, [8, 9], 12) : perM2('PROTEO', 0.15, [8, 9], 12);
    case 'grain':
      return perM2('FECULENT', 0.2, [8, 9], 12);
    case 'seed':
      return perM2('NOIX_GRAINES', 0.1, [8, 9], 8);
    case 'root':
      return annual ? perM2('LEGUME', 1.5, [9, 10, 11], 3, 0.8) : perPlant('LEGUME', 0.5, [10, 11], 2, 0.8);
    case 'greens':
      // Fruit-légume annuel : récolte d'été, se garde peu (courges : davantage, non distingué ici).
      if (annual && parts.includes('fruit')) return perM2('LEGUME', 2, [7, 8, 9], 1, 0.85);
      if (annual) return perM2('LEGUME', 1.5, [5, 6, 7, 8, 9], 0, 0.8);
      return perPlant('LEGUME', woody ? (s === 'SHRUB' || s === 'CLIMBER' ? 0.5 : 1) : 0.5, [3, 4, 5, 6], 0, 0.8);
  }
}
