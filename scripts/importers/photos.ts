/**
 * Photos des plantes — Wikidata (propriété P18 « image ») + Wikimedia Commons (licence et auteur).
 * Usage : npx tsx scripts/importers/photos.ts            (toutes les plantes)
 *         npx tsx scripts/importers/photos.ts --missing  (seulement celles sans photo)
 * Sortie : packages/data/imports/photos.json — fusionné par `npm run build:data`.
 *
 * Règles :
 *  - seules les licences libres compatibles avec une app sont retenues : domaine public, CC0, CC BY, CC BY-SA ;
 *  - l'auteur et la licence sont TOUJOURS conservés et affichés sous la photo (obligation des licences CC) ;
 *  - on ne télécharge pas les images : l'app affiche la miniature Commons et la met en cache.
 * Politique Wikimedia : un User-Agent identifiable est requis.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { PlantPhoto } from '@guildes/engine';
import { PLANTS } from '../../packages/data/src';

const UA = 'GuildesApp/0.4 (contact: renseigner-un-email@exemple.fr)';
const OUT = resolve(__dirname, '../../packages/data/imports/photos.json');
const ALLOWED = /^(public domain|pd|cc0|cc by(-sa)? [0-9.]+|cc by(-sa)?)/i;

const binomial = (latin: string) => latin.split(' ').slice(0, 2).join(' ').replace(/ x$/, '');

async function json<T>(url: string): Promise<T> {
  const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/sparql-results+json, application/json' } });
  if (!r.ok) throw new Error(`HTTP ${r.status} ${url}`);
  return (await r.json()) as T;
}

/** Nom latin → nom de fichier Commons (P18), par lots de 40. */
async function wikidataImages(names: string[]): Promise<Map<string, string>> {
  const values = names.map((n) => `"${n.replace(/"/g, '')}"`).join(' ');
  const q = `SELECT ?name ?img WHERE { VALUES ?name { ${values} } ?item wdt:P225 ?name ; wdt:P18 ?img . }`;
  const r = await json<{ results: { bindings: { name: { value: string }; img: { value: string } }[] } }>(
    `https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(q)}`,
  );
  const out = new Map<string, string>();
  for (const b of r.results.bindings) {
    if (out.has(b.name.value)) continue;
    out.set(b.name.value, decodeURIComponent(b.img.value.split('/Special:FilePath/')[1]));
  }
  return out;
}

const strip = (html: string) => html.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

async function commonsInfo(file: string): Promise<PlantPhoto | undefined> {
  type R = { query: { pages: Record<string, { imageinfo?: { thumburl: string; descriptionurl: string; extmetadata: Record<string, { value: string }> }[] }> } };
  const r = await json<R>(
    `https://commons.wikimedia.org/w/api.php?action=query&format=json&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=480&titles=${encodeURIComponent('File:' + file)}`,
  );
  const info = Object.values(r.query.pages)[0]?.imageinfo?.[0];
  if (!info) return undefined;
  const license = info.extmetadata.LicenseShortName?.value ?? '';
  if (!ALLOWED.test(license)) return undefined;
  return {
    url: info.thumburl,
    pageUrl: info.descriptionurl,
    author: strip(info.extmetadata.Artist?.value ?? 'Auteur inconnu').slice(0, 120),
    license,
    licenseUrl: info.extmetadata.LicenseUrl?.value,
    source: 'wikimedia-commons',
  };
}

async function main() {
  const existing: Record<string, PlantPhoto> = existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')).items : {};
  const todo = process.argv.includes('--missing') ? PLANTS.filter((p) => !existing[p.id]) : PLANTS;
  const items: Record<string, PlantPhoto> = { ...existing };
  for (let i = 0; i < todo.length; i += 40) {
    const batch = todo.slice(i, i + 40);
    const imgs = await wikidataImages([...new Set(batch.map((p) => binomial(p.latin)))]);
    for (const p of batch) {
      const file = imgs.get(binomial(p.latin));
      if (!file) continue;
      try {
        const photo = await commonsInfo(file);
        if (photo) items[p.id] = photo;
        process.stdout.write('.');
      } catch (e) {
        console.warn(`\n${p.id} : ${(e as Error).message}`);
      }
      await new Promise((r) => setTimeout(r, 200));
    }
  }
  mkdirSync(resolve(OUT, '..'), { recursive: true });
  writeFileSync(OUT, JSON.stringify({ importedAt: new Date().toISOString(), items }, null, 1));
  const missing = PLANTS.filter((p) => !items[p.id]).map((p) => p.id);
  console.log(`\n${Object.keys(items).length}/${PLANTS.length} plantes avec photo.`);
  if (missing.length) console.log(`Sans photo (variétés, hybrides…) : ${missing.join(', ')}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
