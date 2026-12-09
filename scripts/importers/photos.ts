/**
 * Photos des plantes — Wikidata (propriété P18 « image ») + Wikimedia Commons (licence et auteur).
 * Usage : npx tsx scripts/importers/photos.ts            (toutes les plantes)
 *         npx tsx scripts/importers/photos.ts --missing  (seulement celles sans photo)
 * Puis : npm run build:data (les photos entrent dans la base de l'app).
 * Sortie : packages/data/imports/photos.json
 *
 * Règles :
 *  - seules les licences libres compatibles avec une app sont retenues : domaine public, CC0, CC BY, CC BY-SA ;
 *  - l'auteur et la licence sont TOUJOURS conservés et affichés sous la photo (obligation des licences CC) ;
 *  - on ne télécharge pas les images : l'app affiche la miniature Commons et la met en cache.
 * Requêtes groupées (Wikidata par 40 noms, Commons par 50 fichiers) : environ 300 requêtes pour 6 000 plantes.
 * Politique Wikimedia : User-Agent identifiable ; ajoutez un contact avec PHOTOS_CONTACT=… si vous le souhaitez.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { PlantPhoto } from '@guildes/engine';
import type { Plant } from '@guildes/engine';
import { binomial } from './common';
import { creditFrom, HttpError, isAllowedLicense, wikidataNames, withRetry } from './photos-lib';

const UA = `GuildesApp-importer/0.6 (import de photos libres pour une app de guildes permacoles${process.env.PHOTOS_CONTACT ? `; ${process.env.PHOTOS_CONTACT}` : ''})`;
const OUT = resolve(__dirname, '../../packages/data/imports/photos.json');
// Cache des réponses (Wikidata et Commons) : un import interrompu reprend là où il s'était arrêté.
const CACHE_PATH = resolve(__dirname, '../../packages/data/imports/photos-cache.json');
const cache: { wd: Record<string, string[]>; commons: Record<string, PlantPhoto | null> } = existsSync(CACHE_PATH)
  ? JSON.parse(readFileSync(CACHE_PATH, 'utf8'))
  : { wd: {}, commons: {} };
const saveCache = () => writeFileSync(CACHE_PATH, JSON.stringify(cache));
// Base complète (curation + imports Permapeople…) telle que construite par `npm run build:data`.
const PLANTS: Plant[] = JSON.parse(readFileSync(resolve(__dirname, '../../apps/mobile/assets/data/plants-bundle.json'), 'utf8')).plants;

async function json<T>(url: string): Promise<T> {
  return withRetry(async () => {
    const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/sparql-results+json, application/json' } });
    const wait = Number(r.headers.get('retry-after'));
    if (!r.ok) throw new HttpError(r.status, url.slice(0, 80), Number.isFinite(wait) && wait > 0 ? wait * 1000 : undefined);
    return (await r.json()) as T;
  }, { tries: 8, baseMs: 5000 });
}

/** Binôme latin → fichiers Commons candidats (toutes les valeurs P18), et l'item pour le secours Wikipédia. */
async function wikidataImages(keys: string[]): Promise<Map<string, string[]>> {
  const nameToKey = new Map<string, string>();
  for (const k of keys) for (const n of wikidataNames(k)) nameToKey.set(n, k);
  const values = [...nameToKey.keys()].map((n) => `"${n.replace(/"/g, '')}"`).join(' ');
  const q = `SELECT ?name ?img WHERE { VALUES ?name { ${values} } ?item wdt:P225 ?name ; wdt:P18 ?img . }`;
  const r = await json<{ results: { bindings: { name: { value: string }; img: { value: string } }[] } }>(
    `https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(q)}`,
  );
  const out = new Map<string, string[]>();
  for (const b of r.results.bindings) {
    const key = nameToKey.get(b.name.value);
    if (!key) continue;
    const file = decodeURIComponent(b.img.value.split('/Special:FilePath/')[1]);
    out.set(key, [...new Set([...(out.get(key) ?? []), file])]);
  }
  return out;
}

