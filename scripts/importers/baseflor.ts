/**
 * Baseflor (Ph. Julve) — indices écologiques (Ellenberg adaptés) de la flore de France.
 * Usage : npx tsx scripts/importers/baseflor.ts --file ./downloads/baseflor.csv [--sep ";"]
 *
 * Correspondances :
 *  - Réaction du sol R (1-9) → plage de pH
 *  - Humidité édaphique (1-12) → besoin en eau (1-5) et tolérance à l'hydromorphie
 *  - Lumière L (1-9) → lumière
 * Adapter COLS aux en-têtes du fichier reçu.
 */
import { arg, ImportedPlant, readCsv, writeOverlay, num } from './common';

const COLS = {
  latin: 'NOM_SCIENTIFIQUE',
  light: 'Lumière',
  moisture: 'Humidité_édaphique',
  reaction: 'Réaction_du_sol_(pH)',
  family: 'FAMILLE',
};

const PH_BY_R: Record<number, [number, number]> = {
  1: [3.5, 4.5], 2: [4, 5], 3: [4.5, 5.5], 4: [5, 6], 5: [5.5, 6.5],
  6: [6, 7], 7: [6.5, 7.5], 8: [7, 8], 9: [7.5, 8.5],
};

const sepIdx = process.argv.indexOf('--sep');
const rows = readCsv(arg('file'), sepIdx > 0 ? process.argv[sepIdx + 1] : ';');
const records: ImportedPlant[] = [];
for (const r of rows) {
  const latin = r[COLS.latin];
  if (!latin) continue;
  const rec: ImportedPlant = { latin };
  if (r[COLS.family]) rec.family = r[COLS.family];
  const R = num(r[COLS.reaction]);
  if (R && PH_BY_R[R]) [rec.phMin, rec.phMax] = PH_BY_R[R];
  const H = num(r[COLS.moisture]);
  if (H) {
    rec.water = Math.max(1, Math.min(5, Math.ceil(H / 2.4))) as ImportedPlant['water'];
    rec.hydromorphyTolerance = (H >= 9 ? 2 : H >= 7 ? 1 : 0) as ImportedPlant['hydromorphyTolerance'];
  }
  const L = num(r[COLS.light]);
  if (L) rec.light = L >= 7 ? ['SUN'] : L >= 5 ? ['SUN', 'PART'] : L >= 3 ? ['PART', 'SHADE'] : ['SHADE'];
  records.push(rec);
}
writeOverlay({ source: 'baseflor', licence: 'à confirmer auprès de l’auteur', importedAt: new Date().toISOString(), records });
