/**
 * Module de conseils : sol (pH), préparation MSV, paillage, compost, calendrier de plantation,
 * gestes de plantation et plan d'action sur 3 ans.
 * Toutes les doses sont des FOURCHETTES INDICATIVES : une analyse de sol reste recommandée.
 */
import type { Plant, Stratum } from './types';

export type Texture = 'SABLEUX' | 'LIMONEUX' | 'ARGILEUX';

export const TEXTURE_LABEL_FR: Record<Texture, string> = { SABLEUX: 'Sableux / léger', LIMONEUX: 'Limoneux / équilibré', ARGILEUX: 'Argileux / lourd' };

// ---------------------------------------------------------------- pH

/** Plage de pH visée pour un ensemble de plantes (priorité aux vivaces et ligneux). */
export function targetPhRange(plants: Plant[]): { min: number; max: number; outliers: Plant[] } {
  const core = plants.filter((p) => p.lifecycle === 'PERENNIAL');
  const set = core.length ? core : plants;
  if (!set.length) return { min: 6, max: 7, outliers: [] };
  let min = Math.max(...set.map((p) => p.phMin));
  let max = Math.min(...set.map((p) => p.phMax));
  if (min > max) {
    // Pas d'intersection : on vise la médiane des plages et on signale les plantes hors plage.
    const mids = set.map((p) => (p.phMin + p.phMax) / 2).sort((a, b) => a - b);
    const m = mids[Math.floor(mids.length / 2)];
    min = Math.round((m - 0.4) * 10) / 10;
    max = Math.round((m + 0.4) * 10) / 10;
  }
  const outliers = plants.filter((p) => p.phMax < min || p.phMin > max);
  return { min, max, outliers };
}

export interface Product {
  name: string;
  /** kg pour 100 m² (fourchette). */
  per100m2: [number, number];
  total?: [number, number];
  when: string;
  note: string;
}

export interface PhAdvice {
  direction: 'UP' | 'DOWN' | 'NONE';
  delta: number;
  products: Product[];
  years: number;
  warnings: string[];
  alternatives: string[];
}

// Doses pour corriger 0,5 unité de pH sur 100 m², selon la texture (ordres de grandeur).
const RAISE_DOLOMIE: Record<Texture, [number, number]> = { SABLEUX: [15, 25], LIMONEUX: [30, 45], ARGILEUX: [45, 70] };
const LOWER_SOUFRE: Record<Texture, [number, number]> = { SABLEUX: [3, 5], LIMONEUX: [6, 10], ARGILEUX: [9, 15] };

