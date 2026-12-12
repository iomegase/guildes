import type { Confidence, PlantRelation, RelationRule, RelationType } from '@guildes/engine';

const T: Record<string, RelationType> = { C: 'COMPANION', A: 'ANTAGONIST' };
const K: Record<string, Confidence> = { S: 'SCIENTIFIC', O: 'OBSERVED', T: 'TRADITIONAL' };

function r(a: string, b: string, type: 'C' | 'A', strength: 1 | 2 | 3, conf: 'S' | 'O' | 'T', mechanism: string): PlantRelation {
  return { a, b, type: T[type], strength, confidence: K[conf], mechanism };
}

/**
 * Associations explicites (paires). Les compagnonnages sont souvent peu prouvés :
 * le niveau de confiance est affiché à l'utilisateur.
 * S = étude scientifique, O = observé (pratique agroforestière courante), T = tradition jardinière.
 */
export const PAIRS: PlantRelation[] = [
  // Trois sœurs
  r('mais', 'haricot-rames', 'C', 3, 'O', 'tuteur vivant + fixation d’azote'),
  r('mais', 'courge', 'C', 2, 'O', 'la courge couvre le sol (trois sœurs)'),
  r('haricot-rames', 'courge', 'C', 2, 'O', 'trois sœurs'),
  r('mais', 'concombre', 'C', 1, 'T', 'ombrage léger et support'),
  r('mais', 'pois', 'C', 1, 'T', 'support'),
  // Tomate
  r('tomate', 'basilic', 'C', 2, 'T', 'répulsif aleurodes, même culture'),
  r('tomate', 'tagete', 'C', 2, 'S', 'nématodes et aleurodes réduits'),
  r('tomate', 'capucine', 'C', 1, 'T', 'plante piège à pucerons'),
  r('tomate', 'souci', 'C', 1, 'T', 'attire les auxiliaires'),
  r('tomate', 'carotte', 'C', 1, 'T', 'occupation complémentaire du sol'),
  r('tomate', 'persil', 'C', 1, 'T', 'attire les syrphes'),
  r('tomate', 'ciboulette', 'C', 1, 'T', 'répulsif'),
  r('tomate', 'asperge', 'C', 2, 'T', 'protection mutuelle (criocère / nématodes)'),
  r('tomate', 'bourrache', 'C', 1, 'T', 'pollinisateurs'),
  r('tomate', 'celeri', 'C', 1, 'T', 'répulsif piéride (indirect)'),
  r('tomate', 'pomme-de-terre', 'A', 2, 'S', 'mildiou partagé (Phytophthora)'),
  r('tomate', 'fenouil', 'A', 2, 'T', 'allélopathie'),
  r('tomate', 'chou', 'A', 1, 'T', 'concurrence'),
  r('tomate', 'kale', 'A', 1, 'T', 'concurrence'),
  r('tomate', 'mais', 'A', 1, 'T', 'ravageur commun (noctuelle)'),
  // Solanacées
  r('pomme-de-terre', 'feve', 'C', 2, 'T', 'éloigne le doryphore'),
  r('pomme-de-terre', 'raifort', 'C', 1, 'T', 'répulsif doryphore'),
  r('pomme-de-terre', 'tagete', 'C', 1, 'T', 'nématodes'),
  r('pomme-de-terre', 'haricot-nain', 'C', 1, 'T', 'doryphore / azote'),
  r('pomme-de-terre', 'courge', 'A', 1, 'T', 'concurrence et maladies'),
  r('pomme-de-terre', 'tournesol', 'A', 1, 'T', 'allélopathie'),
  r('pomme-de-terre', 'concombre', 'A', 1, 'T', 'concurrence'),
  r('aubergine', 'haricot-nain', 'C', 1, 'T', 'doryphore'),
  r('poivron', 'basilic', 'C', 1, 'T', 'répulsif'),
  r('poivron', 'fenouil', 'A', 1, 'T', 'allélopathie'),
  // Carottes, alliacées
  r('carotte', 'poireau', 'C', 2, 'T', 'mouche de la carotte / teigne du poireau'),
  r('carotte', 'oignon', 'C', 2, 'T', 'mouche de la carotte / de l’oignon'),
  r('carotte', 'ciboulette', 'C', 1, 'T', 'mouche de la carotte'),
  r('carotte', 'radis', 'C', 1, 'T', 'levée rapide, ameublit le sol'),
  r('carotte', 'romarin', 'C', 1, 'T', 'mouche de la carotte'),
  r('carotte', 'sauge', 'C', 1, 'T', 'mouche de la carotte'),
  r('carotte', 'laitue', 'C', 1, 'T', 'occupation complémentaire'),
  r('carotte', 'pois', 'C', 1, 'T', 'azote'),
  r('carotte', 'aneth', 'A', 1, 'T', 'concurrence (même famille)'),
  r('oignon', 'betterave', 'C', 1, 'T', 'complémentarité'),
  r('oignon', 'fraisier', 'C', 1, 'T', 'répulsif'),
  r('poireau', 'celeri', 'C', 1, 'T', 'répulsif mutuel'),
  r('poireau', 'fraisier', 'C', 1, 'T', 'répulsif'),
  r('ail', 'fraisier', 'C', 2, 'T', 'botrytis / limaces'),
  r('ail', 'rosier-rugueux', 'C', 1, 'T', 'pucerons / maladies'),
  r('ail', 'pommier', 'C', 1, 'T', 'tavelure (tradition)'),
  r('ciboulette', 'pommier', 'C', 2, 'T', 'tavelure, couvre le pied'),
  r('ciboulette', 'rosier-rugueux', 'C', 1, 'T', 'pucerons'),
  r('asperge', 'persil', 'C', 1, 'T', 'vigueur'),
  r('asperge', 'souci', 'C', 1, 'T', 'criocère'),
  r('asperge', 'oignon', 'A', 1, 'T', 'concurrence'),
  // Choux
  r('chou', 'celeri', 'C', 2, 'T', 'piéride'),
  r('chou', 'capucine', 'C', 2, 'O', 'plante piège (pucerons, piéride)'),
  r('chou', 'trefle-blanc', 'C', 2, 'S', 'sous-semis de trèfle : moins de ravageurs'),
  r('chou', 'thym', 'C', 1, 'T', 'piéride'),
  r('chou', 'menthe-verte', 'C', 1, 'T', 'altise'),
  r('chou', 'tanaisie', 'C', 1, 'T', 'répulsif'),
  r('chou', 'betterave', 'C', 1, 'T', 'complémentarité'),
  r('chou', 'fraisier', 'A', 1, 'T', 'concurrence'),
  r('kale', 'capucine', 'C', 1, 'O', 'plante piège'),
  r('brocoli', 'capucine', 'C', 1, 'O', 'plante piège'),
  r('chou-daubenton', 'capucine', 'C', 1, 'O', 'plante piège'),
  r('chou-daubenton', 'consoude', 'C', 1, 'O', 'fertilité'),
  // Cucurbitacées
  r('courgette', 'capucine', 'C', 1, 'T', 'pucerons'),
  r('courgette', 'bourrache', 'C', 2, 'O', 'pollinisateurs'),
  r('courge', 'bourrache', 'C', 2, 'O', 'pollinisateurs'),
  r('courge', 'capucine', 'C', 1, 'T', 'punaises / pucerons'),
  r('concombre', 'aneth', 'C', 1, 'T', 'auxiliaires'),
  r('concombre', 'tournesol', 'C', 1, 'T', 'support / ombre'),
  r('concombre', 'radis', 'C', 1, 'T', 'chrysomèle'),
  r('concombre', 'sauge', 'A', 1, 'T', 'allélopathie (tradition)'),
  r('melon', 'bourrache', 'C', 1, 'O', 'pollinisateurs'),
  // Légumineuses
  r('feve', 'epinard', 'C', 1, 'T', 'azote'),
  r('feve', 'sarriette', 'C', 2, 'T', 'puceron noir'),
  r('haricot-nain', 'sarriette', 'C', 2, 'T', 'puceron noir'),
  r('haricot-nain', 'tagete', 'C', 1, 'T', 'nématodes'),
  r('haricot-rames', 'betterave', 'A', 1, 'T', 'concurrence'),
  r('pois', 'radis', 'C', 1, 'T', 'complémentarité'),
  r('pois', 'navet', 'C', 1, 'T', 'complémentarité'),
  // Salades, racines
  r('laitue', 'radis', 'C', 1, 'T', 'occupation complémentaire'),
  r('laitue', 'fraisier', 'C', 1, 'T', 'occupation complémentaire'),
  r('epinard', 'fraisier', 'C', 1, 'T', 'couvre le sol'),
  r('radis', 'hysope', 'A', 1, 'T', 'tradition'),
  // Fraisiers
  r('fraisier', 'bourrache', 'C', 2, 'T', 'pollinisation, vigueur'),
  r('fraisier', 'thym', 'C', 1, 'T', 'limaces'),
  r('fraisier-bois', 'groseillier', 'C', 1, 'O', 'couvre-sol sous arbuste'),
  r('fraisier-bois', 'cassissier', 'C', 1, 'O', 'couvre-sol sous arbuste'),
  // Fruitiers (guilde du pommier, etc.)
  r('pommier', 'consoude', 'C', 2, 'O', 'accumulateur, paillage au pied'),
  r('pommier', 'capucine', 'C', 1, 'T', 'puceron lanigère (piège)'),
  r('pommier', 'trefle-blanc', 'C', 2, 'O', 'azote, couvre-sol'),
  r('pommier', 'eleagnus-ebbingei', 'C', 2, 'O', 'azote, haie'),
  r('pommier', 'achillee', 'C', 1, 'O', 'auxiliaires'),
  r('pommier', 'lavande', 'C', 1, 'T', 'pollinisateurs'),
  r('pommier', 'pomme-de-terre', 'A', 1, 'T', 'concurrence racinaire'),
  r('poirier', 'consoude', 'C', 2, 'O', 'accumulateur'),
  r('poirier', 'ciboulette', 'C', 1, 'T', 'répulsif'),
  r('prunier', 'ail', 'C', 1, 'T', 'répulsif'),
  r('pecher', 'ail', 'C', 1, 'T', 'cloque (tradition)'),
  r('pecher', 'tanaisie', 'C', 1, 'T', 'répulsif'),
  r('cerisier', 'consoude', 'C', 1, 'O', 'accumulateur'),
  r('chataignier', 'myrtille', 'C', 1, 'O', 'même sol acide, sous-bois'),
  r('noisetier', 'ail-des-ours', 'C', 1, 'O', 'sous-bois frais'),
  r('noisetier', 'fraisier-bois', 'C', 1, 'O', 'lisière'),
  r('sureau', 'consoude', 'C', 1, 'O', 'fertilité'),
  r('figuier', 'romarin', 'C', 1, 'T', 'climat méditerranéen, sol drainé'),
  r('olivier', 'romarin', 'C', 1, 'O', 'association méditerranéenne'),
  r('olivier', 'thym', 'C', 1, 'O', 'association méditerranéenne'),
  r('olivier', 'lavande', 'C', 1, 'O', 'association méditerranéenne'),
  r('amandier', 'thym', 'C', 1, 'O', 'association méditerranéenne'),
  r('vigne', 'hysope', 'C', 1, 'T', 'pollinisateurs'),
  r('vigne', 'trefle-blanc', 'C', 1, 'O', 'enherbement'),
  r('vigne', 'chou', 'A', 1, 'T', 'tradition'),
  r('framboisier', 'tanaisie', 'C', 1, 'T', 'répulsif'),
  r('framboisier', 'pomme-de-terre', 'A', 1, 'T', 'maladies partagées'),
  r('cassissier', 'absinthe', 'A', 2, 'T', 'allélopathie'),
  r('groseillier-maquereau', 'tomate', 'C', 1, 'T', 'tradition'),
  r('myrtillier-geant', 'myrtille', 'C', 1, 'O', 'même sol acide'),
  r('rosier-rugueux', 'lavande', 'C', 1, 'T', 'pucerons'),
  r('rosier-rugueux', 'souci', 'C', 1, 'T', 'auxiliaires'),
  // Aromatiques, PPAM
  r('basilic', 'fenouil', 'A', 1, 'T', 'allélopathie'),
  r('aneth', 'fenouil', 'A', 2, 'O', 'hybridation, concurrence'),
  r('coriandre', 'fenouil', 'A', 1, 'T', 'allélopathie'),
  r('sauge', 'romarin', 'C', 1, 'O', 'mêmes besoins'),
  r('sauge', 'chou', 'C', 1, 'T', 'piéride'),
  r('romarin', 'chou', 'C', 1, 'T', 'piéride'),
  r('thym', 'lavande', 'C', 1, 'O', 'mêmes besoins'),
  r('menthe-poivree', 'chou', 'C', 1, 'T', 'altise'),
  r('menthe-verte', 'tomate', 'C', 1, 'T', 'tradition'),
  r('bourrache', 'consoude', 'C', 1, 'O', 'mêmes pollinisateurs'),
  r('souci', 'consoude', 'C', 1, 'O', 'fertilité'),
  r('tournesol', 'concombre', 'C', 1, 'T', 'support'),
  r('ortie', 'consoude', 'C', 1, 'O', 'purins complémentaires'),
  r('monarde', 'tomate', 'C', 1, 'T', 'pollinisateurs'),
  r('ail-des-ours', 'asperule', 'C', 1, 'O', 'sous-bois'),
];

