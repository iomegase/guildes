/**
 * Table Ciqual (ANSES) — composition nutritionnelle. Gratuite ; citer la source :
 * « Anses. Table de composition nutritionnelle des aliments Ciqual ».
 * Téléchargement : https://ciqual.anses.fr (fichier Excel → enregistrer en CSV « ; »).
 * Usage : npx tsx scripts/importers/ciqual.ts --file ./downloads/ciqual.csv
 * Sortie : packages/data/imports/ciqual-food.json, appliqué automatiquement par `npm run build:data`.
 *
 * MATCH : plante → libellé Ciqual (le premier aliment dont le nom commence par ce libellé est retenu).
 * À compléter / corriger : les libellés exacts dépendent de la version de la table.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { arg, readCsv } from './common';

const COLS = {
  name: 'alim_nom_fr',
  code: 'alim_code',
  kcal: 'Energie, Règlement UE N° 1169/2011 (kcal/100 g)',
  protein: 'Protéines, N x facteur de Jones (g/100 g)',
  fat: 'Lipides (g/100 g)',
  carbs: 'Glucides (g/100 g)',
};

const MATCH: Record<string, string> = {
  pommier: 'Pomme, pulpe et peau, crue',
  poirier: 'Poire, pulpe et peau, crue',
  prunier: 'Prune, crue',
  mirabellier: 'Mirabelle, crue',
  abricotier: 'Abricot, dénoyauté, cru',
  pecher: 'Pêche, pulpe et peau, crue',
  cerisier: 'Cerise, dénoyautée, crue',
  griottier: 'Griotte, crue',
  cognassier: 'Coing, cru',
  figuier: 'Figue, crue',
  kaki: 'Kaki, cru',
  amandier: 'Amande',
  noyer: 'Noix, séchée, cerneaux',
  noisetier: 'Noisette',
  chataignier: 'Châtaigne, crue',
  groseillier: 'Groseille, crue',
  cassissier: 'Cassis, cru',
  framboisier: 'Framboise, crue',
  'ronce-sans-epines': 'Mûre (de ronce), crue',
  'myrtillier-geant': 'Myrtille, crue',
  fraisier: 'Fraise, crue',
  vigne: 'Raisin',
  kiwi: 'Kiwi, pulpe et graines, cru',
  rhubarbe: 'Rhubarbe, tige, crue',
  artichaut: 'Artichaut, cru',
  asperge: 'Asperge, crue',
  oseille: 'Oseille, crue',
  topinambour: 'Topinambour, cru',
  'pomme-de-terre': 'Pomme de terre, crue',
  'patate-douce': 'Patate douce, crue',
  tomate: 'Tomate, crue',
  poivron: 'Poivron',
  aubergine: 'Aubergine, crue',
  courgette: 'Courgette, pulpe et peau, crue',
  courge: 'Potiron, cru',
  concombre: 'Concombre, pulpe et peau, cru',
  melon: 'Melon cantaloup',
  'haricot-nain': 'Haricot vert, cru',
  pois: 'Petits pois, crus',
  feve: 'Fève, crue',
  'haricot-sec': 'Haricot blanc, sec',
  'haricot-espagne': 'Haricot rouge, sec',
  'pois-chiche': 'Pois chiche, sec',
  lentille: 'Lentille verte, sèche',
  soja: 'Soja, graine entière',
  'lupin-blanc': 'Lupin',
  quinoa: 'Quinoa, cru',
  sarrasin: 'Sarrasin',
  mais: 'Maïs, grain',
  tournesol: 'Tournesol, graine',
  lin: 'Lin, graine',
  'courge-graines': 'Courge, graine',
  laitue: 'Laitue, crue',
  epinard: 'Épinard, cru',
  blette: 'Bette, crue',
  betterave: 'Betterave rouge, crue',
  carotte: 'Carotte, crue',
  panais: 'Panais, cru',
  radis: 'Radis rouge, cru',
  navet: 'Navet, pelé, cru',
  chou: 'Chou blanc, cru',
  brocoli: 'Brocoli, cru',
  kale: 'Chou frisé',
  poireau: 'Poireau, cru',
  oignon: 'Oignon, cru',
  echalote: 'Échalote, crue',
  ail: 'Ail, cru',
  celeri: 'Céleri-rave, cru',
  'fenouil-bulbeux': 'Fenouil, cru',
  mache: 'Mâche, crue',
  pourpier: 'Pourpier, cru',
  roquette: 'Roquette, crue',
};

const num = (v?: string) => {
  if (!v) return undefined;
  const s = v.replace(',', '.').replace('<', '').trim();
  if (s === '-' || s.toLowerCase() === 'traces') return 0;
  const n = Number(s);
  return Number.isFinite(n) ? n : undefined;
};

const sepIdx = process.argv.indexOf('--sep');
const rows = readCsv(arg('file'), sepIdx > 0 ? process.argv[sepIdx + 1] : ';');
const out: Record<string, { code: string; name: string; per100g: { kcal: number; protein: number; fat: number; carbs: number } }> = {};
const missing: string[] = [];
for (const [plantId, label] of Object.entries(MATCH)) {
  const r = rows.find((x) => (x[COLS.name] ?? '').toLowerCase().startsWith(label.toLowerCase()));
  const kcal = num(r?.[COLS.kcal]);
  if (!r || kcal == null) {
    missing.push(`${plantId} (« ${label} »)`);
    continue;
  }
  out[plantId] = {
    code: r[COLS.code],
    name: r[COLS.name],
    per100g: { kcal, protein: num(r[COLS.protein]) ?? 0, fat: num(r[COLS.fat]) ?? 0, carbs: num(r[COLS.carbs]) ?? 0 },
  };
}
const dir = resolve(__dirname, '../../packages/data/imports');
mkdirSync(dir, { recursive: true });
writeFileSync(resolve(dir, 'ciqual-food.json'), JSON.stringify({ source: 'ciqual-anses', importedAt: new Date().toISOString(), items: out }, null, 1));
console.log(`${Object.keys(out).length} aliments appariés.`);
if (missing.length) console.log(`Non trouvés (ajuster MATCH) : ${missing.join(', ')}`);
