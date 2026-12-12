import { siteWaterIndex, type FilterOptions, type MatchResult, type Plant, type Reason, type SiteConditions } from '@guildes/engine';

/** Verdict sobre, d'après le statut du moteur. */
export function fitVerdict(r: Pick<MatchResult, 'status'>): string {
  return r.status === 'excluded' ? 'Non adaptée' : r.status === 'warning' ? 'Adaptée sous conditions' : 'Adaptée';
}

export type StatKey = 'soil' | 'climate' | 'altitude' | 'water' | 'light';
/** ok conforme · edge en limite (pénalité) · out hors plage (exclusion) · na non évalué. */
export type StatState = 'ok' | 'edge' | 'out' | 'na';

export interface FitStat {
  key: StatKey;
  label: string;
  /** Besoin de la plante. */
  need: string;
  /** Valeur du terrain (« – » si inconnue). */
  site: string;
  state: StatState;
  /** Explication du moteur pour la raison la plus grave de ce critère. */
  message?: string;
}

const CODES: Record<StatKey, Partial<Record<Reason['code'], StatState>>> = {
  soil: { PH_LOW: 'out', PH_HIGH: 'out', PH_EDGE: 'edge' },
  climate: { TOO_COLD: 'out', COLD_EDGE: 'edge', LATE_FROST: 'edge' },
  altitude: { TOO_HIGH: 'out' },
  water: { TOO_DRY: 'edge', NEEDS_WET_SOIL: 'edge', TOO_WET: 'edge', DRYISH: 'edge', DROUGHT: 'edge' },
  light: { LOW_LIGHT: 'edge' },
};
const RANK: Record<StatState, number> = { na: 0, ok: 1, edge: 2, out: 3 };
const LABEL: Record<StatKey, string> = { soil: 'Sol (pH)', climate: 'Climat', altitude: 'Altitude', water: 'Eau', light: 'Lumière' };
const LIGHT = { SUN: 'soleil', PART: 'mi-ombre', SHADE: 'ombre' } as const;
const ASPECT = ['nord', 'nord-est', 'est', 'sud-est', 'sud', 'sud-ouest', 'ouest', 'nord-ouest'];

const num = (n: number) => n.toLocaleString('fr-FR');

/** Une ligne par critère du score « Sur votre terrain » : besoin, valeur du terrain, état (mêmes règles que evaluatePlant). */
export function fitStats(
  r: Pick<MatchResult, 'reasons'>,
  plant: Pick<Plant, 'phMin' | 'phMax' | 'usdaMin' | 'lifecycle' | 'altMax' | 'water' | 'light'>,
  site: SiteConditions,
  opts: FilterOptions,
): FitStat[] {
  const w = siteWaterIndex(site);
  const rows: Record<StatKey, { need: string; site: string; on: boolean }> = {
    soil: { need: `${num(plant.phMin)} – ${num(plant.phMax)}`, site: site.ph != null ? num(site.ph) : '–', on: opts.usePh && site.ph != null },
    climate: {
      need: plant.lifecycle === 'PERENNIAL' ? `zone ${num(plant.usdaMin)} min.` : 'annuelle',
      site: site.usdaZone != null ? `zone ${num(site.usdaZone)}` : '–',
      on: opts.useClimate && site.usdaZone != null,
    },
    altitude: {
      need: plant.altMax != null ? `≤ ${num(plant.altMax)} m` : '–',
      site: site.altitude != null ? `${num(Math.round(site.altitude))} m` : '–',
      on: opts.useAltitude && site.altitude != null && plant.altMax != null,
    },
    water: { need: `${plant.water} / 5`, site: w != null ? `${w} / 5` : '–', on: opts.useWater && w != null },
    light: {
      need: plant.light.map((l) => LIGHT[l]).join(', '),
      site: site.aspectDeg != null && site.slopeDeg ? `versant ${ASPECT[Math.round(site.aspectDeg / 45) % 8]}, ${num(Math.round(site.slopeDeg))}°` : site.slopeDeg === 0 ? 'terrain plat' : '–',
      on: site.aspectDeg != null && !!site.slopeDeg,
    },
  };
  return (Object.keys(LABEL) as StatKey[]).map((key) => {
    const row = rows[key];
    let state: StatState = row.on ? 'ok' : 'na';
    let message: string | undefined;
    for (const reason of r.reasons) {
      const st = CODES[key][reason.code];
      if (st && RANK[st] > RANK[state]) {
        state = st;
        message = reason.message;
      }
    }
    return { key, label: LABEL[key], need: row.need, site: row.site, state, ...(message ? { message } : {}) };
  });
}
