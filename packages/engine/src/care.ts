/**
 * Pharmacopées : usages médicinaux d'une plante par tradition, systèmes du corps concernés, médecine chinoise,
 * niveaux de preuve et de risque. Information, jamais prescription.
 */

/** Systèmes du corps : principale entrée de recherche (« Jardin de soins »). */
export type BodySystem =
  | 'NERVEUX'
  | 'CARDIO'
  | 'RESPIRATOIRE'
  | 'DIGESTIF'
  | 'IMMUNITAIRE'
  | 'URINAIRE'
  | 'MUSCULO'
  | 'ENDOCRINIEN'
  | 'CUTANE'
  | 'REPRODUCTEUR'
  | 'HEPATO'
  | 'SENSORIEL';

export const BODY_SYSTEMS: BodySystem[] = ['NERVEUX', 'RESPIRATOIRE', 'DIGESTIF', 'CUTANE', 'IMMUNITAIRE', 'CARDIO', 'URINAIRE', 'MUSCULO', 'HEPATO', 'REPRODUCTEUR', 'ENDOCRINIEN', 'SENSORIEL'];

export const BODY_SYSTEM_LABEL_FR: Record<BodySystem, string> = {
  NERVEUX: 'Sommeil, stress, nerfs',
  CARDIO: 'Cœur et circulation',
  RESPIRATOIRE: 'Respiration, toux',
  DIGESTIF: 'Digestion, transit',
  IMMUNITAIRE: 'Défenses, fièvre',
  URINAIRE: 'Reins et vessie',
  MUSCULO: 'Articulations, muscles',
  ENDOCRINIEN: 'Métabolisme',
  CUTANE: 'Peau, plaies',
  REPRODUCTEUR: 'Cycle féminin, fertilité',
  HEPATO: 'Foie et bile',
  SENSORIEL: 'Yeux, oreilles, bouche',
};

/** Traditions (regroupées par région d'après le pays de l'usage). */
export type Tradition = 'CHINE' | 'INDE' | 'EUROPE' | 'MOYEN_ORIENT' | 'AMERIQUES' | 'AFRIQUE' | 'ASIE_PACIFIQUE' | 'AUTRE';

export const TRADITION_LABEL_FR: Record<Tradition, string> = {
  CHINE: 'Médecine chinoise',
  INDE: 'Inde (ayurveda, siddha…)',
  EUROPE: 'Europe et Méditerranée',
  MOYEN_ORIENT: 'Moyen-Orient (unani…)',
  AMERIQUES: 'Amériques',
  AFRIQUE: 'Afrique',
  ASIE_PACIFIQUE: 'Asie du Sud-Est et Pacifique',
  AUTRE: 'Origine non précisée',
};

export interface CareUse {
  tradition: Tradition;
  systems: BodySystem[];
  /** Propriétés normalisées en français (sédative, expectorante…). */
  properties: string[];
}

/** Médecine traditionnelle chinoise (TCM-MKG). */
export interface TcmInfo {
  pinyin: string;
  hanzi: string;
  /** froide, fraîche, neutre, tiède, chaude */
  nature?: string;
  flavors: string[];
  meridians: string[];
  /** Nom pharmaceutique latin (ex. « Fructus Lycii »), quand la source ne donne pas le nom botanique. */
  pharmaName?: string;
}

/** E0 non évalué ; E1 usage traditionnel documenté. E2–E5 : réservés aux sources d'études (non encore importées). */
export type EvidenceLevel = 'E0' | 'E1' | 'E2' | 'E3' | 'E4' | 'E5';
/** R0 non évalué ; R2 précautions ; R3 risque élevé. R1 n'est jamais attribué sans source. */
export type RiskLevel = 'R0' | 'R1' | 'R2' | 'R3' | 'R4';

/** Partie de la plante employée comme remède. */
export type PlantPart = 'root' | 'rhizome' | 'bulb' | 'bark' | 'wood' | 'stem' | 'leaf' | 'flower' | 'fruit' | 'peel' | 'seed' | 'aerial' | 'resin' | 'whole';

export const PART_LABEL_FR: Record<PlantPart, string> = {
  root: 'racine',
  rhizome: 'rhizome',
  bulb: 'bulbe',
  bark: 'écorce',
  wood: 'bois',
  stem: 'tige',
  leaf: 'feuille',
  flower: 'fleur',
  fruit: 'fruit',
  peel: 'écorce du fruit',
  seed: 'graine',
  aerial: 'parties aériennes',
  resin: 'résine',
  whole: 'plante entière',
};

export interface CareData {
  plantId: string;
  uses: CareUse[];
  /** Parties employées, quand une source les précise (absent sinon). */
  parts?: PlantPart[];
  tcm?: TcmInfo;
  /** Espèce avec une monographie européenne (EMA/HMPC). */
  ema?: boolean;
  evidence: EvidenceLevel;
  risk: RiskLevel;
  riskReasons: string[];
  sources: string[];
}

export const EVIDENCE_LABEL_FR: Record<EvidenceLevel, string> = {
  E0: 'Non évalué',
  E1: 'Usage traditionnel documenté',
  E2: 'Études in vitro',
  E3: 'Études animales',
  E4: 'Données cliniques préliminaires',
  E5: 'Données cliniques solides',
};

export const RISK_LABEL_FR: Record<RiskLevel, string> = {
  R0: 'Risque non évalué',
  R1: 'Risque faible',
  R2: 'Précautions',
  R3: 'Risque élevé',
  R4: 'Toxicité grave',
};

/** Systèmes couverts par une plante, toutes traditions confondues, avec le nombre de traditions concordantes. */
export function careSystems(c: CareData): Map<BodySystem, number> {
  const out = new Map<BodySystem, number>();
  for (const u of c.uses) for (const s of new Set(u.systems)) out.set(s, (out.get(s) ?? 0) + 1);
  return out;
}

/**
 * Intérêt d'une plante pour un jardin de soins : besoins couverts (une tradition de plus qui concorde renforce
 * l'usage), monographie européenne en bonus ; risque élevé fortement pénalisé. Sans besoin choisi : tous comptent.
 */
export function careScore(c: CareData | undefined, needs: BodySystem[] = []): number {
  if (!c) return 0;
  const sys = careSystems(c);
  const wanted = needs.length ? needs : BODY_SYSTEMS;
  let s = 0;
  for (const n of wanted) {
    const k = sys.get(n);
    if (k) s += 1 + Math.log2(1 + k) * 0.5;
  }
  if (!needs.length) s = Math.min(s, 6); // sans besoin précis, une plante « à tout faire » ne doit pas tout écraser
  if (c.ema) s += 0.8;
  if (c.risk === 'R3' || c.risk === 'R4') s -= 4;
  else if (c.risk === 'R2') s -= 0.5;
  return s;
}