/** Secours : image principale de l'article Wikipédia (fr puis en) de l'espèce. Binôme → fichier. */
async function wikipediaLeadImages(keys: string[]): Promise<Map<string, string[]>> {
  const nameToKey = new Map<string, string>();
  for (const k of keys) for (const n of wikidataNames(k)) nameToKey.set(n, k);
  const values = [...nameToKey.keys()].map((n) => `"${n.replace(/"/g, '')}"`).join(' ');
  const q = `SELECT ?name ?lang ?title WHERE { VALUES ?name { ${values} } ?item wdt:P225 ?name . VALUES ?lang { "fr" "en" }
    ?article schema:about ?item ; schema:isPartOf ?wiki ; schema:name ?title . FILTER(?wiki = IRI(CONCAT("https://", ?lang, ".wikipedia.org/"))) }`;
  const r = await json<{ results: { bindings: { name: { value: string }; lang: { value: string }; title: { value: string } }[] } }>(
    `https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(q)}`,
  );
  const out = new Map<string, string[]>();
  for (const lang of ['fr', 'en']) {
    const rows = r.results.bindings.filter((b) => b.lang.value === lang);
    for (const batch of chunks(rows, 50)) {
      type P = { query?: { normalized?: { from: string; to: string }[]; pages: Record<string, { title: string; pageimage?: string }> } };
      const res = await json<P>(
        `https://${lang}.wikipedia.org/w/api.php?action=query&format=json&prop=pageimages&piprop=name&titles=${encodeURIComponent(batch.map((b) => b.title.value).join('|'))}`,
      );
      const norm = new Map((res.query?.normalized ?? []).map((n) => [n.to, n.from]));
      for (const page of Object.values(res.query?.pages ?? {})) {
        if (!page.pageimage) continue;
        const title = norm.get(page.title) ?? page.title;
        const row = batch.find((b) => b.title.value === title);
        const key = row && nameToKey.get(row.name.value);
        if (key) out.set(key, [...new Set([...(out.get(key) ?? []), page.pageimage.replace(/_/g, ' ')])]);
      }
    }
  }
  return out;
}

/** Métadonnées Commons pour jusqu'à 50 fichiers en une requête. Clé : nom de fichier tel que donné. */
async function commonsInfo(files: string[]): Promise<Map<string, PlantPhoto>> {
  type Info = { thumburl: string; descriptionurl: string; user?: string; extmetadata: Record<string, { value: string } | undefined> };
  type R = { query: { normalized?: { from: string; to: string }[]; pages: Record<string, { title: string; imageinfo?: Info[] }> } };
  const titles = files.map((f) => `File:${f}`);
  const r = await json<R>(
    `https://commons.wikimedia.org/w/api.php?action=query&format=json&prop=imageinfo&iiprop=url|user|extmetadata&iiurlwidth=480&titles=${encodeURIComponent(titles.join('|'))}`,
  );
  const toOriginal = new Map<string, string>(titles.map((t) => [t, t]));
  for (const n of r.query.normalized ?? []) toOriginal.set(n.to, n.from);
  const out = new Map<string, PlantPhoto>();
  for (const page of Object.values(r.query.pages)) {
    const info = page.imageinfo?.[0];
    if (!info) continue;
    const license = info.extmetadata.LicenseShortName?.value ?? '';
    if (!isAllowedLicense(license)) continue;
    const original = (toOriginal.get(page.title) ?? page.title).replace(/^File:/, '');
    out.set(original, {
      url: info.thumburl,
      pageUrl: info.descriptionurl,
      author: creditFrom(info.extmetadata, info.user),
      license,
      licenseUrl: info.extmetadata.LicenseUrl?.value,
      source: 'wikimedia-commons',
    });
  }
  return out;
}

