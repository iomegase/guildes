import { useMemo } from 'react';
import { autonomyReport, FOOD_GROUPS, type FoodGroup, type GardenComposition } from '@guildes/engine';
import { FOOD_BY_ID, PLANT_BY_ID } from './data';
import { useApp } from './store';

/** Composition du jardin : plantes des guildes enregistrées + planches. */
export function useGardenComposition(): GardenComposition {
  const { guilds, beds } = useApp();
  return useMemo(() => {
    const counts = new Map<string, number>();
    for (const g of guilds) for (const m of g.members) counts.set(m.plantId, (counts.get(m.plantId) ?? 0) + 1);
    return { plants: [...counts].map(([plantId, count]) => ({ plantId, count })), beds: beds.map((b) => ({ plantId: b.plantId, areaM2: b.areaM2 })) };
  }, [guilds, beds]);
}

/** Année de référence « à maturité » : la même pour les kilos affichés et pour le ciblage des manques. */
export const MATURITY_YEAR = 10;

/**
 * Poids des groupes d'aliments pour le profil « Nourricière » : ce qui manque à l'objectif du foyer compte davantage
 * (couverture 0 % → 1,2 ; couverte → 0,2), évalué à maturité (10 ans). Sans nombre de personnes : tous les groupes à 1.
 */
export function useFoodWeights(): Partial<Record<FoodGroup, number>> | undefined {
  const { household } = useApp();
  const comp = useGardenComposition();
  return useMemo(() => {
    if (!household.people) return undefined;
    const r = autonomyReport({ comp, plants: PLANT_BY_ID, food: FOOD_BY_ID, year: MATURITY_YEAR, people: household.people, level: household.level });
    if (!r.coverage) return undefined;
    return Object.fromEntries(FOOD_GROUPS.map((g) => [g, r.coverage!.byGroup[g] >= 1 ? 0.2 : 1.2 - r.coverage!.byGroup[g]]));
  }, [comp, household]);
}
