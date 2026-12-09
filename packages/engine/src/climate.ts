// Calculs climatiques simples, sans dépendance réseau.

/** Gradient thermique standard (°C par mètre). */
export const LAPSE_RATE = 0.0065;

/** Corrige une température mesurée à `fromAlt` pour l'altitude `toAlt`. */
export function correctTemperatureForAltitude(t: number, fromAlt: number, toAlt: number): number {
  return t - (toAlt - fromAlt) * LAPSE_RATE;
}

/**
 * Zone de rusticité USDA à partir de la moyenne des minimales absolues annuelles (°C).
 * Zone 1 commence à −51,1 °C ; chaque zone couvre 10 °F (5,56 °C), chaque demi-zone 2,78 °C.
 * Retourne un nombre : 7 = 7a, 7.5 = 7b.
 */
export function usdaZoneFromTmin(meanAnnualExtremeMin: number): number {
  const halfZones = Math.floor((meanAnnualExtremeMin + 51.1) / (5.5556 / 2));
  const zone = 1 + halfZones / 2;
  return Math.max(1, Math.min(13.5, zone));
}

export function formatUsdaZone(z: number): string {
  const base = Math.floor(z);
  return `${base}${z - base >= 0.5 ? 'b' : 'a'}`;
}

export interface DailyClimate {
  date: string; // YYYY-MM-DD
  tmin: number;
  tmax: number;
  precip: number;
}

export interface ClimateSummary {
  years: number;
  annualRain: number;
  monthlyRain: number[]; // 12
  summerRain: number; // juin-août
  monthlyTmin: number[];
  monthlyTmax: number[];
  monthlyTmean: number[];
  frostDaysPerYear: number;
  meanAnnualExtremeMin: number;
  usdaZone: number;
  /** Origine des données : normales Météo-France 1991-2020, ou séries Open-Meteo (réanalyse, plus douce). */
  source?: 'meteo-france' | 'open-meteo';
}

/** Agrège des séries quotidiennes (plusieurs années) en normales simplifiées. */
export function summarizeDaily(days: DailyClimate[]): ClimateSummary {
  if (days.length === 0) throw new Error('Aucune donnée climatique');
  const byYear = new Map<string, DailyClimate[]>();
  for (const d of days) {
    const y = d.date.slice(0, 4);
    if (!byYear.has(y)) byYear.set(y, []);
    byYear.get(y)!.push(d);
  }
  const years = byYear.size;
  const rainM = new Array(12).fill(0);
  const tminSum = new Array(12).fill(0);
  const tmaxSum = new Array(12).fill(0);
  const count = new Array(12).fill(0);
  let frost = 0;
  const extremes: number[] = [];
  for (const [, list] of byYear) {
    let yMin = Infinity;
    for (const d of list) {
      const m = Number(d.date.slice(5, 7)) - 1;
      if (Number.isFinite(d.precip)) rainM[m] += d.precip;
      if (Number.isFinite(d.tmin) && Number.isFinite(d.tmax)) {
        tminSum[m] += d.tmin;
        tmaxSum[m] += d.tmax;
        count[m] += 1;
        if (d.tmin < 0) frost += 1;
        if (d.tmin < yMin) yMin = d.tmin;
      }
    }
    if (Number.isFinite(yMin)) extremes.push(yMin);
  }
  const monthlyRain = rainM.map((r) => round1(r / years));
  const monthlyTmin = tminSum.map((s, i) => round1(count[i] ? s / count[i] : NaN));
  const monthlyTmax = tmaxSum.map((s, i) => round1(count[i] ? s / count[i] : NaN));
  const monthlyTmean = monthlyTmin.map((t, i) => round1((t + monthlyTmax[i]) / 2));
  const meanAnnualExtremeMin = round1(extremes.reduce((a, b) => a + b, 0) / extremes.length);
  return {
    years,
    annualRain: Math.round(monthlyRain.reduce((a, b) => a + b, 0)),
    monthlyRain,
    summerRain: Math.round(monthlyRain[5] + monthlyRain[6] + monthlyRain[7]),
    monthlyTmin,
    monthlyTmax,
    monthlyTmean,
    frostDaysPerYear: Math.round(frost / years),
    meanAnnualExtremeMin,
    usdaZone: usdaZoneFromTmin(meanAnnualExtremeMin),
  };
}

function round1(x: number): number {
  return Math.round(x * 10) / 10;
}
