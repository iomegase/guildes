/**
 * Fusion des imports (USDA, Baseflor, PFAF, Permapeople…) avec la base curée.
 * Utilisée par scripts/build.ts (la base de l'app) et par scripts/importers/merge.ts (rapport).
 *
 * Règles :
 *  - appariement par binôme latin ; TOUTES les plantes curées d'un binôme sont enrichies (variétés : chou, brocoli…) ;
 *  - un champ curé n'est remplacé que si la source est « préférée » ; sinon seuls les champs vides sont complétés ;
 *  - `traits` est fusionné champ par champ ;
 *  - toute valeur hors bornes est rejetée et signalée, sans bloquer le reste de la fiche ;
 *  - plante inconnue : ajoutée si strate et hauteur sont valides ; pH absent → plage de jardin 5,5-7,5 (« défaut »),
 *    pH à moitié renseigné ou incohérent → rejet ; id unique tiré du binôme ;
 *  - provenance conservée champ par champ ; les plantes d'entrée ne sont jamais modifiées.
 */
import { STRATA, type Plant, type PlantTraits } from '@guildes/engine';

export type OverlayRecord = Partial<Omit<Plant, 'id' | 'source'>> & { latin: string };

export interface PlantOverlay {
  source: string;
  licence: string;
  importedAt: string;
  records: OverlayRecord[];
}

export interface MergeReport {
  added: string[];
  enrichedFields: number;
  rejected: { source: string; latin: string; field?: string; reason: string }[];
}

/** Provenance d'une valeur par défaut posée à la création d'une plante : une source pourra la remplacer. */
export const DEFAULT_PROVENANCE = 'défaut';

export interface MergeResult {
  plants: Plant[];
  /** plantId → champ → source ('*' = source de la fiche ; 'défaut' = valeur par défaut, remplaçable). */
  provenance: Record<string, Record<string, string>>;
  report: MergeReport;
}

/** Nom latin normalisé « genre espèce » (sans auteur ni variété) ; hybrides « genre x espèce ». */
export function binomial(latin: string): string {
  const parts = latin.replace(/[×x]\s+/, 'x ').split(/\s+/);
  if (parts[1] === 'x') return `${parts[0]} x ${parts[2] ?? ''}`.trim().toLowerCase();
  return `${parts[0]} ${parts[1] ?? ''}`.trim().toLowerCase();
}

/** Un fichier de packages/data/imports est une source de plantes s'il a `source` et `records` (pas photos.json, etc.). */
export function isPlantOverlay(x: unknown): x is PlantOverlay {
  return !!x && typeof x === 'object' && !Array.isArray(x) && typeof (x as PlantOverlay).source === 'string' && Array.isArray((x as PlantOverlay).records);
}

// ---------------------------------------------------------------- Validation

const oneOf = (allowed: readonly unknown[]) => (v: unknown) => allowed.includes(v);
const listOf = (allowed: readonly unknown[], nonEmpty = false) => (v: unknown) =>
  Array.isArray(v) && (!nonEmpty || v.length > 0) && v.every((x) => allowed.includes(x));
const range = (min: number, max: number, int = false) => (v: unknown) =>
  typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max && (!int || Number.isInteger(v));
const text = (v: unknown) => typeof v === 'string' && v.trim().length > 0;

