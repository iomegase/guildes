/**
 * Table Ciqual 2025 (ANSES) — composition nutritionnelle, CC BY 4.0 ; citer :
 * « Anses. 2025. Table de composition nutritionnelle des aliments Ciqual » (doi:10.5281/zenodo.17550133).
 *
 * Usage : npx tsx scripts/importers/ciqual.ts   (télécharge ~3 Mo une fois depuis Zenodo, gardés en cache)
 * Sortie : packages/data/imports/ciqual-food.json (versionné), appliqué par `npm run build:data`.
 *
 * CODES : plante → code Ciqual, épinglé (les libellés changent d'une version à l'autre ; le nom attendu est vérifié).
 * `equivalent` : aliment de la même espèce quand la plante elle-même n'est pas dans la table.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { nutrientsOf, sheetRows, type Per100g } from './ciqual-lib';
import { HttpError, withRetry } from './photos-lib';

const ZENODO = 'https://zenodo.org/api/records/17550133/files';
const XLSX = 'Table Ciqual 2025_ENG_2025_11_03.xlsx';
const ALIM = 'alim_2025_11_03.xml';
const CACHE = resolve(__dirname, '../../packages/data/imports/ciqual');
const OUT = resolve(__dirname, '../../packages/data/imports/ciqual-food.json');

const CODES: Record<string, { code: string; name: string; equivalent?: string }> = {
  pommier: { code: '13039', name: 'Pomme, chair et peau, crue' },
  poirier: { code: '13037', name: 'Poire, chair et peau, crue' },
  prunier: { code: '13100', name: 'Prune, sans noyau, crue' },
  mirabellier: { code: '13027', name: 'Prune mirabelle, sans noyau, crue' },
  abricotier: { code: '13000', name: 'Abricot, dénoyauté, cru' },
  pecher: { code: '13043', name: 'Pêche, chair et peau, sans noyau, crue' },
  cerisier: { code: '13008', name: 'Ceriser, chair et peau, sans noyau, crue' },
  griottier: { code: '13110', name: 'Griotte, crue' },
  cognassier: { code: '13010', name: 'Coing, cru' },
  figuier: { code: '13012', name: 'Figue, crue' },
  kaki: { code: '13066', name: 'Kaki, chair et peau, cru' },
  amandier: { code: '15000', name: 'Amande, avec peau, sans sel ajouté' },
  noyer: { code: '15005', name: 'Noix, cerneau, séchée' },
  noisetier: { code: '15004', name: 'Noisette, sans sel ajouté' },
  chataignier: { code: '15024', name: 'Châtaigne, crue' },
  groseillier: { code: '13019', name: 'Groseille, crue' },
  cassissier: { code: '13007', name: 'Cassis, cru' },
  framboisier: { code: '13015', name: 'Framboise, crue' },
  'ronce-sans-epines': { code: '13029', name: 'Mûre (de ronce), crue' },
  'myrtillier-geant': { code: '13028', name: 'Myrtille, crue' },
  fraisier: { code: '13014', name: 'Fraise, crue' },
  vigne: { code: '13395', name: 'Raisin cru (aliment moyen)' },
  kiwi: { code: '13021', name: 'Kiwi, chair sans peau, avec pépins, cru' },
  rhubarbe: { code: '13047', name: 'Rhubarbe, tige, crue' },
  artichaut: { code: '20052', name: 'Artichaut, cru' },
  asperge: { code: '20279', name: 'Asperge, verte, crue' },
  oseille: { code: '20111', name: 'Oseille, crue' },
  topinambour: { code: '20196', name: 'Topinambour, cru' },
  'pomme-de-terre': { code: '4008', name: 'Pomme de terre, sans peau, crue' },
  'patate-douce': { code: '4101', name: 'Patate douce, crue' },
  tomate: { code: '20385', name: 'Tomate sans précision, crue (aliment moyen)' },
  poivron: { code: '20041', name: 'Poivron, vert, jaune ou rouge, cru' },
  aubergine: { code: '20053', name: 'Aubergine, crue' },
  courgette: { code: '20020', name: 'Courgette, chair et peau, crue' },
  courge: { code: '20044', name: 'Potiron, cru' },
  concombre: { code: '20019', name: 'Concombre, chair et peau, cru' },
  melon: { code: '13026', name: 'Melon cantaloup (par ex.: Charentais), chair sans peau, sans pépins, cru' },
  'haricot-nain': { code: '20061', name: 'Haricot vert, cru' },
  pois: { code: '20072', name: 'Petits pois, crus' },
  feve: { code: '20517', name: 'Fève à écosser, fraîche, crue' },
  'haricot-sec': { code: '20501', name: 'Haricot blanc, sec' },
  'haricot-espagne': { code: '20525', name: 'Haricot rouge, sec' },
  'pois-chiche': { code: '20516', name: 'Pois chiche, sec' },
  lentille: { code: '20585', name: 'Lentille verte, sèche' },
  soja: { code: '20901', name: 'Soja, graine entière' },
  'lupin-blanc': { code: '20534', name: 'Lupin, graine, sec' },
  quinoa: { code: '9340', name: 'Quinoa, cru' },
  sarrasin: { code: '9380', name: 'Sarrasin complet, cru' },
  mais: { code: '9545', name: 'Farine de maïs' },
  tournesol: { code: '15011', name: 'Tournesol, graine' },
  lin: { code: '15034', name: 'Lin, graine' },
  'courge-graines': { code: '15064', name: 'Courge, graine, séchée' },
  laitue: { code: '20031', name: 'Laitue, crue' },
  epinard: { code: '20059', name: 'Épinard, cru' },
  blette: { code: '20004', name: 'Bette ou blette, côte (sans feuille), crue' },
  betterave: { code: '20091', name: 'Betterave rouge, crue' },
  carotte: { code: '20009', name: 'Carotte, crue' },
  panais: { code: '20181', name: 'Panais, cru' },
  radis: { code: '20045', name: 'Radis rouge, cru' },
  navet: { code: '20064', name: 'Navet, pelé, cru' },
  chou: { code: '20116', name: 'Chou blanc, cru' },
  brocoli: { code: '20057', name: 'Brocoli, cru' },
  kale: { code: '20218', name: 'Chou frisé, cru' },
  poireau: { code: '20039', name: 'Poireau, cru' },
  oignon: { code: '20034', name: 'Oignon, cru' },
  echalote: { code: '20097', name: 'Échalote, crue' },
  ail: { code: '11000', name: 'Ail, cru' },
  celeri: { code: '20055', name: 'Céleri-rave, cru' },
  'fenouil-bulbeux': { code: '20028', name: 'Fenouil, cru' },
  mache: { code: '20099', name: 'Mâche, crue' },
  // pourpier : 20127 « Pourpier, feuille, cru » sans énergie ni glucides dans Ciqual 2025 → estimation conservée.
  roquette: { code: '20217', name: 'Roquette, crue' },
  'murier-noir': { code: '13071', name: 'Mûre noire (du mûrier), crue' },
  sureau: { code: '13126', name: 'Sureau, baie, crue' },
  'groseillier-maquereau': { code: '13020', name: 'Groseille à maquereau, crue' },
  feijoa: { code: '13061', name: 'Feijoa, chair sans peau, crue' },
  grenadier: { code: '13018', name: 'Grenade, chair sans peau, avec pépins, crue' },
  myrtille: { code: '13028', name: 'Myrtille, crue' },
  pacanier: { code: '15026', name: 'Noix de pécan, sans sel ajouté' },
  olivier: { code: '13032', name: 'Olive noire, en saumure, égouttée' },
  raifort: { code: '11016', name: 'Raifort, frais' },
  ciboulette: { code: '11003', name: 'Ciboule ou ciboulette, fraîche' },
  ciboule: { code: '11003', name: 'Ciboule ou ciboulette, fraîche' },
  pissenlit: { code: '20038', name: 'Pissenlit, cru' },
  amarante: { code: '9345', name: 'Amarante, crue' },
  crosne: { code: '20231', name: 'Crosne, surgelé, cru' },
  'chicoree-sauvage': { code: '20163', name: 'Chicorée verte, crue', equivalent: 'chicorée cultivée' },
  'poireau-perpetuel': { code: '20039', name: 'Poireau, cru', equivalent: 'poireau' },
  'oignon-rocambole': { code: '20034', name: 'Oignon, cru', equivalent: 'oignon' },
  'chou-daubenton': { code: '20346', name: 'Chou kale, cru', equivalent: 'chou kale' },
  'haricot-rames': { code: '20061', name: 'Haricot vert, cru', equivalent: 'haricot vert' },
};

async function cached(file: string): Promise<string> {
  const path = resolve(CACHE, file);
  if (!existsSync(path)) {
    mkdirSync(CACHE, { recursive: true });
    const buf = await withRetry(async () => {
      // Zenodo refuse les requêtes sans User-Agent (403).
      const r = await fetch(`${ZENODO}/${encodeURIComponent(file)}/content`, { headers: { 'User-Agent': 'GuildesApp-importer/0.6' } });
      if (!r.ok) throw new HttpError(r.status, file);
      return Buffer.from(await r.arrayBuffer());
    });
    writeFileSync(path, buf);
  }
  return path;
}

async function main() {
  const xlsx = await cached(XLSX);
  const alimXml = readFileSync(await cached(ALIM), 'utf8');
  const unzip = (entry: string) => execFileSync('unzip', ['-p', xlsx, entry], { maxBuffer: 64 * 1024 * 1024 }).toString('utf8');
  const [header, ...rows] = sheetRows(unzip('xl/worksheets/sheet1.xml'), unzip('xl/sharedStrings.xml'));

  // Colonnes repérées par leur intitulé (anglais, retours à la ligne dans les cellules).
  const flat = (s: string) => s.replace(/\s+/g, ' ').trim();
  const col = (re: RegExp) => {
    const c = Object.keys(header).find((k) => re.test(flat(header[k])));
    if (!c) throw new Error(`Colonne introuvable : ${re}`);
    return c;
  };
  const C = {
    code: col(/^alim_code$/),
    kcal: col(/^Energy, Regulation EU No 1169 2011 \(kcal/),
    protein: col(/^Protein \(g/),
    fat: col(/^Fat \(g/),
    carbs: col(/^Carbohydrate \(g/),
  };
  const byCode = new Map(rows.map((r) => [(r[C.code] ?? '').trim(), r]));
  const frName = new Map([...alimXml.matchAll(/<alim_code>\s*(\d+)\s*<\/alim_code>\s*<alim_nom_fr>\s*([^<]*?)\s*<\/alim_nom_fr>/g)].map((m) => [m[1], m[2]]));

  const items: Record<string, { code: string; name: string; equivalent?: string; per100g: Per100g }> = {};
  const problems: string[] = [];
  for (const [plantId, { code, name, equivalent }] of Object.entries(CODES)) {
    const r = byCode.get(code);
    if (frName.get(code) !== name) problems.push(`${plantId} : code ${code} = « ${frName.get(code) ?? 'absent'} », attendu « ${name} »`);
    const per100g = r && nutrientsOf({ kcal: r[C.kcal], protein: r[C.protein], fat: r[C.fat], carbs: r[C.carbs] });
    if (!per100g) {
      problems.push(`${plantId} : pas de valeurs pour ${code}`);
      continue;
    }
    items[plantId] = { code, name, ...(equivalent ? { equivalent } : {}), per100g };
  }
  writeFileSync(OUT, JSON.stringify({ source: 'ciqual-anses-2025', citation: 'Anses. 2025. Table de composition nutritionnelle des aliments Ciqual (CC BY 4.0)', items }, null, 1) + '\n');
  console.log(`${Object.keys(items).length} aliments Ciqual → ${OUT}`);
  if (problems.length) {
    console.log(`À vérifier :\n  ${problems.join('\n  ')}`);
    process.exitCode = 1;
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
