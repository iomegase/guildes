/**
 * GBIF — identifiant taxonomique et présence locale des espèces de la base.
 * Usage : npx tsx scripts/importers/gbif.ts --lat 45.40 --lon 2.57 --radius 20
 * Sortie : packages/data/imports/gbif-presence.json
 *   { [plantId]: { gbifKey, observationsNearby, observationsFrance } }
 * API publique (sans clé). Les occurrences ont des licences par jeu de données (CC0 / CC BY / CC BY-NC) :
 * on n'exploite ici que des comptages, pas les observations elles-mêmes.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PLANTS } from '../../packages/data/src';

const API = 'https://api.gbif.org/v1';
const num = (k: string, d?: number) => {
  const i = process.argv.indexOf(`--${k}`);
  const v = i > 0 ? Number(process.argv[i + 1]) : d;
  if (v == null || !Number.isFinite(v)) throw new Error(`--${k} requis`);
  return v;
};

/** Polygone WKT (carré) autour d'un point, rayon en km. */
function square(lat: number, lon: number, km: number): string {
  const dLat = km / 111.32;
  const dLon = km / (111.32 * Math.cos((lat * Math.PI) / 180));
  const [a, b, c, d] = [lon - dLon, lat - dLat, lon + dLon, lat + dLat].map((x) => x.toFixed(4));
  return `POLYGON((${a} ${b},${c} ${b},${c} ${d},${a} ${d},${a} ${b}))`;
}

async function get<T>(url: string): Promise<T> {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`HTTP ${r.status} ${url}`);
  return (await r.json()) as T;
}

async function main() {
  const lat = num('lat');
  const lon = num('lon');
  const radius = num('radius', 20);
  const geom = encodeURIComponent(square(lat, lon, radius));
  const out: Record<string, { gbifKey?: number; observationsNearby: number; observationsFrance: number }> = {};
  for (const p of PLANTS) {
    const name = p.latin.split(' ').slice(0, 2).join(' ');
    try {
      const m = await get<{ usageKey?: number; matchType: string }>(`${API}/species/match?name=${encodeURIComponent(name)}&kingdom=Plantae`);
      if (!m.usageKey || m.matchType === 'NONE') continue;
      const near = await get<{ count: number }>(`${API}/occurrence/search?taxonKey=${m.usageKey}&geometry=${geom}&limit=0`);
      const fr = await get<{ count: number }>(`${API}/occurrence/search?taxonKey=${m.usageKey}&country=FR&limit=0`);
      out[p.id] = { gbifKey: m.usageKey, observationsNearby: near.count, observationsFrance: fr.count };
      process.stdout.write('.');
      await new Promise((r) => setTimeout(r, 150));
    } catch (e) {
      console.warn(`\n${p.id} : ${(e as Error).message}`);
    }
  }
  const dir = resolve(__dirname, '../../packages/data/imports');
  mkdirSync(dir, { recursive: true });
  writeFileSync(resolve(dir, 'gbif-presence.json'), JSON.stringify({ lat, lon, radiusKm: radius, importedAt: new Date().toISOString(), items: out }, null, 1));
  console.log(`\n${Object.keys(out).length} espèces renseignées`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