export function phAdvice(args: { currentPh: number; target: { min: number; max: number }; texture?: Texture; areaM2?: number; limestone?: boolean }): PhAdvice {
  const { currentPh, target } = args;
  const texture = args.texture ?? 'LIMONEUX';
  const warnings: string[] = ['Doses indicatives : faites une analyse de sol (pH eau, calcaire, CEC) avant un gros apport.'];
  const scale = (r: [number, number], halfSteps: number): [number, number] => [Math.round(r[0] * halfSteps), Math.round(r[1] * halfSteps)];
  const tot = (r: [number, number]): [number, number] | undefined =>
    args.areaM2 ? [Math.round((r[0] * args.areaM2) / 100), Math.round((r[1] * args.areaM2) / 100)] : undefined;

  if (currentPh >= target.min && currentPh <= target.max)
    return {
      direction: 'NONE',
      delta: 0,
      products: [],
      years: 0,
      warnings: [],
      alternatives: ['pH adapté : entretenir avec des apports réguliers de matière organique (compost, BRF, paillage).'],
    };

  if (currentPh < target.min) {
    const delta = Math.round((target.min - currentPh) * 10) / 10;
    const halfSteps = delta / 0.5;
    // Remonter au plus de 0,5 unité par an pour ne pas perturber la vie du sol.
    const years = Math.max(1, Math.ceil(delta / 0.5));
    const perYear = scale(RAISE_DOLOMIE[texture], Math.min(1, halfSteps));
    const products: Product[] = [
      { name: 'Dolomie (carbonate de calcium et magnésium)', per100m2: perYear, total: tot(perYear), when: 'Automne, sur sol ressuyé, en surface sous le paillage', note: 'Action lente et douce, apporte aussi du magnésium.' },
      { name: 'Lithothamne (algue calcaire)', per100m2: scale([Math.round(perYear[0] * 0.8), Math.round(perYear[1] * 0.8)], 1), total: tot([Math.round(perYear[0] * 0.8), Math.round(perYear[1] * 0.8)]), when: 'Automne ou fin d’hiver', note: 'Plus rapide que la dolomie, riche en oligo-éléments.' },
      { name: 'Cendres de bois (non traité)', per100m2: [5, 10], total: tot([5, 10]), when: 'Fin d’hiver, en complément', note: 'Max. 10 kg / 100 m² / an : riches en potasse, à ne pas cumuler sur les mêmes zones.' },
    ];
    if (years > 1) warnings.push(`Écart de ${delta} unité : étaler la correction sur ${years} ans (≈ 0,5 unité par an).`);
    warnings.push('Éviter de chauler au pied des plantes de sol acide (myrtilles, châtaigniers, arbousiers).');
    return {
      direction: 'UP',
      delta,
      products,
      years,
      warnings,
      alternatives: [
        'Choisir des plantes adaptées au sol acide plutôt que de corriger partout.',
        'Le compost mûr et le BRF de feuillus tamponnent l’acidité au fil des années.',
      ],
    };
  }

  const delta = Math.round((currentPh - target.max) * 10) / 10;
  const years = Math.max(1, Math.ceil(delta / 0.5));
  const perYear = scale(LOWER_SOUFRE[texture], Math.min(1, delta / 0.5));
  if (args.limestone || currentPh >= 7.8)
    warnings.push('Sol calcaire : l’acidification ne tient pas durablement. Privilégier des poches de plantation ou des plantes adaptées.');
  warnings.push('Le soufre agit en plusieurs mois (activité biologique) : ne pas renouveler avant une nouvelle mesure.');
  return {
    direction: 'DOWN',
    delta,
    products: [
      { name: 'Soufre élémentaire (fleur de soufre)', per100m2: perYear, total: tot(perYear), when: 'Printemps ou automne, sol humide et tiède', note: 'Fractionner ; ne pas dépasser la dose, réservé aux zones à acidifier.' },
      { name: 'Paillage d’aiguilles de pin / BRF de résineux', per100m2: [200, 400], total: tot([200, 400]), when: 'Toute l’année, renouveler chaque année', note: 'Acidification lente et superficielle, idéal au pied des petits fruits de sol acide.' },
      { name: 'Compost d’écorces de pin (poche de plantation)', per100m2: [0, 0], when: 'À la plantation', note: '30 à 50 L mélangés à la terre du trou pour un myrtillier, plutôt que de la tourbe.' },
    ],
    years,
    warnings,
    alternatives: ['Regrouper les plantes de sol acide dans une même zone amendée, et cultiver ailleurs des espèces tolérantes au calcaire.'],
  };
}

// ---------------------------------------------------------------- Préparation du terrain (MSV)

export type InitialCover = 'PRAIRIE' | 'FRICHE' | 'RONCES_FOUGERE' | 'SOL_NU' | 'PELOUSE' | 'SOL_COMPACTE';

export const COVER_LABEL_FR: Record<InitialCover, string> = {
  PRAIRIE: 'Prairie / pâture',
  FRICHE: 'Friche herbacée',
  RONCES_FOUGERE: 'Ronces, fougère aigle, genêts',
  SOL_NU: 'Sol nu / travaillé',
  PELOUSE: 'Pelouse',
  SOL_COMPACTE: 'Sol compacté / tassé',
};

export interface Step {
  title: string;
  detail: string;
  when?: string;
}

