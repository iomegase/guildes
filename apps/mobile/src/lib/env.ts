/**
 * Service d'environnement : agrège les sources externes et calcule le profil du site.
 * Toutes les fonctions échouent proprement (retour undefined + message) pour un usage terrain.
 *
 * Sources :
 *  - IGN Géoplateforme (Licence Ouverte) : géocodage, altimétrie RGE ALTI, fonds de carte
 *  - IGN API Carto (Licence Ouverte) : parcelles cadastrales
 *  - Météo-France, normales 1991-2020 des stations (Licence Ouverte) : climat, embarqué dans l'app
 *  - Open-Meteo Historical (CC BY 4.0, usage non commercial) : secours hors de France (aucune station à moins de 50 km)
 *  - SoilGrids / ISRIC (CC BY 4.0) : pH estimé (API REST en bêta, parfois indisponible)
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  climateFromStations,
  correctTemperatureForAltitude,
  grid3x3Offsets,
  offsetsToLonLat,
  slopeAspect,
  summarizeDaily,
  usdaZoneFromTmin,
  type ClimateStation,
  type ClimateSummary,
  type StationClimate,
} from '@guildes/engine';
import stationsData from '../../assets/data/climate-stations.json';

/** Normales Météo-France 1991-2020 embarquées (scripts/importers/meteofrance.ts) : climat hors-ligne en France. */
const STATIONS = stationsData.stations as ClimateStation[];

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
  /** Nature du lieu (voie, lieu-dit, adresse, commune) : distingue deux libellés identiques. */
  kind?: string;
}

const PLACE_KIND: Record<string, string> = { street: 'voie', locality: 'lieu-dit', housenumber: 'adresse', municipality: 'commune' };

