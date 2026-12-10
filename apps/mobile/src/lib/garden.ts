import { useEffect, useMemo } from 'react';
import { bestGuildFor, cropAffinity, type GardenComposition } from '@guildes/engine';
import { RELATIONS } from './data';
import { useApp, type SavedGuild } from './store';

const memberIds = (g: SavedGuild) => g.members.map((m) => m.plantId);

/** Composition du jardin : plantes des guildes, potagers des guildes, potager hors guilde. */
export function gardenOf(guilds: SavedGuild[], orphanBeds: { plantId: string; areaM2: number }[]): GardenComposition {
  const counts = new Map<string, number>();
  for (const g of guilds) for (const m of g.members) counts.set(m.plantId, (counts.get(m.plantId) ?? 0) + 1);
  const beds = [...guilds.flatMap((g) => g.beds ?? []), ...orphanBeds].map((b) => ({ plantId: b.plantId, areaM2: b.areaM2 }));
  return { plants: [...counts].map(([plantId, count]) => ({ plantId, count })), beds };
}

/** La guilde où une culture sera le mieux associée. */
export function bestGuildForCrop(plantId: string, guilds: SavedGuild[]): SavedGuild | undefined {
  const id = bestGuildFor(RELATIONS, plantId, guilds.map((g) => ({ id: g.id, memberIds: memberIds(g) })));
  return guilds.find((g) => g.id === id);
}

/** Partenaires d'une culture dans sa guilde. */
export function cropPartners(plantId: string, g: SavedGuild) {
  return cropAffinity(RELATIONS, plantId, memberIds(g)).partners;
}

/** Ajoute une culture au potager de la guilde la mieux associée (ou au potager hors guilde s'il n'y a pas de guilde). */
export function useAddCrop() {
  const { guilds, addGuildBed, beds, addBed, updateBed } = useApp();
  return (plantId: string, areaM2 = 10): SavedGuild | undefined => {
    const g = bestGuildForCrop(plantId, guilds);
    if (g) {
      addGuildBed(g.id, plantId, areaM2);
      return g;
    }
    const ex = beds.find((b) => b.plantId === plantId);
    if (ex) updateBed(ex.id, ex.areaM2 + areaM2);
    else addBed({ plantId, areaM2 });
    return undefined;
  };
}

/** Dès qu'une guilde existe, les cultures du potager hors guilde rejoignent la guilde où elles sont le mieux associées. */
export function useAttachOrphanBeds() {
  const { guilds, beds, attachBeds } = useApp();
  const assign = useMemo(() => {
    if (!guilds.length || !beds.length) return undefined;
    return Object.fromEntries(beds.map((b) => [b.id, bestGuildForCrop(b.plantId, guilds)!.id]));
  }, [guilds, beds]);
  useEffect(() => {
    if (assign) attachBeds(assign);
  }, [assign]);
}