export function groundPrep(cover: InitialCover): Step[] {
  const occultation: Step = {
    title: 'Occulter sans retourner le sol',
    detail: 'Faucher ras, laisser l’herbe sur place, couvrir de carton brun non imprimé (chevauchements de 20 cm), puis 15 à 20 cm de foin, paille ou BRF. Laisser 4 à 6 mois.',
    when: 'Fin d’été – automne, un an avant les planches ; quelques semaines avant pour les arbres',
  };
  const steps: Record<InitialCover, Step[]> = {
    PRAIRIE: [occultation],
    PELOUSE: [occultation],
    FRICHE: [
      { title: 'Faucher et broyer sur place', detail: 'La biomasse broyée devient le premier paillage.', when: 'Fin d’été' },
      occultation,
    ],
    RONCES_FOUGERE: [
      { title: 'Rabattre et épuiser', detail: 'Couper ronces et fougère aigle au ras, 2 à 3 fois la première année (juin, août) pour épuiser les rhizomes. Arracher les souches de ronces à la pioche sur les emplacements des arbres.', when: 'Juin et août, année 0' },
      { title: 'Occulter fortement', detail: 'Double carton + 20 à 30 cm de BRF ou foin. Planter ensuite des couvre-sols concurrentiels (consoude, trèfle, fraisier, lierre terrestre) et des arbustes pionniers.', when: 'Automne' },
      { title: 'Profiter des pionnières', detail: 'Les genêts fixent l’azote : garder certains pieds comme nourriciers temporaires et les recéper progressivement.' },
    ],
    SOL_NU: [
      { title: 'Couvrir immédiatement', detail: 'Semer un engrais vert (phacélie, vesce-avoine, trèfle incarnat, sarrasin selon la saison) ou pailler 10 à 15 cm : un sol vivant n’est jamais nu.', when: 'Dès que possible' },
    ],
    SOL_COMPACTE: [
      { title: 'Décompacter sans retourner', detail: 'Ameublir à la grelinette / fourche-bêche (sans retourner) sur les futures planches, puis semer un engrais vert à racines pivotantes (radis fourrager, luzerne, phacélie).', when: 'Automne, sol ressuyé' },
      occultation,
    ],
  };
  return [
    { title: 'Observer et analyser', detail: 'Repérer plantes bio-indicatrices, zones humides, vents et ombres ; faire une analyse de sol (pH, texture, matière organique).', when: 'Avant tout' },
    ...steps[cover],
    { title: 'Apports de matière organique', detail: 'Sur les planches : 3 à 5 cm de compost mûr (≈ 3 à 5 kg/m²) sous le paillage. Autour des arbres : BRF en anneau.', when: 'Automne' },
  ];
}

// ---------------------------------------------------------------- Paillage

export interface MulchAdvice {
  material: string;
  thicknessCm: [number, number];
  radiusM?: number;
  renewal: string;
}

export function mulchFor(p: Plant): MulchAdvice {
  const s: Stratum = p.strata[0];
  if (s === 'CANOPY' || s === 'SUBCANOPY')
    return { material: 'BRF de feuillus ou broyat de branches', thicknessCm: [10, 15], radiusM: Math.max(1, Math.min(2.5, p.width / 3)), renewal: 'Chaque automne, élargir l’anneau avec la croissance ; dégager le collet sur 10 cm.' };
  if (s === 'SHRUB' || s === 'CLIMBER')
    return { material: p.phMax <= 5.8 ? 'Aiguilles de pin, BRF de résineux' : 'BRF, broyat, feuilles mortes', thicknessCm: [8, 12], radiusM: Math.max(0.5, p.width / 2), renewal: 'Chaque année en fin d’automne.' };
  if (p.lifecycle === 'PERENNIAL')
    return { material: 'Feuilles mortes, foin, tontes sèches, consoude coupée', thicknessCm: [5, 10], renewal: 'Deux fois par an (printemps, automne).' };
  return { material: 'Foin ou paille (MSV), tontes sèches en été', thicknessCm: [10, 20], renewal: 'Recharger entre deux cultures ; ne jamais laisser le sol nu.' };
}

export function compostPlan(args: { bedsM2: number; trees: number; shrubs: number }): Step[] {
  const bed = (a: number, b: number) => `${Math.round(args.bedsM2 * a)} à ${Math.round(args.bedsM2 * b)} kg`;
  const steps: Step[] = [];
  if (args.bedsM2 > 0)
    steps.push({ title: 'Planches (MSV)', detail: `Installation : ${bed(5, 10)} de compost ou fumier composté. Entretien : ${bed(2, 3)} par an, posés en surface sous le paillage.`, when: 'Automne' });
  if (args.trees > 0)
    steps.push({ title: 'Arbres', detail: `${args.trees} arbre(s) : 10 à 20 kg de compost par arbre à la plantation (en surface, pas au fond du trou), puis 5 à 10 kg par an.`, when: 'Automne – fin d’hiver' });
  if (args.shrubs > 0)
    steps.push({ title: 'Arbustes', detail: `${args.shrubs} arbuste(s) : 5 à 10 kg par pied à la plantation, puis 3 à 5 kg par an.`, when: 'Automne' });
  steps.push({ title: 'Fabriquer sur place', detail: 'Tas ou bacs (1 m³) : alterner matières vertes (tontes, consoude, ortie) et brunes (feuilles, broyat). Consoude et ortie fournissent aussi des purins.' });
  return steps;
}

