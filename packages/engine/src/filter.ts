import { reliefLightIndex } from './terrain';
import {
  DEFAULT_FILTERS,
  FilterOptions,
  MatchResult,
  Plant,
  Reason,
  SiteConditions,
  STRATA,
  Stratum,
} from './types';

const PH_TOLERANCE = 0.3;

/** Indice d'eau disponible du site, sur l'échelle 1-5 des besoins plantes. */
export function siteWaterIndex(site: SiteConditions): number | undefined {
  if (site.annualRain == null) return undefined;
  const r = site.annualRain;
  let idx = r < 500 ? 1 : r < 700 ? 2 : r < 900 ? 3 : r < 1200 ? 4 : 5;
  // Été sec : on retire un cran.
  if (site.summerRain != null && site.summerRain < 120) idx -= 1;
  idx += site.humidityModifier ?? 0;
  idx += site.hydromorphy ?? 0;
  return Math.max(1, Math.min(5, idx));
}

export function evaluatePlant(
  plant: Plant,
  site: SiteConditions,
  opts: FilterOptions = DEFAULT_FILTERS,
): MatchResult {
  const reasons: Reason[] = [];
  let score = 100;

  // pH
  if (opts.usePh && site.ph != null) {
    if (site.ph < plant.phMin - PH_TOLERANCE) {
      reasons.push({
        code: 'PH_LOW',
        severity: 'exclude',
        message: `pH trop acide (${site.ph} < ${plant.phMin})`,
      });
    } else if (site.ph > plant.phMax + PH_TOLERANCE) {
      reasons.push({
        code: 'PH_HIGH',
        severity: 'exclude',
        message: `pH trop basique (${site.ph} > ${plant.phMax})`,
      });
    } else if (site.ph < plant.phMin || site.ph > plant.phMax) {
      score -= 15;
      reasons.push({
        code: 'PH_EDGE',
        severity: 'warn',
        message: `pH en limite (${plant.phMin}–${plant.phMax} conseillé)`,
      });
    }
  }

  // Rusticité
  if (opts.useClimate && site.usdaZone != null && plant.lifecycle === 'PERENNIAL') {
    if (site.usdaZone < plant.usdaMin) {
      reasons.push({
        code: 'TOO_COLD',
        severity: 'exclude',
        message: `Pas assez rustique (zone ${site.usdaZone} < zone ${plant.usdaMin} requise)`,
      });
    } else if (site.usdaZone < plant.usdaMin + 1) {
      score -= 10;
      reasons.push({
        code: 'COLD_EDGE',
        severity: 'warn',
        message: 'Rusticité en limite : protéger les jeunes plants',
      });
    }
  }

  // Altitude
  if (opts.useAltitude && site.altitude != null && plant.altMax != null && site.altitude > plant.altMax) {
    reasons.push({
      code: 'TOO_HIGH',
      severity: 'exclude',
      message: `Altitude trop élevée (${Math.round(site.altitude)} m > ${plant.altMax} m)`,
    });
  }

  // Eau
  const w = opts.useWater ? siteWaterIndex(site) : undefined;
  if (w != null) {
    const deficit = plant.water - w;
    if (plant.water >= 5 && (site.hydromorphy ?? 0) === 0) {
      // Plante de bord d'eau / sol engorgé : la pluie seule ne suffit pas.
      score -= 30;
      reasons.push({ code: 'NEEDS_WET_SOIL', severity: 'warn', message: 'Demande un sol engorgé ou un bord de cours d’eau' });
    } else if (deficit >= 2) {
      score -= 30;
      reasons.push({ code: 'TOO_DRY', severity: 'warn', message: 'Trop sec : irrigation nécessaire' });
    } else if (deficit === 1) {
      score -= 10;
      reasons.push({ code: 'DRYISH', severity: 'warn', message: 'Un peu sec : paillage / arrosage d’appoint' });
    } else if (deficit <= -2 && (site.hydromorphy ?? 0) > plant.hydromorphyTolerance) {
      score -= 30;
      reasons.push({ code: 'TOO_WET', severity: 'warn', message: 'Sol trop humide pour cette plante' });
    }
  }

  // Lumière (relief)
  const light = reliefLightIndex(site.aspectDeg, site.slopeDeg);
  if (light < 0.7 && plant.light.length === 1 && plant.light[0] === 'SUN') {
    score -= 15;
    reasons.push({ code: 'LOW_LIGHT', severity: 'warn', message: 'Versant ombragé : plante de plein soleil' });
  }

  // Gel tardif : floraison précoce en altitude ou en climat froid.
  if (opts.useClimate && plant.traits?.lateFrostSensitive && ((site.altitude ?? 0) >= 500 || (site.usdaZone != null && site.usdaZone < 7))) {
    score -= 10;
    reasons.push({ code: 'LATE_FROST', severity: 'warn', message: 'Floraison précoce exposée aux gelées tardives : variété tardive, emplacement abrité' });
  }

  // Sécheresse estivale marquée et plante peu tolérante.
  if (opts.useWater && site.summerRain != null && site.summerRain < 150 && plant.traits?.droughtTolerance === 0) {
    score -= 10;
    reasons.push({ code: 'DROUGHT', severity: 'warn', message: 'Été sec et plante peu tolérante à la sécheresse' });
  }

  if (plant.traits?.toxicity) {
    reasons.push({ code: 'TOXIC', severity: 'info', message: `Précaution : ${plant.traits.toxicity}` });
  }

  if (plant.invasive) {
    reasons.push({ code: 'INVASIVE', severity: 'info', message: 'Plante envahissante : à contenir' });
  }

  const excluded = reasons.some((r) => r.severity === 'exclude');
  score = excluded ? 0 : Math.max(0, Math.min(100, score));
  const status = excluded ? 'excluded' : score < 60 ? 'warning' : 'ok';
  return { plant, score, status, reasons };
}

export function matchPlants(
  plants: Plant[],
  site: SiteConditions,
  opts: FilterOptions = DEFAULT_FILTERS,
): MatchResult[] {
  return plants.map((p) => evaluatePlant(p, site, opts));
}

/** Résultats groupés par strate principale, triés par score décroissant. */
export function matchByStratum(
  plants: Plant[],
  site: SiteConditions,
  opts: FilterOptions = DEFAULT_FILTERS,
): Record<Stratum, MatchResult[]> {
  const out = Object.fromEntries(STRATA.map((s) => [s, [] as MatchResult[]])) as Record<Stratum, MatchResult[]>;
  for (const r of matchPlants(plants, site, opts)) out[r.plant.strata[0]].push(r);
  for (const s of STRATA) {
    out[s].sort((x, y) => statusRank(x) - statusRank(y) || y.score - x.score || x.plant.common.localeCompare(y.plant.common));
  }
  return out;
}

function statusRank(r: MatchResult): number {
  return r.status === 'ok' ? 0 : r.status === 'warning' ? 1 : 2;
}
