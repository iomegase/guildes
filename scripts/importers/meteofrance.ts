/**
 * Météo-France — normales climatiques 1991-2020 par poste (meteo.data.gouv.fr / portail de données publiques).
 * Produit supabase/climate_stations.sql à charger après la migration.
 * Usage : npx tsx scripts/importers/meteofrance.ts --file ./downloads/normales.csv [--sep ";"]
 *
 * Le fichier attendu a une ligne par poste et par mois. Adapter COLS au fichier téléchargé.
 */
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { arg, num, readCsv } from './common';

const COLS = {
  id: 'NUM_POSTE',
  name: 'NOM_USUEL',
  lat: 'LAT',
  lon: 'LON',
  alt: 'ALTI',
  month: 'MOIS',
  rain: 'RR', // cumul mensuel moyen (mm)
  tmin: 'TN', // moyenne des minimales
  tmax: 'TX',
  frost: 'NBJTN0', // nb jours Tn < 0
  tnAbsMean: 'TNAB_MOY', // moyenne des minimales absolues (si disponible)
};

const sepIdx = process.argv.indexOf('--sep');
const rows = readCsv(arg('file'), sepIdx > 0 ? process.argv[sepIdx + 1] : ';');
type Acc = { name: string; lat: number; lon: number; alt: number; rain: number[]; tmin: number[]; tmax: number[]; frost: number; tnAbs: number[] };
const stations = new Map<string, Acc>();
for (const r of rows) {
  const id = r[COLS.id];
  const m = num(r[COLS.month]);
  if (!id || !m) continue;
  if (!stations.has(id))
    stations.set(id, { name: r[COLS.name], lat: num(r[COLS.lat])!, lon: num(r[COLS.lon])!, alt: num(r[COLS.alt]) ?? 0, rain: [], tmin: [], tmax: [], frost: 0, tnAbs: [] });
  const s = stations.get(id)!;
  s.rain[m - 1] = num(r[COLS.rain]) ?? NaN;
  s.tmin[m - 1] = num(r[COLS.tmin]) ?? NaN;
  s.tmax[m - 1] = num(r[COLS.tmax]) ?? NaN;
  s.frost += num(r[COLS.frost]) ?? 0;
  const ta = num(r[COLS.tnAbsMean]);
  if (ta != null) s.tnAbs.push(ta);
}
const q = (s: string) => `'${s.replace(/'/g, "''")}'`;
const out = ['begin;'];
for (const [id, s] of stations) {
  if (!Number.isFinite(s.lat) || !Number.isFinite(s.lon)) continue;
  // À défaut de minimale absolue, estimation : Tn moyenne du mois le plus froid − 10 °C.
  const extreme = s.tnAbs.length ? Math.min(...s.tnAbs) : Math.min(...s.tmin.filter(Number.isFinite)) - 10;
  const normals = { monthlyRain: s.rain, monthlyTmin: s.tmin, monthlyTmax: s.tmax, frostDays: s.frost, extremeMinMean: extreme };
  out.push(
    `insert into climate_station (id, name, geom, altitude, normals) values (${q(id)}, ${q(s.name)}, st_setsrid(st_makepoint(${s.lon}, ${s.lat}), 4326), ${Math.round(s.alt)}, ${q(JSON.stringify(normals))}::jsonb) on conflict (id) do update set normals = excluded.normals;`,
  );
}
out.push('commit;');
const path = resolve(__dirname, '../../supabase/climate_stations.sql');
writeFileSync(path, out.join('\n'));
console.log(`${stations.size} postes → ${path}`);
