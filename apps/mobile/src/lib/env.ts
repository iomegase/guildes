/**
 * Service d'environnement : agrège les sources externes et calcule le profil du site.
 * Toutes les fonctions échouent proprement (retour undefined + message) pour un usage terrain.
 *
 * Sources :
 *  - IGN Géoplateforme (Licence Ouverte) : géocodage, altimétrie RGE ALTI, fonds de carte
 *  - IGN API Carto (Licence Ouverte) : parcelles cadastrales
 *  - Open-Meteo Historical (CC BY 4.0, gratuit en usage non commercial) : séries climatiques
 *    → à remplacer par les normales Météo-France (table climate_station) avant monétisation
 *  - SoilGrids / ISRIC (CC BY 4.0) : pH estimé (API REST en bêta, parfois indisponible)
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  correctTemperatureForAltitude,
  grid3x3Offsets,
  offsetsToLonLat,
  slopeAspect,
  summarizeDaily,
  usdaZoneFromTmin,
  type ClimateSummary,
} from '@guildes/engine';

const IGN = 'https://data.geopf.fr';
const APICARTO = 'https://apicarto.ign.fr/api';
const TIMEOUT_MS = 15000;

/** Traduit les échecs réseau en messages compréhensibles sur le terrain. */
export function httpErrorMessage(status: number): string {
  if (status === 429) return 'service saturé, réessayez dans une minute';
  if (status >= 500) return `service momentanément indisponible (erreur ${status})`;
  if (status === 404) return 'aucune donnée pour ce point';
  return `réponse inattendue du service (erreur ${status})`;
}

async function getJson<T>(url: string): Promise<T> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetch(url, { signal: ctrl.signal });
  } catch (e) {
    clearTimeout(t);
    if ((e as Error).name === 'AbortError') throw new Error('délai dépassé (réseau lent ?)');
    throw new Error('pas de connexion au service (réseau ?)');
  }
  try {
    if (!res.ok) throw new Error(httpErrorMessage(res.status));
    return (await res.json()) as T;
  } finally {
    clearTimeout(t);
  }
}

// Cache local : évite de retélécharger ~100 Ko de séries climatiques pour un point déjà analysé.
const CLIMATE_CACHE_PREFIX = 'climate-cache-v1:';

async function cacheGet<T>(key: string): Promise<T | undefined> {
  try {
    const raw = await AsyncStorage.getItem(CLIMATE_CACHE_PREFIX + key);
    return raw ? (JSON.parse(raw) as T) : undefined;
  } catch {
    return undefined;
  }
}

async function cacheSet(key: string, value: unknown): Promise<void> {
  try {
    await AsyncStorage.setItem(CLIMATE_CACHE_PREFIX + key, JSON.stringify(value));
  } catch {
    // Stockage plein ou indisponible : le cache est facultatif.
  }
}

// ---------------- Géocodage ----------------
export interface GeocodeResult {
  label: string;
  lon: number;
  lat: number;
  citycode?: string;
}

export async function geocode(q: string): Promise<GeocodeResult[]> {
  type FC = { features: { geometry: { coordinates: [number, number] }; properties: { label: string; citycode?: string } }[] };
  const data = await getJson<FC>(`${IGN}/geocodage/search?q=${encodeURIComponent(q)}&limit=5`);
  return data.features.map((f) => ({
    label: f.properties.label,
    lon: f.geometry.coordinates[0],
    lat: f.geometry.coordinates[1],
    citycode: f.properties.citycode,
  }));
}

// ---------------- Cadastre ----------------
export interface ParcelResult {
  id: string;
  geometry: GeoJSON.MultiPolygon;
  centroid: [number, number];
  areaM2?: number;
}

export async function fetchParcel(inseeCode: string, section: string, numero: string): Promise<ParcelResult | undefined> {
  type FC = { features: { id?: string; geometry: GeoJSON.MultiPolygon; properties: { idu?: string; contenance?: number } }[] };
  const url = `${APICARTO}/cadastre/parcelle?code_insee=${inseeCode}&section=${section.toUpperCase().padStart(2, '0')}&numero=${numero.padStart(4, '0')}`;
  const data = await getJson<FC>(url);
  const f = data.features[0];
  if (!f) return undefined;
  return { id: f.properties.idu ?? f.id ?? `${inseeCode}-${section}-${numero}`, geometry: f.geometry, centroid: centroid(f.geometry), areaM2: f.properties.contenance };
}

function centroid(g: GeoJSON.MultiPolygon): [number, number] {
  let x = 0;
  let y = 0;
  let n = 0;
  for (const poly of g.coordinates)
    for (const [lon, lat] of poly[0]) {
      x += lon;
      y += lat;
      n++;
    }
  return [x / n, y / n];
}

// ---------------- Altitude, pente, exposition ----------------
export interface Terrain {
  altitude: number;
  slopeDeg: number;
  aspectDeg: number | null;
}

/** Une seule requête multi-points (grille 3×3 de 10 m) au RGE ALTI. */
export async function fetchTerrain(lon: number, lat: number, cell = 10): Promise<Terrain> {
  const pts = offsetsToLonLat(lon, lat, grid3x3Offsets(cell));
  const lons = pts.map((p) => p.lon.toFixed(7)).join('|');
  const lats = pts.map((p) => p.lat.toFixed(7)).join('|');
  const data = await getJson<{ elevations: number[] }>(
    `${IGN}/altimetrie/1.0/calcul/alti/rest/elevation.json?lon=${lons}&lat=${lats}&resource=ign_rge_alti_wld&zonly=true`,
  );
  const z = data.elevations;
  if (!z || z.length !== 9 || z.some((v) => v < -1000)) throw new Error('Altitude indisponible');
  return { altitude: Math.round(z[4]), ...slopeAspect(z, cell) };
}

