/**
 * Conversion d'une fiche Permapeople (API v1, paires clé/valeur `data`) vers le format des plantes Guildes.
 * Clés et valeurs relevées sur l'export complet de décembre 2026 (9 171 fiches).
 * Une valeur absente reste absente : la fusion (packages/data/src/merge.ts) pose alors une valeur par défaut marquée « estimé ».
 */
import type { Category, Lifecycle, Light, PlantFunction, Stratum } from '@guildes/engine';
import type { ImportedPlant } from './common';

export interface PPPlant {
  id: number;
  type?: 'Plant' | 'Variety';
  parent_id?: number | null;
  name?: string;
  scientific_name?: string;
  description?: string;
  data?: { key: string; value: string }[];
}

/** Régions « Native to » (découpage WGSRPD) considérées comme européennes. */
const EUROPE = new Set([
  'France', 'Corse', 'Italy', 'Sicilia', 'Sardegna', 'Spain', 'Baleares', 'Portugal', 'Germany', 'Austria', 'Switzerland',
  'Belgium', 'Netherlands', 'Great Britain', 'Ireland', 'Denmark', 'Sweden', 'Norway', 'Finland', 'Iceland', 'Poland',
  'Czechoslovakia', 'Hungary', 'Yugoslavia', 'Greece', 'Kriti', 'Albania', 'Bulgaria', 'Romania', 'Baltic States',
  'Belarus', 'Ukraine', 'Krym', 'Central European Rus', 'East European Russia', 'North European Russi', 'South European Russi',
  'Northwest European R',
]);

const numbers = (v: string | undefined) => v?.match(/\d+(?:\.\d+)?/g)?.map(Number) ?? [];
const tokens = (v: string | undefined) => (v ?? '').toLowerCase().split(',').map((x) => x.trim()).filter(Boolean);

const LAYER: Record<string, Stratum> = {
  'tall trees': 'CANOPY',
  trees: 'SUBCANOPY',
  shrubs: 'SHRUB',
  vines: 'CLIMBER',
  herbs: 'HERBACEOUS',
  'ground cover': 'GROUNDCOVER',
  roots: 'RHIZOSPHERE',
};
const WOODY: Stratum[] = ['CANOPY', 'SUBCANOPY', 'SHRUB', 'CLIMBER'];

function lifecycleOf(v: string | undefined): Lifecycle | undefined {
  const t = tokens(v);
  if (t.includes('perennial')) return 'PERENNIAL';
  if (t.includes('biennial')) return 'BIENNIAL';
  if (t.includes('annual')) return 'ANNUAL';
  return undefined;
}

/** Strate : champ « Layer », sinon déduite du cycle (annuelle = herbacée) ou de la hauteur quand elle ne laisse pas de doute. */
function strataOf(layer: string | undefined, lifecycle: Lifecycle | undefined, height: number | undefined): Stratum[] | undefined {
  const s = tokens(layer).map((t) => LAYER[t]).filter((x): x is Stratum => !!x);
  if (s.length) {
    // « Trees » de plus de 15 m : canopée.
    return [...new Set(s.map((x) => (x === 'SUBCANOPY' && (height ?? 0) >= 15 ? 'CANOPY' : x)))];
  }
  if (lifecycle === 'ANNUAL' || lifecycle === 'BIENNIAL') return ['HERBACEOUS'];
  if (height == null) return undefined;
  if (height >= 15) return ['CANOPY'];
  if (height >= 8) return ['SUBCANOPY'];
  if (height <= 1) return ['HERBACEOUS'];
  return undefined; // entre 1 et 8 m sans strate : arbuste ou grande herbacée, on ne devine pas
}

/** Eau 1 (très sec) … 5 (très humide) et tolérance à l'engorgement. */
function waterOf(v: string | undefined): { water?: ImportedPlant['water']; hydromorphyTolerance?: ImportedPlant['hydromorphyTolerance'] } {
  const t = tokens(v);
  if (!t.length) return {};
  const has = (k: string) => t.includes(k);
  if (has('water')) return { water: 5, hydromorphyTolerance: 2 };
  if (has('wet') && !has('moist')) return { water: 5, hydromorphyTolerance: 2 };
  if (has('wet') && has('dry')) return { water: 3, hydromorphyTolerance: 1 };
  if (has('wet')) return { water: 4, hydromorphyTolerance: 1 };
  if (has('dry') || has('low')) return { water: 2, hydromorphyTolerance: 0 };
  return { water: 3, hydromorphyTolerance: 0 };
}

function lightOf(v: string | undefined): Light[] | undefined {
  const l = (v ?? '').toLowerCase();
  const out: Light[] = [];
  if (l.includes('full sun')) out.push('SUN');
  if (l.includes('partial')) out.push('PART');
  if (l.includes('full shade')) out.push('SHADE');
  return out.length ? out : undefined;
}

/** Photo de la fiche (miniature ~300 px), sauf l'image générique « blank » des fiches sans photo. */
export function photoOf(p: PPPlant & { link?: string; images?: { thumb?: string | null } }): { url: string; pageUrl: string } | undefined {
  const url = p.images?.thumb;
  if (!url || /blank/i.test(url) || p.type === 'Variety') return undefined;
  return { url, pageUrl: `https://permapeople.org${p.link ?? ''}` };
}