const FIELD_RULES: Partial<Record<keyof Plant, (v: unknown) => boolean>> = {
  common: text,
  family: text,
  strata: listOf(STRATA, true),
  categories: listOf(['LEGUME', 'FRUITIER', 'PPAM', 'SERVICE', 'ORNEMENT']),
  functions: listOf(['NITROGEN_FIXER', 'DYNAMIC_ACCUMULATOR', 'MELLIFEROUS', 'EDIBLE', 'MEDICINAL', 'AROMATIC', 'WINDBREAK', 'MULCH', 'PEST_REPELLENT', 'BENEFICIAL_ATTRACTOR', 'GROUNDCOVER']),
  lifecycle: oneOf(['ANNUAL', 'BIENNIAL', 'PERENNIAL']),
  phMin: range(3.5, 9),
  phMax: range(3.5, 9),
  water: range(1, 5, true),
  usdaMin: range(1, 13),
  altMax: range(1, 5000),
  light: listOf(['SUN', 'PART', 'SHADE'], true),
  height: range(0.01, 60),
  width: range(0.01, 60),
  growth: oneOf(['SLOW', 'MEDIUM', 'FAST']),
  yearsToMaturity: range(0, 50),
  hydromorphyTolerance: oneOf([0, 1, 2]),
  invasive: (v) => typeof v === 'boolean',
};

const TRAIT_RULES: Partial<Record<keyof PlantTraits, (v: unknown) => boolean>> = {
  pollination: oneOf(['SELF', 'PARTIAL', 'CROSS', 'DIOECIOUS']),
  rootDepth: oneOf(['SHALLOW', 'MEDIUM', 'DEEP']),
  succession: oneOf(['PIONEER', 'INTERMEDIATE', 'MATURE']),
  native: oneOf(['FR', 'EUROPE', 'EXOTIC']),
  droughtTolerance: oneOf([0, 1, 2]),
  windTolerance: oneOf([0, 1, 2]),
  floweringMonths: (v) => Array.isArray(v) && v.length > 0 && v.every((m) => Number.isInteger(m) && m >= 1 && m <= 12),
  lateFrostSensitive: (v) => typeof v === 'boolean',
  toxicity: text,
  gbifKey: range(1, Number.MAX_SAFE_INTEGER, true),
  taxrefId: range(1, Number.MAX_SAFE_INTEGER, true),
};

/** Champs d'un enregistrement que la fusion ne reprend jamais. */
const IGNORED = new Set(['latin', 'id', 'source', 'provenance', 'photo']);

// ---------------------------------------------------------------- Fusion

const clone = (p: Plant): Plant => JSON.parse(JSON.stringify(p));

export function mergePlants(curated: Plant[], overlays: PlantOverlay[], opts: { prefer?: string } = {}): MergeResult {
  const plants = curated.map(clone);
  const provenance: MergeResult['provenance'] = Object.fromEntries(plants.map((p) => [p.id, { '*': p.source }]));
  const report: MergeReport = { added: [], enrichedFields: 0, rejected: [] };
  const byKey = new Map<string, Plant[]>();
  for (const p of plants) byKey.set(binomial(p.latin), [...(byKey.get(binomial(p.latin)) ?? []), p]);
  const ids = new Set(plants.map((p) => p.id));

  for (const o of overlays) {
    const reject = (latin: string, reason: string, field?: string) => report.rejected.push({ source: o.source, latin, field, reason });
    for (const rec of o.records) {
      if (!rec || typeof rec.latin !== 'string' || !rec.latin.trim()) {
        reject(String(rec?.latin ?? '?'), 'nom latin manquant');
        continue;
      }
      const valid = validFields(rec, (field, reason) => reject(rec.latin, reason, field));
      const key = binomial(rec.latin);
      const targets = byKey.get(key);
      if (targets) {
        for (const p of targets) report.enrichedFields += enrich(p, valid, o.source, o.source === opts.prefer, provenance[p.id], (f, r) => reject(rec.latin, r, f));
        continue;
      }
      const added = createPlant(rec.latin, key, valid, o.source, ids);
      if (typeof added === 'string') {
        reject(rec.latin, added);
        continue;
      }
      plants.push(added.plant);
      ids.add(added.plant.id);
      byKey.set(key, [added.plant]);
      provenance[added.plant.id] = { '*': o.source, ...Object.fromEntries(added.defaulted.map((k) => [k, DEFAULT_PROVENANCE])) };
      report.added.push(added.plant.id);
    }
  }
  return { plants, provenance, report };
}