/** Règles génériques (famille, genre, fonction). Une paire explicite les remplace. */
export const RULES: RelationRule[] = [
  { from: { fn: 'NITROGEN_FIXER' }, to: { category: 'FRUITIER', woody: true }, type: 'COMPANION', strength: 2, confidence: 'OBSERVED', mechanism: 'fixation d’azote' },
  { from: { fn: 'NITROGEN_FIXER' }, to: { category: 'FRUITIER', stratum: 'CLIMBER' }, type: 'COMPANION', strength: 1, confidence: 'OBSERVED', mechanism: 'fixation d’azote' },
  { from: { fn: 'NITROGEN_FIXER' }, to: { category: 'LEGUME' }, type: 'COMPANION', strength: 1, confidence: 'TRADITIONAL', mechanism: 'fixation d’azote' },
  { from: { fn: 'DYNAMIC_ACCUMULATOR' }, to: { category: 'FRUITIER', woody: true }, type: 'COMPANION', strength: 1, confidence: 'TRADITIONAL', mechanism: 'accumulateur, paillage' },
  { from: { fn: 'MULCH' }, to: { category: 'FRUITIER', woody: true }, type: 'COMPANION', strength: 1, confidence: 'OBSERVED', mechanism: 'biomasse / paillage' },
  // Fleur de service → fruitier ; deux fruitiers mellifères ne sont pas liés par cette règle (sinon tout fruitier « pollinise » tous les autres).
  { from: { fn: 'MELLIFEROUS', notCategory: 'FRUITIER' }, to: { category: 'FRUITIER' }, type: 'COMPANION', strength: 1, confidence: 'OBSERVED', mechanism: 'pollinisation' },
  { from: { fn: 'BENEFICIAL_ATTRACTOR' }, to: { category: 'LEGUME' }, type: 'COMPANION', strength: 1, confidence: 'OBSERVED', mechanism: 'attire les auxiliaires' },
  { from: { fn: 'BENEFICIAL_ATTRACTOR' }, to: { category: 'FRUITIER' }, type: 'COMPANION', strength: 1, confidence: 'OBSERVED', mechanism: 'attire les auxiliaires' },
  { from: { fn: 'PEST_REPELLENT' }, to: { category: 'FRUITIER', woody: true }, type: 'COMPANION', strength: 1, confidence: 'TRADITIONAL', mechanism: 'répulsif' },
  { from: { fn: 'GROUNDCOVER' }, to: { woody: true }, type: 'COMPANION', strength: 1, confidence: 'OBSERVED', mechanism: 'couvre-sol : limite les adventices, garde l’humidité' },
  { from: { stratum: 'CLIMBER', lifecycle: 'PERENNIAL' }, to: { woody: true }, type: 'COMPANION', strength: 1, confidence: 'OBSERVED', mechanism: 'support pour grimpante' },
  { from: { family: 'Brassicaceae', category: 'LEGUME' }, to: { family: 'Lamiaceae', fn: 'AROMATIC' }, type: 'COMPANION', strength: 1, confidence: 'TRADITIONAL', mechanism: 'aromatiques répulsives (piéride, altise)' },
  // Antagonismes
  // Juglone (revue 12/2026) : listes de plantes sensibles fondées sur l'observation (UW-Madison Extension) ; rôle exact
  // de la juglone contesté (University of Maryland Extension, 2023) → niveau « observé ». Poirier absent des listes : retiré.
  { from: { genus: 'Juglans' }, to: { family: 'Solanaceae' }, type: 'ANTAGONIST', strength: 3, confidence: 'OBSERVED', mechanism: 'juglone (allélopathie du noyer)' },
  { from: { genus: 'Juglans' }, to: { family: 'Ericaceae' }, type: 'ANTAGONIST', strength: 2, confidence: 'OBSERVED', mechanism: 'juglone (allélopathie du noyer)' },
  { from: { genus: 'Juglans' }, to: { genus: 'Malus' }, type: 'ANTAGONIST', strength: 2, confidence: 'OBSERVED', mechanism: 'juglone (allélopathie du noyer)' },
  // Alliacées → légumineuses : retiré (12/2026), aucune étude trouvée, seulement des tableaux de compagnonnage non sourcés.
  // Fenouil : effet sur la germination en laboratoire, preuves de terrain faibles (ask.extension.org).
  { from: { genus: 'Foeniculum' }, to: { category: 'LEGUME' }, type: 'ANTAGONIST', strength: 1, confidence: 'TRADITIONAL', mechanism: 'allélopathie du fenouil' },
  // Absinthe : extraits qui freinent la germination en laboratoire ; restreint aux légumes (semés), plus à toutes les herbacées.
  { from: { id: 'absinthe' }, to: { category: 'LEGUME' }, type: 'ANTAGONIST', strength: 1, confidence: 'TRADITIONAL', mechanism: 'allélopathie de l’absinthe' },
  { from: { id: 'topinambour' }, to: { stratum: 'HERBACEOUS' }, type: 'ANTAGONIST', strength: 1, confidence: 'OBSERVED', mechanism: 'concurrence (envahissant)' },
  { from: { id: 'menthe-poivree' }, to: { stratum: 'GROUNDCOVER' }, type: 'ANTAGONIST', strength: 1, confidence: 'OBSERVED', mechanism: 'concurrence (envahissant)' },
  { from: { id: 'menthe-verte' }, to: { stratum: 'GROUNDCOVER' }, type: 'ANTAGONIST', strength: 1, confidence: 'OBSERVED', mechanism: 'concurrence (envahissant)' },
  { from: { family: 'Solanaceae', category: 'LEGUME' }, to: { family: 'Solanaceae', category: 'LEGUME' }, type: 'ANTAGONIST', strength: 1, confidence: 'OBSERVED', mechanism: 'maladies partagées (même famille)' },
];
