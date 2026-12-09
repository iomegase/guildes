// Types partagés app mobile / serveur / scripts.

export const STRATA = [
  'CANOPY',
  'SUBCANOPY',
  'SHRUB',
  'HERBACEOUS',
  'GROUNDCOVER',
  'RHIZOSPHERE',
  'CLIMBER',
] as const;
export type Stratum = (typeof STRATA)[number];

export const STRATUM_LABEL_FR: Record<Stratum, string> = {
  CANOPY: 'Canopée',
  SUBCANOPY: 'Sous-canopée / petits arbres',
  SHRUB: 'Arbustes',
  HERBACEOUS: 'Herbacées',
  GROUNDCOVER: 'Couvre-sol',
  RHIZOSPHERE: 'Rhizosphère / racines',
  CLIMBER: 'Grimpantes',
};

export type Category = 'LEGUME' | 'FRUITIER' | 'PPAM' | 'SERVICE' | 'ORNEMENT';

export type PlantFunction =
  | 'NITROGEN_FIXER'
  | 'DYNAMIC_ACCUMULATOR'
  | 'MELLIFEROUS'
  | 'EDIBLE'
  | 'MEDICINAL'
  | 'AROMATIC'
  | 'WINDBREAK'
  | 'MULCH'
  | 'PEST_REPELLENT'
  | 'BENEFICIAL_ATTRACTOR'
  | 'GROUNDCOVER';

export type Light = 'SUN' | 'PART' | 'SHADE';
export type Lifecycle = 'ANNUAL' | 'BIENNIAL' | 'PERENNIAL';
export type Growth = 'SLOW' | 'MEDIUM' | 'FAST';

export interface Plant {
  id: string;
  latin: string;
  common: string;
  family: string;
  /** Strate principale en premier. */
  strata: Stratum[];
  categories: Category[];
  functions: PlantFunction[];
  lifecycle: Lifecycle;
  phMin: number;
  phMax: number;
  /** Besoin en eau 1 (très sec) … 5 (très humide). */
  water: 1 | 2 | 3 | 4 | 5;
  /** Zone USDA minimale (rusticité). Annuelles : 1 (pas de contrainte d'hiver). */
  usdaMin: number;
  /** Altitude max conseillée (m), si connue. */
  altMax?: number;
  light: Light[];
  /** Hauteur et largeur adultes (m). */
  height: number;
  width: number;
  growth: Growth;
  yearsToMaturity: number;
  /** Tolérance à l'hydromorphie : 0 aucune, 1 temporaire, 2 forte. */
  hydromorphyTolerance: 0 | 1 | 2;
  invasive?: boolean;
  /** Traits complémentaires (optionnels — alimentent le score de fiabilité). */
  traits?: PlantTraits;
  /** Photo sous licence libre (Wikimedia Commons…), avec attribution obligatoire. */
  photo?: PlantPhoto;
  /** Champs remplis par une valeur par défaut faute de donnée (ex. pH d'une plante importée) : affichés « estimé ». */
  estimated?: string[];
  /** Provenance des données (champ par champ côté base ; ici source globale du seed). */
  source: string;
}

export interface PlantPhoto {
  /** Miniature (~480 px) à afficher. */
  url: string;
  /** Page de la photo (attribution, licence complète). */
  pageUrl: string;
  author: string;
  license: string;
  licenseUrl?: string;
  source: 'wikimedia-commons' | 'tela-botanica' | 'gbif' | 'permapeople' | 'user';
}

export type Pollination = 'SELF' | 'PARTIAL' | 'CROSS' | 'DIOECIOUS';
export type RootSystem = 'TAP' | 'FIBROUS' | 'SPREADING' | 'TUBEROUS' | 'RHIZOME';
export type RootDepth = 'SHALLOW' | 'MEDIUM' | 'DEEP';
export type Succession = 'PIONEER' | 'INTERMEDIATE' | 'MATURE';
export type Nativeness = 'FR' | 'EUROPE' | 'EXOTIC';
export type Propagation = 'SEED' | 'CUTTING' | 'LAYERING' | 'DIVISION' | 'GRAFT' | 'SUCKER';

export interface PlantTraits {
  /** SELF autofertile, PARTIAL partiellement, CROSS pollinisateur requis, DIOECIOUS pieds mâle et femelle. */
  pollination?: Pollination;
  rootSystem?: RootSystem;
  rootDepth?: RootDepth;
  floweringMonths?: number[];
  /** Floraison précoce sensible aux gelées tardives. */
  lateFrostSensitive?: boolean;
  succession?: Succession;
  native?: Nativeness;
  /** 0 faible, 1 moyenne, 2 forte. */
  droughtTolerance?: 0 | 1 | 2;
  windTolerance?: 0 | 1 | 2;
  propagation?: Propagation[];
  /** Parties toxiques / précautions. */
  toxicity?: string;
  gbifKey?: number;
  taxrefId?: number;
}

export type RelationType = 'COMPANION' | 'ANTAGONIST';
export type Confidence = 'SCIENTIFIC' | 'OBSERVED' | 'TRADITIONAL';

export interface PlantRelation {
  a: string;
  b: string;
  type: RelationType;
  /** 1 faible, 2 moyen, 3 fort. Un antagonisme ≥ 2 est bloquant dans une guilde. */
  strength: 1 | 2 | 3;
  mechanism: string;
  confidence: Confidence;
}

/** Sélecteur pour les règles génériques (famille, genre, fonction…). */
export interface Selector {
  id?: string;
  genus?: string;
  family?: string;
  fn?: PlantFunction;
  category?: Category;
  /** Exclut les plantes de cette catégorie (ex. mellifère mais pas fruitière). */
  notCategory?: Category;
  stratum?: Stratum;
  lifecycle?: Lifecycle;
  woody?: boolean;
}

export interface RelationRule {
  from: Selector;
  to: Selector;
  type: RelationType;
  strength: 1 | 2 | 3;
  mechanism: string;
  confidence: Confidence;
}

export interface SiteConditions {
  ph?: number;
  /** Zone USDA (ex. 7.5 = 7b). */
  usdaZone?: number;
  altitude?: number;
  /** Pluie annuelle (mm). */
  annualRain?: number;
  /** Pluie juin-août (mm). */
  summerRain?: number;
  /** Exposition en degrés (0 = nord, 180 = sud), sens de la pente descendante. */
  aspectDeg?: number;
  slopeDeg?: number;
  /** Modificateur local d'humidité −2 … +2 (mare, zone humide…). */
  humidityModifier?: number;
  /** Hydromorphie du sol 0 … 2. */
  hydromorphy?: 0 | 1 | 2;
}

export interface FilterOptions {
  usePh: boolean;
  useClimate: boolean;
  useAltitude: boolean;
  useWater: boolean;
}

export const DEFAULT_FILTERS: FilterOptions = {
  usePh: true,
  useClimate: true,
  useAltitude: true,
  useWater: true,
};

export interface Reason {
  code:
    | 'PH_LOW'
    | 'PH_HIGH'
    | 'PH_EDGE'
    | 'TOO_COLD'
    | 'COLD_EDGE'
    | 'TOO_HIGH'
    | 'TOO_DRY'
    | 'DRYISH'
    | 'TOO_WET'
    | 'NEEDS_WET_SOIL'
    | 'LOW_LIGHT'
    | 'LATE_FROST'
    | 'DROUGHT'
    | 'INVASIVE'
    | 'TOXIC';
  severity: 'exclude' | 'warn' | 'info';
  message: string;
}

export interface MatchResult {
  plant: Plant;
  score: number;
  status: 'ok' | 'warning' | 'excluded';
  reasons: Reason[];
}
