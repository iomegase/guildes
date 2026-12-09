/**
 * Permapeople — environ 9 000 fiches permaculture (API, clé gratuite pour un usage non commercial).
 * Usage : npx tsx scripts/importers/permapeople.ts [--refresh] [--fetch-only]
 *   Clé dans le fichier .env de la racine (jamais versionné) : PERMAPEOPLE_KEY_ID, PERMAPEOPLE_KEY_SECRET.
 *   Les réponses sont mises en cache dans packages/data/imports/permapeople/ (--refresh pour retélécharger).
 * Noms français : Wikidata (CC0), par nom latin, mis en cache aussi.
 * Licence des données : CC BY-SA 4.0, attribution « Permapeople.org » obligatoire.
 * Conversion des fiches : permapeople-lib.ts (testée).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { writeOverlay } from './common';
import { binomial } from '../../packages/data/src/merge';
import { photoOf, toRecord, type PPPlant } from './permapeople-lib';

const API = 'https://permapeople.org/api';
const CACHE = resolve(__dirname, '../../packages/data/imports/permapeople');
/** Télécharge toutes les fiches (pagination par curseur last_id), avec cache local : un 2e lancement ne refait pas les appels. */
async function fetchAll(): Promise<PPPlant[]> {
  const cache = resolve(CACHE, 'raw.json');
  if (existsSync(cache) && !process.argv.includes('--refresh')) return JSON.parse(readFileSync(cache, 'utf8'));
  loadEnv();
  const id = process.env.PERMAPEOPLE_KEY_ID;
  const secret = process.env.PERMAPEOPLE_KEY_SECRET;
  if (!id || !secret) throw new Error('PERMAPEOPLE_KEY_ID et PERMAPEOPLE_KEY_SECRET requis (fichier .env à la racine)');
  const out: PPPlant[] = [];
  let lastId = 0;
  for (let page = 1; ; page++) {
    let body: { plants: PPPlant[]; pagination: { has_more: boolean; last_id: number; total: number } } | undefined;
    for (let attempt = 1; !body; attempt++) {
      const res = await fetch(`${API}/plants?last_id=${lastId}`, { headers: { 'x-permapeople-key-id': id, 'x-permapeople-key-secret': secret } }).catch(() => undefined);
      if (res?.ok) body = await res.json();
      else if (attempt >= 5) throw new Error(`HTTP ${res?.status ?? 'réseau'} (page ${page})`);
      else await new Promise((r) => setTimeout(r, 2000 * attempt));
    }
    out.push(...body.plants);
    process.stdout.write(`\r${out.length}/${body.pagination.total} fiches`);
    if (!body.pagination.has_more || !body.plants.length) break;
    lastId = body.pagination.last_id;
    await new Promise((r) => setTimeout(r, 300)); // respect de l'API
  }
  console.log();
  mkdirSync(dirname(cache), { recursive: true });
  writeFileSync(cache, JSON.stringify(out));
  return out;
}