export async function geocode(q: string): Promise<GeocodeResult[]> {
  type FC = { features: { geometry: { coordinates: [number, number] }; properties: { label: string; citycode?: string; type?: string } }[] };
  const data = await getJson<FC>(`${IGN}/geocodage/search?q=${encodeURIComponent(q)}&limit=5`);
  // Le service renvoie parfois deux fois le même lieu (même libellé, à quelques mètres) : un seul suffit.
  const seen = new Set<string>();
  return data.features
    .map((f) => ({
      label: f.properties.label,
      lon: f.geometry.coordinates[0],
      lat: f.geometry.coordinates[1],
      citycode: f.properties.citycode,
      kind: f.properties.type ? PLACE_KIND[f.properties.type] : undefined,
    }))
    .filter((r) => {
      const k = `${r.label}|${r.lon.toFixed(3)}|${r.lat.toFixed(3)}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
}

/** Commune et département d'un point (géocodage inverse IGN), pour nommer le terrain. */
export async function reversePlace(lon: number, lat: number): Promise<SitePlace | undefined> {
  type FC = { features: { properties: { city?: string; context?: string; citycode?: string } }[] };
  const data = await getJson<FC>(`${IGN}/geocodage/reverse?lon=${lon}&lat=${lat}&limit=1`);
  const p = data.features[0]?.properties;
  if (!p?.city) return undefined;
  // context : « 15, Cantal, Auvergne-Rhône-Alpes »
  return { city: p.city, department: p.context?.split(',')[1]?.trim(), citycode: p.citycode };
}

// ---------------- Cadastre ----------------
export interface ParcelResult {
  id: string;
  geometry: GeoJSON.MultiPolygon;
  centroid: [number, number];
  areaM2?: number;
  /** Code INSEE de la commune, section (« B ») et numéro (« 141 »), sans zéros de remplissage. */
  insee?: string;
  section?: string;
  numero?: string;
}

type ParcelFC = {
  features: { id?: string; geometry: GeoJSON.MultiPolygon; properties: { idu?: string; contenance?: number; code_insee?: string; section?: string; numero?: string } }[];
};

function toParcel(f: ParcelFC['features'][number] | undefined, fallbackId: string): ParcelResult | undefined {
  if (!f) return undefined;
  const p = f.properties;
  return {
    id: p.idu ?? f.id ?? fallbackId,
    geometry: f.geometry,
    centroid: centroid(f.geometry),
    areaM2: p.contenance,
    insee: p.code_insee,
    section: p.section?.replace(/^0+/, ''),
    numero: p.numero?.replace(/^0+/, ''),
  };
}

/** Parcelle cadastrale sous un point (absente hors cadastre ou sans réseau). */
export async function parcelAt(lon: number, lat: number): Promise<ParcelResult | undefined> {
  const geom = encodeURIComponent(JSON.stringify({ type: 'Point', coordinates: [lon, lat] }));
  const data = await getJson<ParcelFC>(`${APICARTO}/cadastre/parcelle?geom=${geom}`);
  return toParcel(data.features[0], `${lon},${lat}`);
}

export async function fetchParcel(inseeCode: string, section: string, numero: string): Promise<ParcelResult | undefined> {
  const url = `${APICARTO}/cadastre/parcelle?code_insee=${inseeCode}&section=${section.toUpperCase().padStart(2, '0')}&numero=${numero.padStart(4, '0')}`;
  const data = await getJson<ParcelFC>(url);
  return toParcel(data.features[0], `${inseeCode}-${section}-${numero}`);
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
/** Climat du terrain : normales Météo-France des stations voisines, sinon (hors de France) Open-Meteo. */
export async function fetchClimate(lon: number, lat: number, siteAltitude?: number): Promise<{ summary: ClimateSummary; stations?: StationClimate['stations'] }> {
  const local = climateFromStations(STATIONS, lon, lat, siteAltitude);
  if (local) return local;
  return { summary: { ...(await fetchOpenMeteo(lon, lat, siteAltitude)), source: 'open-meteo' } };
}

async function fetchOpenMeteo(lon: number, lat: number, siteAltitude?: number): Promise<ClimateSummary> {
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
export interface SitePlace {
  city: string;
  department?: string;
  /** Code INSEE : permet de chercher une parcelle par « section numéro » seulement. */
  citycode?: string;
}

export interface SiteProfile {
  lon: number;
  lat: number;
  /** Commune du terrain (absente hors de France ou sans réseau). */
  place?: SitePlace;
  /** Parcelle cadastrale du point (sans sa géométrie). */
  parcel?: { insee?: string; section?: string; numero?: string; areaM2?: number };
  altitude?: number;
  altitudeSource?: 'ign' | 'manual';
  slopeDeg?: number;
  aspectDeg?: number | null;
  climate?: ClimateSummary;
  /** Stations Météo-France utilisées (absent si le climat vient d'Open-Meteo). */
  climateStations?: StationClimate['stations'];
  usdaZone?: number;
  errors: string[];
  computedAt: string;
}

/** parcel : déjà trouvée par l'écran (pour la surligner), elle n'est pas redemandée ; null = pas de parcelle. */
export async function computeSiteProfile(lon: number, lat: number, parcelKnown?: ParcelResult | null): Promise<SiteProfile> {
  const errors: string[] = [];
  const profile: SiteProfile = { lon, lat, errors, computedAt: new Date().toISOString() };
  try {
    const t = await fetchTerrain(lon, lat);
    Object.assign(profile, t, { altitudeSource: 'ign' });
  } catch (e) {
    errors.push(`Altitude/pente : ${(e as Error).message}`);
  }
  // Le nom du terrain et sa parcelle sont un confort : un échec ne compte pas comme une erreur.
  const [place, parcel] = await Promise.all([reversePlace(lon, lat).catch(() => undefined), parcelKnown !== undefined ? parcelKnown ?? undefined : parcelAt(lon, lat).catch(() => undefined)]);
  profile.place = place;
  if (parcel) profile.parcel = { insee: parcel.insee, section: parcel.section, numero: parcel.numero, areaM2: parcel.areaM2 };
  try {
    const c = await fetchClimate(lon, lat, profile.altitude);
    profile.climate = c.summary;
    profile.climateStations = c.stations;
    profile.usdaZone = c.summary.usdaZone;
  } catch (e) {
    errors.push(`Climat : ${(e as Error).message}`);
  }
  return profile;
}

/** Altitude corrigée à la main : climat recalculé (stations) ou, à défaut, zone corrigée du gradient thermique. */
export function withManualAltitude(site: SiteProfile, alt: number): SiteProfile {
  const next: SiteProfile = { ...site, altitude: alt, altitudeSource: 'manual' };
  const local = site.climate?.source === 'meteo-france' ? climateFromStations(STATIONS, site.lon, site.lat, alt) : undefined;
  if (local) return { ...next, climate: local.summary, climateStations: local.stations, usdaZone: local.summary.usdaZone };
  if (site.climate && site.altitude != null)
    return { ...next, usdaZone: usdaZoneFromTmin(correctTemperatureForAltitude(site.climate.meanAnnualExtremeMin, site.altitude, alt)) };
  return next;
}

/** Ligne « source du climat » affichée sous le profil du terrain. */
export function climateSourceLabel(site: SiteProfile): string | undefined {
  if (!site.climate) return undefined;
  if (site.climate.source === 'meteo-france' && site.climateStations?.length) {
    const s = site.climateStations[0];
    const others = site.climateStations.length - 1;
    return `Climat : normales Météo-France 1991-2020 · station ${s.name} (${s.distanceKm.toLocaleString('fr-FR')} km, ${s.altitude} m)${others ? ` et ${others} autre${others > 1 ? 's' : ''}` : ''}`;
  }
  return 'Climat : estimation Open-Meteo (aucune station Météo-France à moins de 50 km), hivers probablement trop doux';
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
