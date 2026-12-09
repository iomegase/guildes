/**
 * Climat à partir des normales Météo-France 1991-2020 (fiches climatologiques des stations), sans réseau.
 *
 * Les fiches donnent les moyennes mensuelles et le nombre moyen de jours avec Tn ≤ 0, ≤ −5 et ≤ −10 °C,
 * mais pas la moyenne des minimales absolues annuelles qui définit la zone USDA. On l'estime par un modèle
 * « queue froide » : le nombre de jours sous une température t suit N(t) = 365 · Φ(a + b·t) (Φ : loi normale),
 * ajusté sur les trois comptages ; la minimale annuelle moyenne est la température où N(t) = 1,5 jour.
 * Calibré sur 89 stations (Cantal, Ariège, Bouches-du-Rhône, Finistère, Bas-Rhin, Hautes-Alpes) dont la
 * minimale annuelle réelle est connue : erreur moyenne 0,5 °C hors échantillon, au plus ~3 °C en haute montagne.
 */
import { LAPSE_RATE, usdaZoneFromTmin, type ClimateSummary } from './climate';

export interface ClimateStation {
  id: string;
  name: string;
  lat: number;
  lon: number;
  /** Altitude de la station (m). */
  alt: number;
  /** Normales mensuelles 1991-2020 (12 valeurs). */
  rain: number[];
  tmin: number[];
  tmax: number[];
  /** Nombre moyen de jours par an avec Tn ≤ 0 °C, ≤ −5 °C, ≤ −10 °C. */
  frost: number;
  below5: number;
  below10: number;
}

const DAYS = 365;
/** Nombre de jours par an sous la minimale annuelle moyenne (calibré). */
const EXTREME_DAYS = 1.5;
/** Pente type de la queue froide quand un seul comptage est disponible (climats doux, calibrée). */
const DEFAULT_SLOPE = 0.228;
/** Seuil sous lequel un comptage est trop faible pour être utilisé. */
const MIN_COUNT = 0.05;

// ---------------------------------------------------------------- Loi normale

/** Fonction de répartition de la loi normale centrée réduite (Abramowitz-Stegun 7.1.26, erreur < 1,5e-7). */
export function normCdf(z: number): number {
  const t = 1 / (1 + 0.3275911 * Math.abs(z) / Math.SQRT2);
  const y = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-(z * z) / 2);
  return z >= 0 ? (1 + y) / 2 : (1 - y) / 2;
}