// ---------------------------------------------------------------- Calendrier de plantation

const FROST_TENDER_FAMILIES = new Set(['Solanaceae', 'Cucurbitaceae', 'Convolvulaceae']);
const FROST_TENDER_IDS = new Set(['basilic', 'mais', 'haricot-nain', 'haricot-rames', 'haricot-sec', 'haricot-espagne', 'soja', 'tournesol', 'amarante', 'capucine', 'tetragone', 'pourpier', 'yacon', 'oca']);

export function lastFrostMonth(site: { altitude?: number; usdaZone?: number }): number {
  const alt = site.altitude ?? 300;
  let m = alt < 300 ? 4 : alt < 700 ? 5 : 6;
  if (site.usdaZone != null && site.usdaZone < 6) m = Math.max(m, 5);
  if (site.usdaZone != null && site.usdaZone >= 9) m = Math.min(m, 3);
  return m;
}

export interface PlantingWindow {
  months: number[];
  method: string;
  note?: string;
}

const MONTH_FR = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
export const monthNameFr = (m: number) => MONTH_FR[(m - 1 + 12) % 12];

export function plantingWindow(p: Plant, site: { altitude?: number; usdaZone?: number } = {}): PlantingWindow {
  const cold = (site.usdaZone ?? 8) < 6.5 || (site.altitude ?? 0) > 700;
  const s = p.strata[0];
  const woody = s === 'CANOPY' || s === 'SUBCANOPY' || s === 'SHRUB' || (s === 'CLIMBER' && p.lifecycle === 'PERENNIAL');
  if (woody)
    return cold
      ? { months: [11, 3, 4], method: 'Racines nues hors gel (ou en godet)', note: 'Climat froid : éviter décembre-février ; les espèces frileuses au printemps.' }
      : { months: [11, 12, 1, 2, 3], method: 'Racines nues hors gel ; godets possibles de septembre à avril', note: '« À la Sainte-Catherine, tout bois prend racine » (25 novembre).' };
  if (p.lifecycle === 'PERENNIAL') return { months: [3, 4, 9, 10], method: 'Plants en godet ou division de touffes' };
  const lf = lastFrostMonth(site);
  if (FROST_TENDER_FAMILIES.has(p.family) || FROST_TENDER_IDS.has(p.id))
    return { months: [lf, lf + 1].filter((m) => m <= 12), method: 'Plantation ou semis après les dernières gelées', note: `Dernières gelées estimées : courant ${monthNameFr(lf)}. Semis abrité 6 à 8 semaines avant.` };
  return { months: [3, 4, 8, 9], method: 'Semis direct au printemps ou en fin d’été', note: 'Échelonner les semis pour étaler les récoltes.' };
}

export function howToPlant(p: Plant): Step[] {
  const s = p.strata[0];
  if (s === 'CANOPY' || s === 'SUBCANOPY')
    return [
      { title: 'Trou large, pas profond', detail: 'Deux fois la largeur des racines, à peine leur profondeur ; griffer les parois. Ne pas mettre de fumier frais au fond.' },
      { title: 'Praliner', detail: 'Tremper les racines nues dans un pralin (terre, eau, un peu de bouse ou de compost).' },
      { title: 'Planter au bon niveau', detail: 'Point de greffe 10 cm au-dessus du sol ; reboucher avec la terre du trou, tasser au pied.' },
      { title: 'Tuteurer et protéger', detail: 'Tuteur côté vents dominants, protection contre les rongeurs et le gibier.' },
      { title: 'Cuvette, arrosage, paillage', detail: 'Cuvette d’arrosage, 20 à 30 L d’eau même sous la pluie, puis paillage en anneau et compost en surface.' },
    ];
  if (s === 'SHRUB' || s === 'CLIMBER')
    return [
      { title: 'Préparer', detail: 'Trou de 40 × 40 cm, terre ameublie ; pour les plantes de sol acide, poche de compost d’écorces.' },
      { title: 'Planter et rabattre', detail: 'Planter au niveau du collet ; rabattre les petits fruits à 2 ou 3 yeux pour favoriser la ramification.' },
      { title: 'Pailler et arroser', detail: 'Arroser copieusement, pailler 8 à 12 cm. Prévoir un support pour les grimpantes.' },
    ];
  if (p.lifecycle === 'PERENNIAL')
    return [{ title: 'Planter en godet', detail: 'Écarter le paillage, planter, arroser, refermer le paillage autour du collet.' }];
  return [
    { title: 'Semer dans le paillage (MSV)', detail: 'Écarter le paillage sur une ligne, semer ou planter dans le compost en surface, refermer progressivement à mesure que les plants grandissent.' },
  ];
}

