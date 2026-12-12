/**
 * Génère :
 *  - apps/mobile/assets/data/plants-bundle.json  (base embarquée dans l'app, hors-ligne)
 *  - supabase/seed.sql                            (seed Postgres)
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { DATA_VERSION, FOOD, PAIRS, PLANTS as CURATED, RULES, SUPPLIERS } from '../src';
import { estimateFood } from '../src/food-estimate';
import { markMedicinal, MEDICINAL_EMA, partsFromPermapeople, partsFromPharmaName } from '../src/medicinal';
import { toxicityInfo, type CareData } from '@guildes/engine';
import { binomial, DEFAULT_PROVENANCE, isPlantOverlay, mergePlants, type PlantOverlay } from '../src/merge';

const root = resolve(__dirname, '../../..');
const importsDir = resolve(root, 'packages/data/imports');

// Sources de plantes importées (scripts/importers/*) : fusionnées avec la curation, qui reste prioritaire.
const overlays: PlantOverlay[] = existsSync(importsDir)
  ? readdirSync(importsDir)
      .filter((f) => f.endsWith('.json'))
      .sort()
      .map((f) => JSON.parse(readFileSync(resolve(importsDir, f), 'utf8')) as unknown)
      .filter(isPlantOverlay)
  : [];
const { plants: PLANTS, provenance, report } = mergePlants(CURATED, overlays);
// Champs remplis par défaut à l'import : l'app les affiche « estimé » et la fiabilité en tient compte.
for (const p of PLANTS) {
  const est = Object.entries(provenance[p.id] ?? {}).filter(([, s]) => s === DEFAULT_PROVENANCE).map(([k]) => k);
  if (est.length) p.estimated = est;
}
// Plantes médicinales reconnues (monographies européennes, src/medicinal.ts) : Permapeople en renseigne très peu.
{
  const ema = new Set(MEDICINAL_EMA.map((x) => x.toLowerCase()));
  let n = 0;
  for (const p of PLANTS) {
    if (!ema.has(binomial(p.latin).toLowerCase()) || p.functions.includes('MEDICINAL')) continue;
    p.functions.push('MEDICINAL');
    if (!p.categories.includes('PPAM')) p.categories.push('PPAM');
    n++;
  }
  console.log(`Plantes médicinales reconnues (EMA) ajoutées : ${n}`);
  // Puis toute la pharmacopée (Duke, TCM-MKG) : le filtre « médicinale » montre les mêmes plantes que la Pharmacopée.
  const pharma = resolve(importsDir, 'pharmacopeia.json');
  if (existsSync(pharma)) {
    const { items } = JSON.parse(readFileSync(pharma, 'utf8')) as { items: Record<string, unknown> };
    console.log(`Plantes de la pharmacopée marquées médicinales : ${markMedicinal(PLANTS, Object.keys(items))}`);
  }
  console.log(`Total médicinales : ${PLANTS.filter((p) => p.functions.includes('MEDICINAL')).length}`);
}
const licenceOf = new Map<string, string>(overlays.map((o) => [o.source, o.licence]));
if (overlays.length) {
  console.log(
    `Imports : ${overlays.map((o) => o.source).join(', ')} → ${report.enrichedFields} champs complétés, ${report.added.length} plantes ajoutées, ${report.rejected.length} valeurs rejetées`,
  );
  writeFileSync(resolve(importsDir, 'merge-report.json'), JSON.stringify(report, null, 1));
  if (report.rejected.length) console.log(`  détail des rejets : packages/data/imports/merge-report.json`);
}

// Applique la nutrition Ciqual si l'import a été lancé (scripts/importers/ciqual.ts).
const ciqualPath = resolve(root, 'packages/data/imports/ciqual-food.json');
if (existsSync(ciqualPath)) {
  const { source, items } = JSON.parse(readFileSync(ciqualPath, 'utf8')) as {
    source: string;
    items: Record<string, { code: string; equivalent?: string; per100g: (typeof FOOD)[number]['per100g'] }>;
  };
  let n = 0;
  for (const f of FOOD) {
    const c = items[f.plantId];
    if (c) {
      f.per100g = c.per100g;
      f.source = `${f.source}; nutrition: ${source} ${c.code}${c.equivalent ? ` (valeurs du ${c.equivalent})` : ''}`;
      n++;
    }
  }
  console.log(`Ciqual appliqué à ${n} fiches`);
}

// Photos (scripts/importers/photos.ts) : métadonnées uniquement, l'app affiche et met en cache les miniatures.
const photosPath = resolve(root, 'packages/data/imports/photos.json');
if (existsSync(photosPath)) {
  const { items } = JSON.parse(readFileSync(photosPath, 'utf8')) as { items: Record<string, (typeof PLANTS)[number]['photo']> };
  let n = 0;
  for (const p of PLANTS) if (items[p.id]) { p.photo = items[p.id]; n++; }
  console.log(`Photos Wikimedia : ${n}/${PLANTS.length}`);
}
// Secours : photo de la fiche Permapeople (scripts/importers/permapeople.ts), créditée à Permapeople.org.
const ppPhotosPath = resolve(root, 'packages/data/imports/permapeople-photos.json');
if (existsSync(ppPhotosPath)) {
  const { items } = JSON.parse(readFileSync(ppPhotosPath, 'utf8')) as { items: Record<string, { url: string; pageUrl: string }> };
  let n = 0;
  for (const p of PLANTS) {
    const ph = !p.photo && items[binomial(p.latin)];
    if (!ph) continue;
    p.photo = { ...ph, author: 'Permapeople.org', license: 'CC BY-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/', source: 'permapeople' };
    n++;
  }
  console.log(`Photos Permapeople (secours) : ${n}`);
}
console.log(`Plantes avec photo : ${PLANTS.filter((p) => p.photo).length}/${PLANTS.length}`);

// Rendements estimés pour les plantes comestibles sans fiche alimentaire (scripts/importers/permapeople.ts → parties comestibles).
const FOOD_ALL = [...FOOD];
const partsPath = resolve(root, 'packages/data/imports/permapeople-food.json');
if (existsSync(partsPath)) {
  const { items } = JSON.parse(readFileSync(partsPath, 'utf8')) as { items: Record<string, string[]> };
  const known = new Set(FOOD.map((f) => f.plantId));
  for (const p of PLANTS) {
    // Pas de rendement pour une plante toxique : elle reste proposable pour ses autres rôles (brise-vent, haie…).
    if (toxicityInfo(p)?.level === 'danger') continue;
    const parts = !known.has(p.id) && p.functions.includes('EDIBLE') ? items[binomial(p.latin)] : undefined;
    const f = parts && estimateFood(p, parts);
    if (f) FOOD_ALL.push(f);
  }
  console.log(`Rendements estimés : ${FOOD_ALL.length - FOOD.length} plantes (en plus des ${FOOD.length} fiches vérifiées)`);
}

const bundle = { version: DATA_VERSION, generatedAt: new Date().toISOString(), plants: PLANTS, pairs: PAIRS, rules: RULES, food: FOOD_ALL, suppliers: SUPPLIERS };
const bundlePath = resolve(root, 'apps/mobile/assets/data/plants-bundle.json');
mkdirSync(dirname(bundlePath), { recursive: true });
writeFileSync(bundlePath, JSON.stringify(bundle));

// Pharmacopées (scripts/importers/pharmacopeia.ts) : fichier séparé, chargé à la demande par l'app.
const pharmaPath = resolve(importsDir, 'pharmacopeia.json');
if (existsSync(pharmaPath)) {
  const { sources, items } = JSON.parse(readFileSync(pharmaPath, 'utf8')) as {
    sources: { duke: string; tcm: string };
    items: Record<string, { uses: CareData['uses']; risks: { level: 'R2' | 'R3'; reason: string }[]; tcm?: CareData['tcm'] }>;
  };
  const ema = new Set(MEDICINAL_EMA.map((x) => x.toLowerCase()));
  // Parties médicinales renseignées par Permapeople (champ « Medicinal parts », rare).
  const ppParts = new Map<string, string>();
  const ppRaw = resolve(importsDir, 'permapeople/raw.json');
  if (existsSync(ppRaw)) {
    for (const r of JSON.parse(readFileSync(ppRaw, 'utf8')) as { scientific_name?: string; data?: { key: string; value: string }[] }[]) {
      const v = r.data?.find((d) => d.key === 'Medicinal parts')?.value;
      if (v && r.scientific_name) ppParts.set(binomial(r.scientific_name), v);
    }
  }
  const care: Record<string, CareData> = {};
  for (const p of PLANTS) {
    const key = binomial(p.latin);
    const it = items[key];
    const isEma = ema.has(key);
    if (!it && !isEma) continue;
    const reasons: string[] = [];
    let risk: CareData['risk'] = 'R0';
    const raise = (r: 'R2' | 'R3', why: string) => {
      if (r === 'R3' || risk === 'R0') risk = r;
      if (!reasons.includes(why)) reasons.push(why);
    };
    const tox = toxicityInfo(p);
    if (tox) raise(tox.level === 'danger' ? 'R3' : 'R2', tox.level === 'danger' ? `plante toxique${tox.text ? ` (${tox.text})` : ''}` : tox.text);
    for (const r of it?.risks ?? []) raise(r.level, r.reason);
    const src: string[] = [];
    if (it?.uses.length) src.push(sources.duke);
    if (it?.tcm) src.push(sources.tcm);
    if (isEma) src.push('Monographies de plantes médicinales de l’Union européenne (EMA/HMPC)');
    const parts = [...new Set([...partsFromPharmaName(it?.tcm?.pharmaName ?? ''), ...partsFromPermapeople(ppParts.get(key) ?? '')])];
    care[p.id] = { plantId: p.id, uses: it?.uses ?? [], ...(parts.length ? { parts } : {}), ...(it?.tcm ? { tcm: it.tcm } : {}), ...(isEma ? { ema: true } : {}), evidence: 'E1', risk, riskReasons: reasons, sources: src };
  }
  writeFileSync(resolve(root, 'apps/mobile/assets/data/pharmacopeia.json'), JSON.stringify({ version: DATA_VERSION, care }));
  const n = Object.values(care);
  console.log(`Pharmacopées : ${n.length} plantes (${n.filter((c) => c.parts).length} avec parties utilisées, ${n.filter((c) => c.tcm).length} en médecine chinoise, ${n.filter((c) => c.risk === 'R3').length} à risque élevé)`);
}

const q = (v: unknown): string => {
  if (v === undefined || v === null) return 'NULL';
  if (typeof v === 'number') return String(v);
  if (typeof v === 'boolean') return v ? 'true' : 'false';
  if (typeof v === 'object' && v && 'raw' in v) return (v as { raw: string }).raw;
  if (Array.isArray(v)) return `ARRAY[${v.map(q).join(',')}]::text[]`;
  return `'${String(v).replace(/'/g, "''")}'`;
};

const STRATA_SQL = (s: string[]) => ({ raw: `ARRAY[${s.map((x) => `'${x}'`).join(',')}]::stratum[]` });

const lines: string[] = ['-- Généré par packages/data/scripts/build.ts — ne pas éditer à la main', 'begin;'];
for (const p of PLANTS) {
  lines.push(
    `insert into plant (id, latin, common, family, strata, categories, functions, lifecycle, ph_min, ph_max, water, usda_min, alt_max, light, height_m, width_m, growth, years_to_maturity, hydromorphy_tolerance, invasive) values (` +
      [p.id, p.latin, p.common, p.family, STRATA_SQL(p.strata), p.categories, p.functions, p.lifecycle, p.phMin, p.phMax, p.water, p.usdaMin, p.altMax, p.light, p.height, p.width, p.growth, p.yearsToMaturity, p.hydromorphyTolerance, !!p.invasive]
        .map(q)
        .join(', ') +
      `) on conflict (id) do nothing;`,
  );
  if (p.photo) lines.push(`update plant set photo = ${q(JSON.stringify(p.photo))}::jsonb where id = ${q(p.id)};`);
  if (p.traits) lines.push(`update plant set traits = ${q(JSON.stringify(p.traits))}::jsonb where id = ${q(p.id)};`);
  for (const [field, source] of Object.entries(provenance[p.id] ?? { '*': p.source })) {
    if (source === DEFAULT_PROVENANCE) continue;
    lines.push(
      `insert into plant_trait_source (plant_id, field, source, licence) values (${[p.id, field, source, licenceOf.get(source) ?? 'interne'].map(q).join(', ')}) on conflict do nothing;`,
    );
  }
}
for (const r of PAIRS) {
  lines.push(
    `insert into plant_relation (plant_a, plant_b, type, strength, mechanism, confidence, source) values (${[r.a, r.b, r.type, r.strength, r.mechanism, r.confidence, 'curation-v0.1'].map(q).join(', ')}) on conflict do nothing;`,
  );
}
for (const rule of RULES) {
  lines.push(
    `insert into relation_rule (selector_from, selector_to, type, strength, mechanism, confidence) values (${q(JSON.stringify(rule.from))}::jsonb, ${q(JSON.stringify(rule.to))}::jsonb, ${[rule.type, rule.strength, rule.mechanism, rule.confidence].map(q).join(', ')});`,
  );
}
for (const f of FOOD_ALL) {
  lines.push(
    `insert into plant_food (plant_id, food_group, unit, yield_kg, edible_fraction, harvest_months, storage_months, kcal_100g, protein_100g, fat_100g, carbs_100g, source) values (${[f.plantId, f.group, f.unit, f.yieldKg, f.edibleFraction].map(q).join(', ')}, ARRAY[${f.harvestMonths.join(',')}]::smallint[], ${[f.storageMonths, f.per100g.kcal, f.per100g.protein, f.per100g.fat, f.per100g.carbs, f.source].map(q).join(', ')}) on conflict (plant_id) do update set yield_kg = excluded.yield_kg;`,
  );
}
for (const s of SUPPLIERS) {
  lines.push(
    `insert into supplier (id, name, kind, country, postal_code, city, place, geom, bio, open_pollinated, specialties, online, url, note, section, access, vegetal_local, active) values (${[s.id, s.name, s.kind, s.country, s.postalCode, s.city, s.place].map(q).join(', ')}, ${s.lat != null && s.lon != null ? `st_setsrid(st_makepoint(${s.lon}, ${s.lat}), 4326)` : 'NULL'}, ${[s.bio, s.openPollinated, s.specialties, s.online, s.url, s.note, s.section, s.access, !!s.vegetalLocal, s.active !== false].map(q).join(', ')}) on conflict (id) do update set postal_code = excluded.postal_code, city = excluded.city, place = excluded.place, geom = excluded.geom, bio = excluded.bio, note = excluded.note, access = excluded.access, active = excluded.active;`,
  );
}
lines.push('commit;');
writeFileSync(resolve(root, 'supabase/seed.sql'), lines.join('\n') + '\n');

console.log(`Base v${DATA_VERSION} : ${PLANTS.length} plantes, ${FOOD_ALL.length} fiches alimentaires, ${PAIRS.length} paires, ${RULES.length} règles`);
