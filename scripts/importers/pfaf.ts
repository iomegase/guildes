/**
 * PFAF (Plants For A Future) — base achetée (export tableur → CSV).
 * Usage : npx tsx scripts/importers/pfaf.ts --file ./downloads/pfaf.csv
 *
 * Codes PFAF usuels : Shade F/S/N (pas d'ombre / mi-ombre / ombre), Moisture D/M/We/Wa,
 * pH A/N/B (acide / neutre / basique), Growth S/M/F. Adapter COLS au fichier reçu.
 */
import { arg, ImportedPlant, num, readCsv, writeOverlay } from './common';
import type { Category, PlantFunction, Stratum } from '@guildes/engine';

const COLS = {
  latin: 'Latin name',
  common: 'Common name',
  family: 'Family',
  habit: 'Habit',
  height: 'Height',
  width: 'Width',
  hardiness: 'Hardyness',
  growth: 'Growth',
  shade: 'Shade',
  moisture: 'Moisture',
  ph: 'pH',
  nfix: 'Nitrogen fixer',
  edible: 'Edibility Rating',
  medicinal: 'Medicinal Rating',
  deciduous: 'Deciduous/Evergreen',
};

function strataFromHabit(habit: string, height?: number): Stratum[] {
  const h = habit.toLowerCase();
  if (h.includes('climber')) return ['CLIMBER'];
  if (h.includes('tree')) return [height && height > 12 ? 'CANOPY' : 'SUBCANOPY'];
  if (h.includes('shrub')) return ['SHRUB'];
  if (h.includes('bulb') || h.includes('corm') || h.includes('tuber')) return ['RHIZOSPHERE'];
  if (h.includes('perennial') || h.includes('annual') || h.includes('biennial'))
    return [height != null && height < 0.3 ? 'GROUNDCOVER' : 'HERBACEOUS'];
  return ['HERBACEOUS'];
}

const records: ImportedPlant[] = [];
for (const r of readCsv(arg('file'))) {
  const latin = r[COLS.latin];
  if (!latin) continue;
  const height = num(r[COLS.height]);
  const width = num(r[COLS.width]);
  const habit = r[COLS.habit] ?? '';
  const rec: ImportedPlant = { latin, common: r[COLS.common], family: r[COLS.family] };
  if (height) rec.height = height;
  if (width) rec.width = width;
  rec.strata = strataFromHabit(habit, height);
  const hz = (r[COLS.hardiness] ?? '').match(/\d+/);
  if (hz) rec.usdaMin = Number(hz[0]);
  const g = r[COLS.growth];
  if (g) rec.growth = g === 'F' ? 'FAST' : g === 'S' ? 'SLOW' : 'MEDIUM';
  const shade = r[COLS.shade] ?? '';
  if (shade) rec.light = [...(shade.includes('N') ? ['SUN'] : []), ...(shade.includes('S') ? ['PART'] : []), ...(shade.includes('F') ? ['SHADE'] : [])] as ImportedPlant['light'];
  // PFAF : F = full shade, S = semi, N = no shade.
  const m = r[COLS.moisture] ?? '';
  if (m) rec.water = (m.includes('Wa') ? 5 : m.includes('We') ? 4 : m.includes('M') ? 3 : 2) as ImportedPlant['water'];
  if (m.includes('Wa')) rec.hydromorphyTolerance = 2;
  const ph = r[COLS.ph] ?? '';
  if (ph) {
    rec.phMin = ph.includes('A') ? 4.5 : ph.includes('N') ? 6 : 7;
    rec.phMax = ph.includes('B') ? 8.5 : ph.includes('N') ? 7.5 : 6;
  }
  const fns: PlantFunction[] = [];
  const cats: Category[] = [];
  if ((r[COLS.nfix] ?? '').toLowerCase().startsWith('y')) fns.push('NITROGEN_FIXER');
  if ((num(r[COLS.edible]) ?? 0) >= 2) fns.push('EDIBLE');
  if ((num(r[COLS.medicinal]) ?? 0) >= 2) {
    fns.push('MEDICINAL');
    cats.push('PPAM');
  }
  if ((num(r[COLS.edible]) ?? 0) >= 3) cats.push(rec.strata[0] === 'HERBACEOUS' || rec.strata[0] === 'RHIZOSPHERE' ? 'LEGUME' : 'FRUITIER');
  if (fns.length) rec.functions = fns;
  if (cats.length) rec.categories = cats;
  const l = habit.toLowerCase();
  rec.lifecycle = l.includes('annual') && !l.includes('perennial') ? 'ANNUAL' : l.includes('biennial') ? 'BIENNIAL' : 'PERENNIAL';
  records.push(rec);
}
writeOverlay({ source: 'pfaf', licence: 'licence PFAF (achat) — vérifier les droits avant commercialisation', importedAt: new Date().toISOString(), records });