/** Lit le fichier .env de la racine (sans dépendance) : la clé n'est jamais versionnée. */
function loadEnv() {
  const f = resolve(__dirname, '../../.env');
  if (!existsSync(f)) return;
  for (const line of readFileSync(f, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
}

/**
 * Noms français par nom latin (Wikidata : libellé français s'il diffère du nom latin, sinon nom vernaculaire P1843).
 * Requêtes SPARQL par lots de 150, cache local : seuls les noms jamais demandés sont interrogés.
 */
async function frenchNames(latins: string[]): Promise<Record<string, string | null>> {
  const path = resolve(CACHE, 'fr-names.json');
  const cache: Record<string, string | null> = existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : {};
  const todo = [...new Set(latins)].filter((l) => !(l in cache));
  for (let i = 0; i < todo.length; i += 150) {
    const batch = todo.slice(i, i + 150);
    const values = batch.map((l) => JSON.stringify(l)).join(' ');
    const query = `SELECT ?name ?label ?common WHERE { VALUES ?name { ${values} } ?item wdt:P225 ?name .
      OPTIONAL { ?item rdfs:label ?label FILTER(lang(?label) = "fr") }
      OPTIONAL { ?item wdt:P1843 ?common FILTER(lang(?common) = "fr") } }`;
    let rows: { name: { value: string }; label?: { value: string }; common?: { value: string } }[] | undefined;
    for (let attempt = 1; !rows; attempt++) {
      const res = await fetch('https://query.wikidata.org/sparql', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/sparql-results+json', 'User-Agent': 'GuildesApp-importer/0.6' },
        body: new URLSearchParams({ query }),
      }).catch(() => undefined);
      if (res?.ok) rows = ((await res.json()) as { results: { bindings: typeof rows } }).results.bindings;
      else if (attempt >= 4) throw new Error(`Wikidata HTTP ${res?.status ?? 'réseau'}`);
      else await new Promise((r) => setTimeout(r, 5000 * attempt));
    }
    for (const l of batch) cache[l] = null;
    for (const r of rows!) {
      const latin = r.name.value;
      const label = r.label?.value;
      const pick = label && label.toLowerCase() !== latin.toLowerCase() ? label : r.common?.value;
      if (pick && !cache[latin]) cache[latin] = pick.charAt(0).toUpperCase() + pick.slice(1);
    }
    process.stdout.write(`\rnoms français : ${Math.min(i + 150, todo.length)}/${todo.length}`);
    mkdirSync(CACHE, { recursive: true });
    writeFileSync(path, JSON.stringify(cache));
    await new Promise((r) => setTimeout(r, 1000)); // service partagé : on reste discret
  }
  if (todo.length) console.log();
  return cache;
}

async function main() {
  const plants = await fetchAll();
  if (process.argv.includes('--fetch-only')) return;
  const latins = plants.filter((p) => p.type !== 'Variety' && p.scientific_name).map((p) => p.scientific_name!.trim());
  const fr = await frenchNames(latins);
  // Sans nom français connu : le nom latin (compris des pépiniéristes), plutôt que le nom anglais.
  const records = plants.map((p) => toRecord(p, p.scientific_name ? (fr[p.scientific_name.trim()] ?? p.scientific_name.trim()) : undefined)).filter((r) => !!r);
  const named = records.filter((r) => fr[r.latin]).length;
  console.log(`${records.length} fiches retenues sur ${plants.length} (${named} avec nom français) · ${new Set(records.map((r) => binomial(r.latin))).size} espèces distinctes`);
  writeOverlay({ source: 'permapeople', licence: 'CC BY-SA 4.0 (Permapeople.org)', importedAt: new Date().toISOString(), records });

  // Photos : utilisées par build:data pour les plantes sans photo Wikimedia (dont l'auteur est connu, donc prioritaire).
  const photos: Record<string, { url: string; pageUrl: string }> = {};
  for (const p of plants) {
    const ph = p.scientific_name && photoOf(p);
    if (ph && !photos[binomial(p.scientific_name!)]) photos[binomial(p.scientific_name!)] = ph;
  }
  // Parties comestibles : build:data en tire un rendement estimé (packages/data/src/food-estimate.ts).
  const parts: Record<string, string[]> = {};
  for (const p of plants) {
    if (p.type === 'Variety' || !p.scientific_name) continue;
    const v = p.data?.find((x) => x.key === 'Edible parts')?.value;
    const key = binomial(p.scientific_name);
    if (v && !parts[key]) parts[key] = v.split(',').map((x) => x.trim().toLowerCase()).filter(Boolean);
  }
  writeFileSync(resolve(CACHE, '../permapeople-food.json'), JSON.stringify({ importedAt: new Date().toISOString(), items: parts }));
  console.log(`${Object.keys(parts).length} plantes avec parties comestibles → permapeople-food.json`);
  const photosPath = resolve(CACHE, '../permapeople-photos.json');
  writeFileSync(photosPath, JSON.stringify({ importedAt: new Date().toISOString(), licence: 'CC BY-SA 4.0 (Permapeople.org)', items: photos }));
  console.log(`${Object.keys(photos).length} photos Permapeople → ${photosPath}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
