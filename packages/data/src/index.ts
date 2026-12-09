import { RelationIndex } from '@guildes/engine';
import { BASE_PLANTS } from './plants';
import { TRAITS, withTraits } from './traits';

export const PLANTS = withTraits(BASE_PLANTS);
export { TRAITS };
import { PAIRS, RULES } from './relations';
import { FOOD } from './food';

export { PAIRS, RULES, FOOD };
export { SUPPLIERS } from './suppliers';
export { parseFoodRow } from './food';
export const FOOD_BY_ID = new Map(FOOD.map((f) => [f.plantId, f]));
export const PLANT_BY_ID = new Map(PLANTS.map((p) => [p.id, p]));
export { parsePlantRow } from './plants';

export const DATA_VERSION = '0.5.2';

let cached: RelationIndex | null = null;
export function getRelationIndex(): RelationIndex {
  if (!cached) cached = new RelationIndex(PLANTS, PAIRS, RULES);
  return cached;
}
