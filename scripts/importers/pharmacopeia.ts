/**
 * Pharmacopées : usages traditionnels (Dr. Duke, USDA, CC0) et médecine chinoise (TCM-MKG, CC BY-NC 4.0)
 * pour les plantes de la base → packages/data/imports/pharmacopeia.json (appliqué par build:data).
 * Usage : npx tsx scripts/importers/pharmacopeia.ts [--refresh]
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { aggregateDuke, bin, parseCsv, parseTsv, tcmBySpecies } from './pharmacopeia-lib';

const root = resolve(__dirname, '../..');
const CACHE = resolve(root, 'packages/data/imports/pharmacopeia');
const DUKE_URL = 'https://ndownloader.figshare.com/files/43363335'; // Ag Data Commons, doi:10.15482/USDA.ADC/1239279
const TCM_URL = (f: string) => `https://zenodo.org/api/records/13763953/files/${f}/content`; // doi:10.5281/zenodo.13763953
const refresh = process.argv.includes('--refresh');

async function download(url: string, path: string) {
  if (existsSync(path) && !refresh) return;
  const res = await fetch(url, { headers: { 'User-Agent': 'GuildesApp-importer/0.6' } });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  writeFileSync(path, Buffer.from(await res.arrayBuffer()));
}

async function main() {
  mkdirSync(CACHE, { recursive: true });
  const zip = resolve(CACHE, 'duke.zip');
  await download(DUKE_URL, zip);
  const dukeDir = resolve(CACHE, 'duke');
  if (!existsSync(resolve(dukeDir, 'ETHNOBOT.csv')) || refresh) execFileSync('unzip', ['-o', '-q', zip, '-d', dukeDir]);
  for (const f of ['D6_Chinese_herbal_pieces.tsv', 'D7_CHP_Medicinal_properties.tsv']) await download(TCM_URL(f), resolve(CACHE, f));

  const bundle = JSON.parse(readFileSync(resolve(root, 'apps/mobile/assets/data/plants-bundle.json'), 'utf8')) as { plants: { latin: string }[] };
  const ours = new Set(bundle.plants.map((p) => p.latin.split(/\s+/).slice(0, 2).join(' ').toLowerCase()));
  const keep = (b: string) => ours.has(b);

  const duke = aggregateDuke(
    parseCsv(readFileSync(resolve(dukeDir, 'ETHNOBOT.csv'), 'latin1')).map((r) => ({ activity: r.ACTIVITY, genus: r.GENUS, species: r.SPECIES, country: r.COUNTRY })),
    keep,
  );
  const tcm = tcmBySpecies(
    parseTsv(readFileSync(resolve(CACHE, 'D6_Chinese_herbal_pieces.tsv'), 'utf8')).map((r) => ({ id: r.CHP_ID, hanzi: r.Chinese_herbal_pieces, pinyin: r.Pinyin_term, english: r.English_term })),
    parseTsv(readFileSync(resolve(CACHE, 'D7_CHP_Medicinal_properties.tsv'), 'utf8')).map((r) => ({ id: r.CHP_ID, value: r.Medicinal_properties, cls: r.Class })),
    keep,
  );
  const items: Record<string, unknown> = {};
  for (const [k, v] of duke) items[k] = { ...v };
  for (const [k, v] of tcm) items[k] = { ...((items[k] as object) ?? { uses: [], risks: [] }), tcm: v };
  writeFileSync(
    resolve(root, 'packages/data/imports/pharmacopeia.json'),
    JSON.stringify({
      importedAt: new Date().toISOString(),
      sources: {
        duke: "Dr. Duke's Phytochemical and Ethnobotanical Databases, USDA-ARS, doi:10.15482/USDA.ADC/1239279 (CC0)",
        tcm: 'TCM-MKG, Traditional Chinese Medicine Multidimensional Knowledge Graph, doi:10.5281/zenodo.13763953 (CC BY-NC 4.0)',
      },
      items,
    }),
  );
  console.log(`Pharmacopées : ${duke.size} espèces avec usages (Dr. Duke), ${tcm.size} en médecine chinoise (TCM-MKG) → ${Object.keys(items).length} espèces`);
  void bin;
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
