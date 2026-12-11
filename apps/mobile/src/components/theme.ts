export const C = {
  bg: '#F6F4EE',
  card: '#FFFFFF',
  text: '#1F2A1F',
  muted: '#5F6B5F',
  // Accent neutre (encre) : chaque écran a sa couleur de section (section.ts) pour les éléments forts.
  primary: '#1B1C18',
  primaryText: '#FFFFFF',
  ok: '#2F8A3E',
  warn: '#C98A1A',
  bad: '#B3412F',
  border: '#DDD8CC',
  chip: '#E7EFE3',
};

/** Police Urbanist (chargée dans _layout) : une famille par graisse, indispensable sur iOS/Android. */
export const F = {
  regular: 'Urbanist_400Regular',
  medium: 'Urbanist_500Medium',
  semibold: 'Urbanist_600SemiBold',
  bold: 'Urbanist_800ExtraBold',
};

/** Couleurs de section : fond du bloc d'en-tête et couleur du texte posé dessus (contraste ≥ 4,5:1). */
export const SECTION = {
  ochre: { bg: '#D9B530', text: '#1B1C18' },
  orange: { bg: '#D7843C', text: '#1B1C18' },
  moss: { bg: '#3F6B2A', text: '#FFFFFF' },
  rust: { bg: '#A8521D', text: '#FFFFFF' },
  indigo: { bg: '#45528C', text: '#FFFFFF' },
  plum: { bg: '#6E3F82', text: '#FFFFFF' },
  slate: { bg: '#456A8A', text: '#FFFFFF' },
  taupe: { bg: '#6A6052', text: '#FFFFFF' },
  teal: { bg: '#2C6E63', text: '#FFFFFF' },
  wine: { bg: '#8A3A4F', text: '#FFFFFF' },
  bark: { bg: '#6B4A2B', text: '#FFFFFF' },
} as const;
export type SectionKey = keyof typeof SECTION;

/** Ombres (réglées sur la maquette) : petites tuiles blanches, et cartes grises. */
export const SHADOW = {
  tile: { boxShadow: '0px 6px 18px 0px rgba(40,44,52,0.10), 0px 1px 2px 0px rgba(27,28,24,0.10)' },
  card: { boxShadow: '0px 8px 18px 0px rgba(58,55,38,0.47)' },
} as const;

/** Accueil : bloc ocre (terrain en cours) ou orange (première visite), encre, gris des cartes, onglets. */
export const HOME = {
  ochre: SECTION.ochre.bg,
  orange: SECTION.orange.bg,
  ink: '#1B1C18',
  inkSoft: '#3A3726',
  muted: '#5B5F66',
  cardBg: '#F1F2F4',
  tabs: {
    moss: SECTION.moss.bg,
    rust: SECTION.rust.bg,
    indigo: SECTION.indigo.bg,
    plum: SECTION.plum.bg,
    slate: SECTION.slate.bg,
    taupe: SECTION.taupe.bg,
    teal: SECTION.teal.bg,
    wine: SECTION.wine.bg,
    bark: SECTION.bark.bg,
  },
};

/**
 * Strates : couleur (plan de la guilde, onglet des cartes, vignette sans photo) et encre posée dessus.
 * Des verts sombres en haut (canopée) aux tons de terre en bas (racines) ; numéro = rang de la strate.
 */
export const STRATUM_STYLE = {
  CANOPY: { n: 1, bg: '#2F5D3A', ink: '#FFFFFF' },
  SUBCANOPY: { n: 2, bg: '#4C8C3F', ink: '#FFFFFF' },
  SHRUB: { n: 3, bg: '#7DB25A', ink: '#1B1C18' },
  CLIMBER: { n: 4, bg: '#7E57A8', ink: '#FFFFFF' },
  HERBACEOUS: { n: 5, bg: '#D9B530', ink: '#1B1C18' },
  GROUNDCOVER: { n: 6, bg: '#A9C878', ink: '#1B1C18' },
  RHIZOSPHERE: { n: 7, bg: '#8A6A4F', ink: '#FFFFFF' },
} as const;
