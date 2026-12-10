import { describeGuild, FOOD_GROUP_LABEL_FR, gardenProduction, plantAnnualKg, type GuildProposal, type Plant } from '@guildes/engine';
import { FN_LABEL } from '@/components/FilterPanel';
import { MATURITY_YEAR } from './autonomy';
import { FOOD_BY_ID, PLANT_BY_ID, PLANTS, RELATIONS } from './data';

export interface GuildSummary {
  proposal: GuildProposal;
  /** Strates occupées (sur 7). */
  strata: number;
  positives: number;
  /** Récoltes à maturité (kg/an) et part estimée. */
  kg: number;
  estimatedKg: number;
}

/**
 * Résumé d'une guilde (enregistrée ou proposée) : même contenu partout dans l'app.
 * Les cultures de son potager comptent dans les associations, les fonctions et les récoltes (au m²).
 */
export function summarizeGuild(ids: string[], areaM2?: number, beds: { plantId: string; areaM2: number }[] = []): GuildSummary {
  const bedIds = new Set(beds.map((b) => b.plantId));
  const proposal = describeGuild({ plants: PLANTS, index: RELATIONS, areaM2 }, [...ids, ...bedIds]);
  const prod = gardenProduction(
    { plants: proposal.members.filter((m) => ids.includes(m.plant.id)).map((m) => ({ plantId: m.plant.id, count: 1 })), beds },
    PLANT_BY_ID,
    FOOD_BY_ID,
    MATURITY_YEAR,
  );
  return {
    proposal,
    strata: new Set(proposal.members.map((m) => m.plant.strata[0])).size,
    positives: proposal.associations.filter((a) => a.positive).length,
    kg: Math.round(prod.items.reduce((a, it) => a + it.kg, 0)),
    estimatedKg: Math.round(prod.items.filter((it) => FOOD_BY_ID.get(it.plantId)?.estimated).reduce((a, it) => a + it.kg, 0)),
  };
}

/** Rôle d'une plante dans la guilde : récolte, puis fonctions (fixe l'azote, mellifère…). */
export function plantRole(p: Plant): string {
  const parts: string[] = [];
  const f = FOOD_BY_ID.get(p.id);
  if (f) {
    const kg = plantAnnualKg(p, f);
    parts.push(`≈ ${kg >= 10 ? Math.round(kg) : Math.round(kg * 10) / 10} kg/an (${FOOD_GROUP_LABEL_FR[f.group].toLowerCase()}${f.estimated ? ', estimé' : ''})`);
  }
  parts.push(...p.functions.filter((fn) => fn !== 'EDIBLE').slice(0, 3).map((fn) => FN_LABEL[fn]));
  return parts.join(' · ');
}
