import { FoodData, Plant, PlantRelation, RelationIndex, RelationRule, Supplier } from '@guildes/engine';
import bundle from '../../assets/data/plants-bundle.json';

// Base plantes embarquée (hors-ligne). Mise à jour : `npm run build:data` à la racine.
interface Bundle {
  version: string;
  plants: Plant[];
  pairs: PlantRelation[];
  rules: RelationRule[];
  food: FoodData[];
  suppliers: Supplier[];
}

const b = bundle as unknown as Bundle;

export const DATA_VERSION = b.version;
export const PLANTS: Plant[] = b.plants;
export const PLANT_BY_ID = new Map(PLANTS.map((p) => [p.id, p]));
export const RELATIONS = new RelationIndex(PLANTS, b.pairs, b.rules);
export const FOOD = b.food;
export const SUPPLIERS = b.suppliers;
export const FOOD_BY_ID = new Map(FOOD.map((f) => [f.plantId, f]));

export function searchPlants(q: string, limit = 30): Plant[] {
  const s = normalize(q);
  if (!s) return PLANTS.slice(0, limit);
  return PLANTS.filter((p) => normalize(p.common).includes(s) || normalize(p.latin).includes(s)).slice(0, limit);
}

function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');
}