export function nativeOf(v: string | undefined): 'FR' | 'EUROPE' | 'EXOTIC' | undefined {
  const regions = (v ?? '').split(',').map((x) => x.trim()).filter(Boolean);
  if (!regions.length) return undefined;
  if (regions.includes('France') || regions.includes('Corse')) return 'FR';
  if (regions.some((r) => EUROPE.has(r))) return 'EUROPE';
  return 'EXOTIC';
}

/**
 * Fiche Permapeople → enregistrement d'import. `undefined` si la fiche est inutilisable en France :
 * variété (sa plante mère porte les données), pas de nom latin, ou vivace sans rusticité connue et non européenne
 * (souvent tropicale : une rusticité par défaut la ferait proposer à tort).
 */
export function toRecord(p: PPPlant, frName?: string): ImportedPlant | undefined {
  if (p.type === 'Variety' || !p.scientific_name?.trim()) return undefined;
  const d = new Map((p.data ?? []).map((x) => [x.key, x.value]));
  const lifecycle = lifecycleOf(d.get('Life cycle'));
  const height = numbers(d.get('Height'))[0];
  const zones = numbers(d.get('USDA Hardiness zone'));
  const native = nativeOf(d.get('Native to'));
  if (lifecycle !== 'ANNUAL' && !zones.length && native !== 'FR' && native !== 'EUROPE') return undefined;

  const rec: ImportedPlant = { latin: p.scientific_name.trim(), common: frName ?? p.name?.trim() };
  const family = d.get('Family')?.trim();
  if (family) rec.family = family;
  const strata = strataOf(d.get('Layer'), lifecycle, height);
  if (strata) rec.strata = strata;
  rec.lifecycle = lifecycle ?? (strata?.some((s) => WOODY.includes(s)) ? 'PERENNIAL' : undefined);
  if (height != null && height > 0) rec.height = height;
  // Délai avant pleine production (absent de Permapeople) : ordre de grandeur selon la strate.
  const s0 = strata?.[0];
  if (lifecycle === 'ANNUAL' || lifecycle === 'BIENNIAL') rec.yearsToMaturity = 0;
  else if (s0) rec.yearsToMaturity = s0 === 'CANOPY' ? 10 : s0 === 'SUBCANOPY' ? 6 : s0 === 'SHRUB' || s0 === 'CLIMBER' ? 3 : 2;
  const width = numbers(d.get('Width'))[0];
  if (width != null && width > 0) rec.width = width;
  Object.assign(rec, waterOf(d.get('Water requirement')));
  rec.light = lightOf(d.get('Light requirement'));
  const ph = numbers(d.get('Soil pH'));
  if (ph.length >= 2) [rec.phMin, rec.phMax] = [Math.min(...ph), Math.max(...ph)];
  // Annuelle : pas de contrainte d'hiver (même convention que la base curée).
  if (lifecycle === 'ANNUAL') rec.usdaMin = 1;
  else if (zones.length) rec.usdaMin = Math.min(...zones);
  const growth = tokens(d.get('Growth'))[0];
  if (growth === 'fast' || growth === 'medium' || growth === 'slow') rec.growth = growth.toUpperCase() as ImportedPlant['growth'];

  const utility = (d.get('Utility') ?? '').toLowerCase();
  const edible = /^(true|yes)$/i.test(d.get('Edible') ?? '');
  const parts = tokens(d.get('Edible parts'));
  const functions = new Set<PlantFunction>();
  if (edible) functions.add('EDIBLE');
  if (utility.includes('nitrogen fixer')) functions.add('NITROGEN_FIXER');
  if (utility.includes('ground cover')) functions.add('GROUNDCOVER');
  if (utility.includes('hedgerow') || utility.includes('windbreak') || utility.includes('wind breaker')) functions.add('WINDBREAK');
  if (utility.includes('pest control')) functions.add('PEST_REPELLENT');
  if (utility.includes('dynamic accumulator')) functions.add('DYNAMIC_ACCUMULATOR');
  if (utility.includes('biomass')) functions.add('MULCH');
  if (utility.includes('essential oil') || utility.includes('fragrance')) functions.add('AROMATIC');
  if (d.has('Medicinal')) functions.add('MEDICINAL');
  rec.functions = [...functions];

  const categories = new Set<Category>();
  const woody = !!strata?.some((s) => WOODY.includes(s));
  if (edible && woody && parts.some((x) => x === 'fruit' || x === 'nut' || x === 'nuts')) categories.add('FRUITIER');
  // « Légume » : cultures annuelles ou bisannuelles du potager. Une vivace sauvage aux feuilles comestibles n'en est pas un
  // (sinon les règles « fixateur d'azote → légume » relient chaque fixateur à des milliers de plantes).
  const vegetable = lifecycle === 'ANNUAL' || lifecycle === 'BIENNIAL';
  if (edible && !woody && vegetable && parts.some((x) => ['leaves', 'root', 'fruit', 'seed', 'shoots', 'stem', 'seedpod', 'flowers'].includes(x))) categories.add('LEGUME');
  if (functions.has('NITROGEN_FIXER') || functions.has('GROUNDCOVER')) categories.add('SERVICE');
  if (functions.has('MEDICINAL') || functions.has('AROMATIC')) categories.add('PPAM');
  rec.categories = [...categories];

  const warning = d.get('Warning')?.trim();
  rec.traits = {
    ...(native ? { native } : {}),
    ...(warning && !/^weed potential$/i.test(warning) ? { toxicity: warning } : {}),
  };
  if (!Object.keys(rec.traits).length) delete rec.traits;
  for (const k of Object.keys(rec) as (keyof ImportedPlant)[]) if (rec[k] === undefined) delete rec[k];
  return rec;
}