// ---------------- Climat ----------------
export async function fetchClimate(lon: number, lat: number, siteAltitude?: number): Promise<ClimateSummary> {
  const end = new Date().getFullYear() - 1;
  const start = end - 9;
  // Maille ~1 km (la grille du modèle fait ~10 km) ; l'altitude entre dans la clé car elle corrige les températures.
  const key = `${lat.toFixed(2)},${lon.toFixed(2)},${siteAltitude != null ? Math.round(siteAltitude / 10) * 10 : 'na'},${end}`;
  const cached = await cacheGet<ClimateSummary>(key);
  if (cached) return cached;
  const summary = await downloadClimate(lon, lat, start, end, siteAltitude);
  await cacheSet(key, summary);
  return summary;
}

async function downloadClimate(lon: number, lat: number, start: number, end: number, siteAltitude?: number): Promise<ClimateSummary> {
  type R = { elevation: number; daily: { time: string[]; temperature_2m_min: number[]; temperature_2m_max: number[]; precipitation_sum: number[] } };
  const r = await getJson<R>(
    `https://archive-api.open-meteo.com/v1/archive?latitude=${lat}&longitude=${lon}&start_date=${start}-01-01&end_date=${end}-12-31&daily=temperature_2m_min,temperature_2m_max,precipitation_sum&timezone=Europe%2FParis`,
  );
  // Correction d'altitude : la grille du modèle n'est pas à l'altitude exacte du terrain.
  const fix = (t: number) => (siteAltitude != null ? correctTemperatureForAltitude(t, r.elevation, siteAltitude) : t);
  const days = r.daily.time.map((date, i) => ({
    date,
    tmin: fix(r.daily.temperature_2m_min[i]),
    tmax: fix(r.daily.temperature_2m_max[i]),
    precip: r.daily.precipitation_sum[i],
  }));
  return summarizeDaily(days);
}

// ---------------- Sol (estimation) ----------------
export async function fetchSoilEstimate(lon: number, lat: number): Promise<{ ph?: number; source: string }> {
  type R = { properties: { layers: { name: string; depths: { label: string; values: { mean: number | null } }[] }[] } };
  const r = await getJson<R>(
    `https://rest.isric.org/soilgrids/v2.0/properties/query?lon=${lon}&lat=${lat}&property=phh2o&depth=0-5cm&depth=5-15cm&value=mean`,
  );
  const vals = r.properties.layers[0]?.depths.map((d) => d.values.mean).filter((v): v is number => v != null) ?? [];
  if (!vals.length) return { source: 'soilgrids' };
  // SoilGrids : pH × 10
  return { ph: Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 100, source: 'soilgrids' };
}

// ---------------- Profil complet ----------------
export interface SiteProfile {
  lon: number;
  lat: number;
  altitude?: number;
  altitudeSource?: 'ign' | 'manual';
  slopeDeg?: number;
  aspectDeg?: number | null;
  climate?: ClimateSummary;
  usdaZone?: number;
  errors: string[];
  computedAt: string;
}

export async function computeSiteProfile(lon: number, lat: number): Promise<SiteProfile> {
  const errors: string[] = [];
  const profile: SiteProfile = { lon, lat, errors, computedAt: new Date().toISOString() };
  try {
    const t = await fetchTerrain(lon, lat);
    Object.assign(profile, t, { altitudeSource: 'ign' });
  } catch (e) {
    errors.push(`Altitude/pente : ${(e as Error).message}`);
  }
  try {
    profile.climate = await fetchClimate(lon, lat, profile.altitude);
    profile.usdaZone = profile.climate.usdaZone;
  } catch (e) {
    errors.push(`Climat : ${(e as Error).message}`);
  }
  return profile;
}

export function recomputeZone(climate: ClimateSummary, oldAlt: number, newAlt: number): number {
  return usdaZoneFromTmin(correctTemperatureForAltitude(climate.meanAnnualExtremeMin, oldAlt, newAlt));
}

// ---------------- Fonds de carte IGN ----------------
const wmts = (layer: string, format: string, style = 'normal') =>
  `${IGN}/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=${layer}&STYLE=${style}&TILEMATRIXSET=PM&FORMAT=${format}&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}`;

export const IGN_ATTRIBUTION = '© IGN – Géoplateforme';

export const IGN_STYLE = {
  version: 8 as const,
  sources: {
    ortho: { type: 'raster' as const, tiles: [wmts('ORTHOIMAGERY.ORTHOPHOTOS', 'image/jpeg')], tileSize: 256, maxzoom: 19, attribution: IGN_ATTRIBUTION },
    cadastre: { type: 'raster' as const, tiles: [wmts('CADASTRALPARCELS.PARCELLAIRE_EXPRESS', 'image/png', 'PCI vecteur')], tileSize: 256, minzoom: 14, maxzoom: 19 },
  },
  layers: [
    { id: 'ortho', type: 'raster' as const, source: 'ortho' },
    { id: 'cadastre', type: 'raster' as const, source: 'cadastre', minzoom: 15 },
  ],
};
