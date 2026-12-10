import { careSystems, type BodySystem, type CareData } from '@guildes/engine';
import pharma from '../../assets/data/pharmacopeia.json';

// Pharmacopées embarquées (Dr. Duke USDA, TCM-MKG, monographies EMA). Mise à jour : `npm run build:data`.
export const CARE = new Map(Object.entries((pharma as unknown as { care: Record<string, CareData> }).care));

/** Besoins de soin couverts par un ensemble de plantes (parmi ceux visés, ou tous). */
export function careCovered(ids: string[], needs: BodySystem[] = []): BodySystem[] {
  const out = new Set<BodySystem>();
  for (const id of ids) {
    const c = CARE.get(id);
    if (c) for (const s of careSystems(c).keys()) if (!needs.length || needs.includes(s)) out.add(s);
  }
  return [...out];
}