// ---------------------------------------------------------------- Plan d'action sur 3 ans

export interface Task {
  year: 1 | 2 | 3;
  month: number;
  title: string;
  detail: string;
}

export function actionPlan(args: { plants: Plant[]; bedsM2?: number; site?: { altitude?: number; usdaZone?: number } }): Task[] {
  const { plants } = args;
  const site = args.site ?? {};
  const names = (ps: Plant[]) => ps.map((p) => p.common).join(', ');
  const woody = plants.filter((p) => ['CANOPY', 'SUBCANOPY', 'SHRUB'].includes(p.strata[0]) || (p.strata[0] === 'CLIMBER' && p.lifecycle === 'PERENNIAL'));
  const trees = woody.filter((p) => p.strata[0] === 'CANOPY' || p.strata[0] === 'SUBCANOPY');
  const perennials = plants.filter((p) => !woody.includes(p) && p.lifecycle === 'PERENNIAL');
  const annuals = plants.filter((p) => p.lifecycle !== 'PERENNIAL');
  const lf = lastFrostMonth(site);
  const hasConsoude = plants.some((p) => p.id === 'consoude');
  const fruit = plants.filter((p) => p.categories.includes('FRUITIER'));
  const t: Task[] = [
    { year: 1, month: 9, title: 'Préparer le sol', detail: 'Analyse de sol, puis occultation (carton + foin/BRF) des emplacements et des futures planches.' },
    { year: 1, month: 10, title: 'Apports et engrais verts', detail: 'Compost sur les planches, engrais vert sur les zones non couvertes.' },
  ];
  if (woody.length) t.push({ year: 1, month: 11, title: 'Planter les ligneux', detail: `Arbres d’abord, puis arbustes et grimpantes : ${names(woody)}.` });
  if (perennials.length) t.push({ year: 1, month: 3, title: 'Installer les vivaces', detail: `${names(perennials)} — au pied et en couronne des arbres.` });
  if (annuals.length) t.push({ year: 1, month: lf, title: 'Semer / planter les annuelles en lisière', detail: `${names(annuals)} — sur les planches et dans les clairières encore ensoleillées.` });
  for (const y of [1, 2, 3] as const) {
    t.push({ year: y, month: 7, title: 'Arroser les jeunes plants', detail: 'Arrosages profonds et espacés (20-30 L par arbre) en période sèche ; vérifier le paillage.' });
    if (hasConsoude) t.push({ year: y, month: 6, title: 'Chop and drop', detail: 'Couper la consoude et la laisser au pied des fruitiers (à refaire 2 à 3 fois dans la saison).' });
    t.push({ year: y, month: 10, title: 'Recharger paillage et compost', detail: 'BRF en anneau autour des ligneux, foin sur les planches, compost en surface.' });
  }
  if (trees.length) {
    t.push({ year: 2, month: 2, title: 'Taille de formation', detail: `Former la charpente de : ${names(trees)}. Supprimer les branches mal placées, garder un centre aéré.` });
    t.push({ year: 3, month: 2, title: 'Taille de formation (suite)', detail: 'Poursuivre la formation ; commencer à éclaircir les fixateurs d’azote envahissants (recépage = azote libéré).' });
  }
  if (fruit.length) t.push({ year: 3, month: 6, title: 'Premières récoltes', detail: 'Petits fruits et premiers fruits : noter les récoltes dans l’app pour affiner les rendements.' });
  t.push({ year: 2, month: 4, title: 'Regarnir et ajuster', detail: 'Remplacer les plants morts, déplacer les planches d’annuelles là où l’ombre progresse.' });
  return t.sort((a, b) => a.year - b.year || ((a.month + 3) % 12) - ((b.month + 3) % 12));
}