/** Garde les champs valides d'un enregistrement ; signale les autres. */
function validFields(rec: OverlayRecord, onReject: (field: string, reason: string) => void): Partial<Plant> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(rec)) {
    if (IGNORED.has(k) || v == null) continue;
    if (k === 'traits') {
      const traits: Record<string, unknown> = {};
      for (const [tk, tv] of Object.entries(v as Record<string, unknown>)) {
        if (tv == null) continue;
        const rule = TRAIT_RULES[tk as keyof PlantTraits];
        if (rule && !rule(tv)) onReject(`traits.${tk}`, `valeur hors bornes : ${JSON.stringify(tv)}`);
        else traits[tk] = tv;
      }
      if (Object.keys(traits).length) out.traits = traits;
      continue;
    }
    const rule = FIELD_RULES[k as keyof Plant];
    if (!rule) continue; // champ inconnu : ignoré
    if (!rule(v)) onReject(k, `valeur hors bornes : ${JSON.stringify(v)}`);
    else out[k] = v;
  }
  return out as Partial<Plant>;
}

/** Complète (ou remplace, si source préférée) les champs d'une plante. Renvoie le nombre de champs écrits. */
function enrich(p: Plant, fields: Partial<Plant>, source: string, preferred: boolean, prov: Record<string, string>, onReject: (field: string, reason: string) => void): number {
  const bag = p as unknown as Record<string, unknown>;
  const before = { phMin: p.phMin, phMax: p.phMax, provMin: prov.phMin, provMax: prov.phMax };
  let n = 0;
  for (const [k, v] of Object.entries(fields)) {
    if (k === 'traits') {
      const traits = (p.traits ??= {}) as Record<string, unknown>;
      for (const [tk, tv] of Object.entries(v as Record<string, unknown>)) {
        if (traits[tk] != null && !preferred) continue;
        traits[tk] = tv;
        prov[`traits.${tk}`] = source;
        n++;
      }
      continue;
    }
    if (bag[k] != null && !preferred && prov[k] !== DEFAULT_PROVENANCE) continue;
    bag[k] = v;
    prov[k] = source;
    n++;
  }
  if (p.phMin >= p.phMax) {
    // Une source ne doit pas produire une plage de pH impossible en remplaçant une seule borne.
    Object.assign(p, { phMin: before.phMin, phMax: before.phMax });
    if (before.provMin) prov.phMin = before.provMin;
    else delete prov.phMin;
    if (before.provMax) prov.phMax = before.provMax;
    else delete prov.phMax;
    onReject('phMin/phMax', 'plage de pH incohérente après fusion : valeurs curées conservées');
  }
  return n;
}

function createPlant(latin: string, key: string, f: Partial<Plant>, source: string, ids: Set<string>): { plant: Plant; defaulted: string[] } | string {
  if (!f.strata) return 'plante inconnue sans strate valide : non ajoutée';
  if ((f.phMin == null) !== (f.phMax == null) || (f.phMin != null && f.phMax != null && f.phMin >= f.phMax)) return 'plante inconnue sans plage de pH valide : non ajoutée';
  if (f.height == null) return 'plante inconnue sans hauteur valide : non ajoutée';
  const slug = key.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  let id = slug;
  for (let i = 2; ids.has(id); i++) id = `${slug}-${i}`;
  const defaults: Partial<Plant> = {
    phMin: 5.5,
    phMax: 7.5,
    common: latin,
    family: 'Inconnue',
    categories: [],
    functions: [],
    lifecycle: 'PERENNIAL',
    water: 3,
    usdaMin: 6,
    light: ['SUN'],
    width: f.height,
    growth: 'MEDIUM',
    yearsToMaturity: 3,
    hydromorphyTolerance: 0,
  };
  const defaulted = Object.keys(defaults).filter((k) => (f as Record<string, unknown>)[k] == null);
  const plant = {
    ...defaults,
    ...f,
    id,
    latin,
    strata: f.strata,
    height: f.height,
    source,
  } as Plant;
  return { plant, defaulted };
}
