import { useSegments } from 'expo-router';
import { SECTION, type SectionKey } from './theme';

/**
 * Chaque écran appartient à une section de l'accueil et en reprend la couleur (onglet de la carte).
 * hero : titre en deux graisses + phrase d'introduction, affichés dans le bloc couleur en haut de l'écran.
 */
export interface SectionInfo {
  color: SectionKey;
  hero?: { title: string; light?: string; lead?: string };
}

export const ROUTE_SECTION: Record<string, SectionInfo> = {
  localiser: { color: 'ochre' },
  sol: { color: 'ochre', hero: { title: 'Votre', light: 'sol', lead: 'Le pH et l’humidité du sol décident de ce qui poussera bien.' } },
  plantes: { color: 'ochre', hero: { title: 'Plantes', light: 'adaptées', lead: 'Classées par strate, de la canopée aux racines. Touchez une plante pour bâtir une guilde autour.' } },
  composer: { color: 'ochre' },
  pivot: { color: 'moss', hero: { title: 'Partir', light: 'd’une plante', lead: 'Choisissez une plante : l’app propose des guildes complètes autour d’elle.' } },
  catalogue: { color: 'rust', hero: { title: 'Catalogue', light: 'des plantes', lead: 'Cherchez par nom, filtrez par usage, strate ou besoins.' } },
  'plante/[id]': { color: 'rust' },
  'mes-guildes': { color: 'indigo', hero: { title: 'Mes', light: 'guildes', lead: 'Vos compositions, enregistrées sur cet appareil.' } },
  autonomie: { color: 'plum', hero: { title: 'Autonomie', light: 'alimentaire', lead: 'Ce que vos guildes et votre potager peuvent nourrir, et ce qui manque encore.' } },
  conseils: { color: 'slate', hero: { title: 'Conseils', light: 'et calendrier', lead: 'Amendements, travaux et récoltes, mois par mois.' } },
  fournisseurs: { color: 'taupe', hero: { title: 'Pépinières', light: 'et semenciers', lead: 'Où acheter plants et semences, au plus près de chez vous.' } },
};

export function sectionOf(route: string): SectionInfo {
  return ROUTE_SECTION[route] ?? { color: 'ochre' };
}

/** Section de l'écran affiché, avec ses couleurs. */
export function useSection() {
  const route = useSegments().join('/');
  const info = sectionOf(route);
  return { ...info, ...SECTION[info.color] };
}
