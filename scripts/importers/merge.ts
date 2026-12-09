/**
 * Rapport de fusion des imports (packages/data/imports/*.json) avec la curation, SANS reconstruire la base.
 * La fusion elle-même est faite par `npm run build:data` (même fonction : packages/data/src/merge.ts).
 * Usage : npx tsx scripts/importers/merge.ts [--prefer usda-plants]
 * Sortie : packages/data/imports/plants.merged.json (pour inspection : plantes + provenance par champ)
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PLANTS } from '../../packages/data/src';
import { isPlantOverlay, mergePlants, type PlantOverlay } from '../../packages/data/src/merge';

const dir = resolve(__dirname, '../../packages/data/imports');
const preferIdx = process.argv.indexOf('--prefer');
const prefer = preferIdx > 0 ? process.argv[preferIdx + 1] : undefined;

const overlays: PlantOverlay[] = existsSync(dir)
  ? readdirSync(dir)
      .filter((f) => f.endsWith('.json'))
      .sort()
      .map((f) => JSON.parse(readFileSync(resolve(dir, f), 'utf8')) as unknown)
      .filter(isPlantOverlay)
  : [];

const { plants, provenance, report } = mergePlants(PLANTS, overlays, { prefer });
writeFileSync(resolve(dir, 'plants.merged.json'), JSON.stringify(plants.map((p) => ({ ...p, provenance: provenance[p.id] }))));
console.log(`${overlays.length} source(s) · ${plants.length} plantes (${report.added.length} ajoutées, ${report.enrichedFields} champs complétés, ${report.rejected.length} valeurs rejetées)`);
for (const r of report.rejected.slice(0, 20)) console.log(`  rejet [${r.source}] ${r.latin}${r.field ? ` · ${r.field}` : ''} : ${r.reason}`);
if (report.rejected.length > 20) console.log(`  … ${report.rejected.length - 20} autres`);
if (prefer) console.log(`Attention : build:data n'applique pas --prefer ; la curation y reste prioritaire.`);
