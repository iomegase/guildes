/**
 * USDA PLANTS — export « Characteristics » (CSV).
 * Téléchargement : plants.usda.gov → recherche avancée → Characteristics → Download.
 * Usage : npx tsx scripts/importers/usda.ts --file ./downloads/usda-characteristics.csv
 *
 * Les en-têtes ci-dessous correspondent à l'export habituel ; adapter COLS si le fichier diffère.
 */
import { usdaZoneFromTmin } from '@guildes/engine';
import { arg, ImportedPlant, num, readCsv, writeOverlay } from './common';

const COLS = {
  latin: 'Scientific Name',
  common: 'Common Name',
  phMin: 'pH (Minimum)',
  phMax: 'pH (Maximum)',
  precipMin: 'Precipitation (Minimum)', // pouces/an
  tempMin: 'Temperature, Minimum (°F)',
  shade: 'Shade Tolerance',
  drought: 'Drought Tolerance',
  height: 'Mature Height at 20 Years, Maximum (feet)',
  growth: 'Growth Rate',
  nfix: 'Nitrogen Fixation',
  habit: 'Growth Habit',
  duration: 'Duration',
  anaerobic: 'Anaerobic Tolerance',
};

const rows = readCsv(arg('file'));
const records: ImportedPlant[] = [];
for (const r of rows) {
  const latin = r[COLS.latin];
  if (!latin) continue;
  const rec: ImportedPlant = { latin };
  const phMin = num(r[COLS.phMin]);
  const phMax = num(r[COLS.phMax]);
  if (phMin && phMax) Object.assign(rec, { phMin, phMax });
  const tF = num(r[COLS.tempMin]);
  if (tF != null) rec.usdaMin = Math.floor(usdaZoneFromTmin(((tF - 32) * 5) / 9));
  const h = num(r[COLS.height]);
  if (h) rec.height = Math.round(h * 0.3048 * 10) / 10;
  const shade = r[COLS.shade];
  if (shade) rec.light = shade === 'Intolerant' ? ['SUN'] : shade === 'Intermediate' ? ['SUN', 'PART'] : ['PART', 'SHADE'];
  const drought = r[COLS.drought];
  const precip = num(r[COLS.precipMin]);
  if (drought || precip) {
    const mm = precip ? precip * 25.4 : undefined;
    rec.water = (drought === 'High' ? 1 : drought === 'Medium' ? 2 : mm && mm > 1000 ? 4 : 3) as ImportedPlant['water'];
  }
  const g = r[COLS.growth];
  if (g) rec.growth = g === 'Rapid' ? 'FAST' : g === 'Slow' ? 'SLOW' : 'MEDIUM';
  if (r[COLS.nfix] && r[COLS.nfix] !== 'None') rec.functions = ['NITROGEN_FIXER'];
  const an = r[COLS.anaerobic];
  if (an) rec.hydromorphyTolerance = (an === 'High' ? 2 : an === 'Medium' ? 1 : 0) as ImportedPlant['hydromorphyTolerance'];
  const d = r[COLS.duration] ?? '';
  if (d) rec.lifecycle = d.includes('Perennial') ? 'PERENNIAL' : d.includes('Biennial') ? 'BIENNIAL' : 'ANNUAL';
  records.push(rec);
}
writeOverlay({ source: 'usda-plants', licence: 'domaine public (à confirmer)', importedAt: new Date().toISOString(), records });
