/**
 * Météo-France — normales climatiques 1991-2020 des 1 574 stations à fiche climatologique (Licence Ouverte Etalab).
 * Source : data.gouv.fr, jeu « Fiches climatologiques » (liste des stations + une fiche « .data » par station).
 *
 * Usage : npx tsx scripts/importers/meteofrance.ts
 *   - télécharge la liste et les fiches (~10 Mo, une seule fois : gardées dans packages/data/imports/meteofrance/) ;
 *   - écrit apps/mobile/assets/data/climate-stations.json (embarqué dans l'app : climat hors-ligne)
 *     et supabase/climate_stations.sql.
 * Le climat d'un terrain est ensuite calculé par l'app (packages/engine/src/stations.ts).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { coldTail, type ClimateStation } from '@guildes/engine';
import { parseFiche } from './meteofrance-lib';
import { HttpError, withRetry } from './photos-lib';

const BASE = 'https://meteofrance.s3.sbg.io.cloud.ovh.net/data/synchro_ftp/REF_STATION';
const CACHE = resolve(__dirname, '../../packages/data/imports/meteofrance');
const OUT_APP = resolve(__dirname, '../../apps/mobile/assets/data/climate-stations.json');
const OUT_SQL = resolve(__dirname, '../../supabase/climate_stations.sql');
const UA = 'GuildesApp-importer/0.6 (normales climatiques pour une app de guildes permacoles)';
const CONCURRENCY = 8;

async function download(url: string, file: string): Promise<string> {
  if (existsSync(file)) return readFileSync(file, 'utf8');
  const text = await withRetry(async () => {
    const r = await fetch(url, { headers: { 'User-Agent': UA } });
    if (!r.ok) throw new HttpError(r.status, url);
    return r.text();
  });
  writeFileSync(file, text);
  return text;
}

type Feature = { properties: { num: string; nom: string }; geometry: { coordinates: [number, number] } };

async function main() {
  mkdirSync(CACHE, { recursive: true });
  const list = JSON.parse(await download(`${BASE}/liste_fiches_clim.geojson`, resolve(CACHE, 'liste_fiches_clim.geojson'))) as { features: Feature[] };
  const features = list.features;
  console.log(`${features.length} stations à fiche climatologique`);

  const stations: ClimateStation[] = [];
  let failed = 0;
  let incomplete = 0;
  let done = 0;
  const queue = [...features];
  await Promise.all(
    Array.from({ length: CONCURRENCY }, async () => {
      for (let f = queue.shift(); f; f = queue.shift()) {
        const id = f.properties.num;
        try {
          const text = await download(`${BASE}/FICHECLIM_${id}.data`, resolve(CACHE, `${id}.data`));
          const p = parseFiche(text);
          const [lon, lat] = f.geometry.coordinates;
          // Stations sans températures complètes, ou sans aucun jour de gel (outre-mer) : inutiles pour la rusticité.
          if (!p || !coldTail(p.frost, p.below5, p.below10)) incomplete++;
          else stations.push({ ...p, id, name: p.name || f.properties.nom, lat: round(lat, 4), lon: round(lon, 4) });
        } catch (e) {
          failed++;
          console.warn(`\n${id} : ${(e as Error).message}`);
        }
        if (++done % 100 === 0) process.stdout.write(`${done} `);
      }
    }),
  );
  stations.sort((a, b) => a.id.localeCompare(b.id));

  writeFileSync(OUT_APP, JSON.stringify({ source: 'Météo-France, fiches climatologiques 1991-2020 (Licence Ouverte Etalab)', importedAt: new Date().toISOString(), stations }));
  const q = (s: string) => `'${s.replace(/'/g, "''")}'`;
  const sql = ['-- Généré par scripts/importers/meteofrance.ts — ne pas éditer à la main', 'begin;'];
  for (const s of stations) {
    const normals = { monthlyRain: s.rain, monthlyTmin: s.tmin, monthlyTmax: s.tmax, frostDays: s.frost, below5Days: s.below5, below10Days: s.below10 };
    sql.push(
      `insert into climate_station (id, name, geom, altitude, normals) values (${q(s.id)}, ${q(s.name)}, st_setsrid(st_makepoint(${s.lon}, ${s.lat}), 4326), ${Math.round(s.alt)}, ${q(JSON.stringify(normals))}::jsonb) on conflict (id) do update set name = excluded.name, geom = excluded.geom, altitude = excluded.altitude, normals = excluded.normals;`,
    );
  }
  sql.push('commit;');
  writeFileSync(OUT_SQL, sql.join('\n') + '\n');
  console.log(`\n${stations.length} stations retenues · ${incomplete} incomplètes ou sans gel · ${failed} en échec`);
  console.log(`→ ${OUT_APP}\n→ ${OUT_SQL}`);
}

const round = (x: number, d: number) => Math.round(x * 10 ** d) / 10 ** d;

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