async function checkFiles(files: string[]): Promise<Map<string, PlantPhoto>> {
  const todo = files.filter((f) => !(f in cache.commons));
  for (const [i, batch] of chunks(todo, 50).entries()) {
    const found = await commonsInfo(batch);
    for (const f of batch) cache.commons[f] = found.get(f) ?? null; // null : licence non libre ou fichier absent
    saveCache();
    process.stdout.write(`\rCommons : ${Math.min((i + 1) * 50, todo.length)}/${todo.length} fichiers`);
    await new Promise((r) => setTimeout(r, 1000)); // service partagé : une requête par seconde
  }
  if (todo.length) console.log();
  const out = new Map<string, PlantPhoto>();
  for (const f of files) if (cache.commons[f]) out.set(f, cache.commons[f]!);
  return out;
}

const chunks = <T>(xs: T[], n: number) => Array.from({ length: Math.ceil(xs.length / n) }, (_, i) => xs.slice(i * n, i * n + n));

async function main() {
  const existing: Record<string, PlantPhoto> = existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')).items : {};
  const todo = process.argv.includes('--missing') ? PLANTS.filter((p) => !existing[p.id]) : PLANTS;
  const items: Record<string, PlantPhoto> = { ...existing };

  // 1. Wikidata : binôme → fichiers candidats (plusieurs variétés partagent un binôme : une seule recherche).
  const keys = [...new Set(todo.map((p) => binomial(p.latin)))];
  const filesByKey = new Map<string, string[]>();
  const wdTodo = keys.filter((k) => !(k in cache.wd));
  for (const [i, batch] of chunks(wdTodo, 40).entries()) {
    const found = await wikidataImages(batch);
    for (const k of batch) cache.wd[k] = found.get(k) ?? [];
    saveCache();
    process.stdout.write(`\rWikidata : ${Math.min((i + 1) * 40, wdTodo.length)}/${wdTodo.length} espèces`);
    await new Promise((r) => setTimeout(r, 1000));
  }
  if (wdTodo.length) console.log();
  for (const k of keys) if (cache.wd[k]?.length) filesByKey.set(k, cache.wd[k]);

  // 2. Commons : premier fichier candidat sous licence libre.
  const photoByFile = await checkFiles([...new Set([...filesByKey.values()].flat())]);
  const pick = (k: string) => filesByKey.get(k)?.map((f) => photoByFile.get(f)).find(Boolean);

  // 3. Secours Wikipédia pour les binômes encore sans photo libre.
  const without = keys.filter((k) => !pick(k));
  if (without.length) {
    const lead = new Map<string, string[]>();
    for (const batch of chunks(without, 40)) for (const [k, f] of await wikipediaLeadImages(batch)) lead.set(k, f);
    for (const [f, ph] of await checkFiles([...new Set([...lead.values()].flat())])) photoByFile.set(f, ph);
    for (const [k, f] of lead) filesByKey.set(k, [...(filesByKey.get(k) ?? []), ...f]);
  }

  let refused = 0;
  for (const p of todo) {
    const k = binomial(p.latin);
    const photo = pick(k);
    if (photo) items[p.id] = photo;
    else if (filesByKey.get(k)?.length) refused++;
  }

  mkdirSync(resolve(OUT, '..'), { recursive: true });
  writeFileSync(OUT, JSON.stringify({ importedAt: new Date().toISOString(), items }, null, 1));
  const missing = PLANTS.filter((p) => !items[p.id]).map((p) => `${p.id} (${p.latin})`);
  console.log(`${Object.keys(items).length}/${PLANTS.length} plantes avec photo${refused ? ` · ${refused} plante(s) dont les seules photos trouvées ne sont pas sous licence libre` : ''}.`);
  if (missing.length) console.log(`Sans photo (${missing.length}) : ${missing.slice(0, 30).join(', ')}${missing.length > 30 ? ' …' : ''}`);
  console.log('Étape suivante : npm run build:data');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
