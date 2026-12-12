import type { StatKey } from './fit-stats';

/** Définition d'une caractéristique : ce qu'elle mesure, puis comment Guildes l'utilise (règles réelles du moteur). */
export interface Definition {
  title: string;
  /** Ce que mesure la caractéristique (paragraphes). */
  what: string[];
  /** D'où viennent les valeurs et quelle règle s'applique dans l'app. */
  inGuildes: string[];
  /** Sources réellement consultées. */
  sources?: { label: string; url: string }[];
}

export type DefinitionKey =
  | 'ph'
  | 'climate'
  | 'altitude'
  | 'water'
  | 'light'
  | 'strata'
  | 'size'
  | 'roots'
  | 'pollination'
  | 'succession'
  | 'origin'
  | 'completeness';

export const DEFINITIONS: Record<DefinitionKey, Definition> = {
  ph: {
    title: 'Sol (pH)',
    what: [
      'Le pH mesure l’acidité du sol, sur une échelle de 0 à 14 : 7 est neutre, en dessous le sol est acide, au-dessus il est basique (souvent calcaire).',
      'Il règle la disponibilité des éléments nutritifs : hors de sa plage, une plante peut manquer de certains éléments même dans un sol riche.',
    ],
    inGuildes: [
      'Besoin : la plage de pH tolérée par la plante, d’après sa fiche.',
      'Terrain : le pH saisi ou estimé dans l’écran Sol. Une mesure (kit ou analyse de laboratoire) est plus fiable qu’une estimation.',
      'Règle : dans la plage, conforme. Jusqu’à 0,3 point en dehors, en limite (moins 15 points). Au-delà, hors plage : la plante est exclue.',
    ],
  },
  climate: {
    title: 'Climat (rusticité)',
    what: [
      'La rusticité est la capacité d’une plante à survivre au froid de l’hiver. Elle s’exprime en zones USDA, définies par la moyenne des températures les plus basses de chaque année.',
      'La zone 1 commence à −51,1 °C ; chaque zone couvre 5,6 °C et se divise en a et b. Exemple : la zone 8 va de −12,2 °C à −6,7 °C.',
    ],
    inGuildes: [
      'Besoin : la zone la plus froide où la plante passe l’hiver. Ne concerne que les vivaces ; les annuelles ne sont pas évaluées.',
      'Terrain : zone calculée d’après les normales 1991-2020 des stations Météo-France voisines (Open-Meteo hors de France), corrigée de l’altitude.',
      'Règle : zone du terrain plus froide que la zone requise, hors plage (exclue). Moins d’une zone de marge, en limite (moins 10 points).',
      'Gel tardif : une plante à floraison précoce perd 10 points au-dessus de 500 m d’altitude ou sous la zone 7.',
    ],
  },
  altitude: {
    title: 'Altitude',
    what: [
      'L’altitude raccourcit la saison de végétation et refroidit le climat : la température baisse d’environ 0,65 °C tous les 100 m.',
      'Certaines plantes ne sont plus cultivées ni observées au-delà d’une altitude donnée.',
    ],
    inGuildes: [
      'Besoin : l’altitude maximale indiquée par la fiche de la plante. Beaucoup de fiches ne la donnent pas : le critère est alors « non évalué ».',
      'Terrain : l’altitude du point choisi, d’après le modèle RGE ALTI de l’IGN.',
      'Règle : terrain au-dessus de l’altitude maximale, hors plage (exclue).',
    ],
  },
  water: {
    title: 'Eau',
    what: [
      'Le besoin en eau est noté de 1 à 5 : 1 pour les plantes de sol sec, 3 pour un sol frais ordinaire, 5 pour les plantes de sol gorgé d’eau ou de bord de rivière.',
    ],
    inGuildes: [
      'Besoin : la note de la plante, d’après sa fiche.',
      'Terrain : un indice de 1 à 5 calculé d’après les pluies annuelles : moins de 500 mm, 1 ; 500 à 700 mm, 2 ; 700 à 900 mm, 3 ; 900 à 1 200 mm, 4 ; au-delà, 5. On retire un cran si l’été (juin à août) reçoit moins de 120 mm, et on ajoute l’hydromorphie du sol saisie dans l’écran Sol.',
      'Règle : besoin supérieur de 2 crans ou plus à l’indice, moins 30 points (irrigation nécessaire). D’un cran, moins 10 points. Plante de sol engorgé sans sol hydromorphe, ou sol trop humide pour la plante, moins 30 points. Été très sec (moins de 150 mm) et plante peu tolérante à la sécheresse, moins 10 points.',
    ],
  },
  light: {
    title: 'Lumière',
    what: [
      'La lumière dont la plante a besoin pour bien pousser et fructifier : plein soleil, mi-ombre (quelques heures de soleil ou lumière filtrée) ou ombre.',
    ],
    inGuildes: [
      'Besoin : les expositions tolérées par la plante, d’après sa fiche.',
      'Terrain : l’orientation et la pente du point, calculées sur le relief IGN. Un versant nord pentu reçoit moins de soleil.',
      'Règle : relief qui réduit nettement la lumière et plante de plein soleil uniquement, en limite (moins 15 points). L’ombre des arbres et des bâtiments n’est pas prise en compte ici.',
    ],
  },
  strata: {
    title: 'Strate',
    what: [
      'L’étage qu’occupe la plante dans un jardin-forêt : canopée, sous-canopée (petits arbres), arbustes, grimpantes, herbacées, couvre-sol, racines.',
      'Superposer les strates permet de cultiver plus d’espèces sur la même surface, à condition de bien répartir la lumière.',
    ],
    inGuildes: ['La composition d’une guilde répartit les plantes par strate. Voir l’article « Les étages » de la bibliothèque Savoir.'],
  },
  size: {
    title: 'Taille adulte',
    what: ['La hauteur et la largeur de la plante à maturité, dans des conditions de culture ordinaires. Elles varient avec le climat, le sol, la taille et, pour un fruitier, le porte-greffe.'],
    inGuildes: ['Elles fixent l’espacement des plantes et la surface d’une guilde. Voir l’article « La densité » de la bibliothèque Savoir.'],
  },
  roots: {
    title: 'Racines',
    what: ['La profondeur habituelle de l’enracinement : superficielles, moyennes ou profondes.'],
    inGuildes: ['Associer des enracinements différents limite la concurrence pour l’eau et les nutriments : la composition des guildes en tient compte.'],
  },
  pollination: {
    title: 'Pollinisation',
    what: [
      'Autofertile : une seule plante suffit pour fructifier. Partiellement autofertile : elle fructifie mieux avec une autre variété. Pollinisateur requis : il faut une autre variété compatible à proximité. Pieds mâle et femelle : seuls les pieds femelles donnent des fruits, et il faut un pied mâle.',
    ],
    inGuildes: ['Renseignée surtout pour les arbres et arbustes fruitiers.'],
  },
  succession: {
    title: 'Succession',
    what: [
      'Le stade de la succession écologique où l’espèce s’installe naturellement. Les pionnières colonisent les terrains ouverts et poussent vite ; les espèces de forêt mature s’installent à l’ombre, plus tard.',
    ],
    inGuildes: ['Utile pour échelonner les plantations : les pionnières protègent les espèces plus lentes au début.'],
  },
  origin: {
    title: 'Origine',
    what: ['Indigène en France : présente naturellement dans la flore française. Européenne : indigène ailleurs en Europe. Exotique : originaire d’un autre continent.'],
    inGuildes: ['Le catalogue permet de filtrer les plantes indigènes, souvent mieux adaptées à la faune locale.'],
  },
  completeness: {
    title: 'Fiche renseignée',
    what: ['La part des informations disponibles sur la fiche de la plante.'],
    inGuildes: [
      'Calcul : 70 % pour les données indispensables (strate, pH, rusticité, eau, lumière, taille) et 30 % pour les données complémentaires (fonctions, racines, floraison, succession, origine, etc.).',
      'Une valeur estimée, faute de source, compte pour moitié.',
    ],
  },
};

/** Définition associée à chaque critère du score « Sur votre terrain ». */
export const STAT_DEFINITION: Record<StatKey, DefinitionKey> = { soil: 'ph', climate: 'climate', altitude: 'altitude', water: 'water', light: 'light' };