/** Inverse de la fonction de répartition (algorithme d'Acklam, erreur relative < 1,2e-9). */
export function normInv(p: number): number {
  const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239];
  const b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572];
  const c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
  const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
  const lo = 0.02425;
  if (p < lo) {
    const q = Math.sqrt(-2 * Math.log(p));
    return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  }
  if (p > 1 - lo) return -normInv(1 - p);
  const q = p - 0.5;
  const r = q * q;
  return ((((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q) / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
}

// ---------------------------------------------------------------- Queue froide

export interface ColdTail {
  a: number;
  b: number;
}

/** Ajuste N(t) = 365 · Φ(a + b·t) sur les comptages de jours ≤ 0, ≤ −5, ≤ −10 °C. */
export function coldTail(frost: number, below5: number, below10: number): ColdTail | undefined {
  const pts = ([[0, frost], [-5, below5], [-10, below10]] as const)
    .filter(([, n]) => n >= MIN_COUNT)
    .map(([t, n]) => [t, normInv(Math.min(n, DAYS - 0.5) / DAYS)] as const);
  if (!pts.length) return undefined;
  if (pts.length === 1) {
    const [t, z] = pts[0];
    return { a: z - DEFAULT_SLOPE * t, b: DEFAULT_SLOPE };
  }
  const mt = pts.reduce((s, p) => s + p[0], 0) / pts.length;
  const mz = pts.reduce((s, p) => s + p[1], 0) / pts.length;
  const b = pts.reduce((s, [t, z]) => s + (t - mt) * (z - mz), 0) / pts.reduce((s, [t]) => s + (t - mt) ** 2, 0);
  return b > 0 ? { a: mz - b * mt, b } : undefined;
}

/** Nombre moyen de jours par an avec Tn ≤ t. */
export function daysBelow(tail: ColdTail, t: number): number {
  return DAYS * normCdf(tail.a + tail.b * t);
}

function extremeFromTail(tail: ColdTail): number {
  return (normInv(EXTREME_DAYS / DAYS) - tail.a) / tail.b;
}

/** Moyenne des minimales absolues annuelles (°C) estimée ; undefined sans aucun jour de gel. */
export function estimateExtremeMin(frost: number, below5: number, below10: number): number | undefined {
  const tail = coldTail(frost, below5, below10);
  return tail ? extremeFromTail(tail) : undefined;
}

// ---------------------------------------------------------------- Stations → climat du terrain

export interface StationClimate {
  summary: ClimateSummary;
  stations: { id: string; name: string; distanceKm: number; altitude: number }[];
}

function distanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const r = Math.PI / 180;
  const dLat = (lat2 - lat1) * r;
  const dLon = (lon2 - lon1) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

const round1 = (x: number) => Math.round(x * 10) / 10;

/**
 * Climat d'un terrain à partir des stations les plus représentatives : proches ET d'altitude voisine
 * (1 km de distance « vaut » 20 m de dénivelé). Températures et jours de gel corrigés à l'altitude du terrain,
 * moyenne pondérée des k meilleures stations. undefined si aucune station à moins de maxKm.
 */
export function climateFromStations(
  stations: ClimateStation[],
  lon: number,
  lat: number,
  altitude?: number,
  opts: { maxKm?: number; k?: number } = {},
): StationClimate | undefined {
  const { maxKm = 50, k = 3 } = opts;
  const ranked = stations
    .map((s) => {
      const d = distanceKm(lat, lon, s.lat, s.lon);
      return { s, d, score: d + (altitude != null ? Math.abs(altitude - s.alt) / 20 : 0) };
    })
    .filter((x) => x.d <= maxKm && coldTail(x.s.frost, x.s.below5, x.s.below10))
    .sort((a, b) => a.score - b.score)
    .slice(0, k);
  if (!ranked.length) return undefined;

  const weights = ranked.map((x) => 1 / (x.score + 1) ** 2);
  const total = weights.reduce((a, b) => a + b, 0);
  const avg = (f: (x: (typeof ranked)[number]) => number) => ranked.reduce((acc, x, i) => acc + f(x) * weights[i], 0) / total;
  // Le terrain est plus froid que la station de delta °C.
  const delta = (s: ClimateStation) => (altitude != null ? (altitude - s.alt) * LAPSE_RATE : 0);

  const monthlyRain = Array.from({ length: 12 }, (_, m) => round1(avg((x) => x.s.rain[m])));
  const monthlyTmin = Array.from({ length: 12 }, (_, m) => round1(avg((x) => x.s.tmin[m] - delta(x.s))));
  const monthlyTmax = Array.from({ length: 12 }, (_, m) => round1(avg((x) => x.s.tmax[m] - delta(x.s))));
  const monthlyTmean = monthlyTmin.map((t, i) => round1((t + monthlyTmax[i]) / 2));
  // Jours où le terrain passe sous 0 °C = jours où la station passe sous +delta.
  const frost = avg((x) => daysBelow(coldTail(x.s.frost, x.s.below5, x.s.below10)!, delta(x.s)));
  const meanAnnualExtremeMin = round1(avg((x) => extremeFromTail(coldTail(x.s.frost, x.s.below5, x.s.below10)!) - delta(x.s)));

  return {
    summary: {
      years: 30,
      annualRain: Math.round(monthlyRain.reduce((a, b) => a + b, 0)),
      monthlyRain,
      summerRain: Math.round(monthlyRain[5] + monthlyRain[6] + monthlyRain[7]),
      monthlyTmin,
      monthlyTmax,
      monthlyTmean,
      frostDaysPerYear: Math.round(frost),
      meanAnnualExtremeMin,
      usdaZone: usdaZoneFromTmin(meanAnnualExtremeMin),
      source: 'meteo-france',
    },
    stations: ranked.map((x) => ({ id: x.s.id, name: x.s.name, distanceKm: round1(x.d), altitude: x.s.alt })),
  };
}
