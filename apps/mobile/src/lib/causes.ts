import type { Definition } from './definitions';

/**
 * Explication de chaque règle d'incompatibilité (« À éviter »), par mécanisme : ce qui se passe, le niveau de preuve,
 * les sources réellement lues (revue de décembre 2026).
 */
export const CAUSES: Record<string, Definition> = {
  'juglone (allélopathie du noyer)': {
    title: 'Juglone (allélopathie du noyer)',
    what: [
      'Les noyers produisent de la juglone, une substance présente dans leurs feuilles, leurs brous et leurs racines. Près des noyers, certaines plantes jaunissent, flétrissent et dépérissent : c’est l’effet attribué à la juglone.',
      'Les plantes citées comme sensibles comprennent la tomate, la pomme de terre, l’aubergine et le poivron, le pommier, le rhododendron et l’azalée.',
    ],
    inGuildes: [
      'Niveau de preuve : observé. Les listes de plantes sensibles reposent sur l’observation, pas sur des essais (UW-Madison Extension). Le rôle exact de la juglone est discuté : selon l’université du Maryland (2023), aucune preuve scientifique concluante ne la désigne comme cause.',
      'Les sources consultées portent surtout sur le noyer noir ; le noyer commun produit aussi de la juglone, étudiée surtout en laboratoire.',
      'Conseil : planter les espèces sensibles hors de l’aplomb de la couronne, et ne pas pailler avec des feuilles ou des copeaux de noyer.',
    ],
    sources: [
      { label: 'UW-Madison Extension, Black walnut toxicity', url: 'https://hort.extension.wisc.edu/articles/black-walnut-toxicity/' },
      { label: 'University of Maryland Extension, Walnut toxicity – juglone (2023)', url: 'https://extension.umd.edu/resource/walnut-toxicity-juglone' },
    ],
  },
  'allélopathie du fenouil': {
    title: 'Allélopathie du fenouil',
    what: [
      'Le fenouil est réputé freiner la croissance de ses voisins par des substances qu’il libère (allélopathie). Des effets sur la germination des graines ont été observés, mais les preuves au jardin restent faibles.',
      'En pratique, l’ombre et la concurrence des racines d’un grand pied de fenouil gênent sans doute davantage.',
    ],
    inGuildes: [
      'Niveau de preuve : tradition. La règle s’applique aux légumes, surtout ceux que l’on sème : tenir le fenouil à quelques pas.',
    ],
    sources: [{ label: 'Extension Foundation, Ask Extension : le fenouil est-il allélopathique ?', url: 'https://ask.extension.org/kb/faq.php?id=895018' }],
  },
  'allélopathie de l’absinthe': {
    title: 'Allélopathie de l’absinthe',
    what: [
      'Des extraits aqueux d’absinthe réduisent la germination et la croissance des jeunes plants de plusieurs espèces, en laboratoire. Une étude note que certaines plantes, comme le souci ou l’hysope, la supportent, et d’autres, comme le basilic ou l’origan, non.',
      'Aucune étude de terrain n’a été trouvée sur l’effet d’un pied d’absinthe sur ses voisins.',
    ],
    inGuildes: [
      'Niveau de preuve : tradition, appuyée par des essais en laboratoire. La règle se limite aux légumes, surtout sensibles au stade du semis.',
    ],
    sources: [
      { label: 'Kapoor et al. (2019), extraits d’absinthe et germination, Plants', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6963407' },
      { label: 'Kornilova (2014), absinthe et plantes médicinales', url: 'https://ideas.repec.org/a/bnu/journl/v7y2014i3p24-30.html' },
    ],
  },
  'concurrence (envahissant)': {
    title: 'Concurrence (plante envahissante)',
    what: [
      'Pas d’incompatibilité chimique : la plante s’étend et prend la place de ses voisines.',
      'Topinambour : jusqu’à 3 m de haut ; chaque morceau de tubercule laissé en terre repart (RHS). Menthes : très vigoureuses, elles s’étalent vite ; la RHS conseille de les cultiver en pot ou dans un seau sans fond.',
    ],
    inGuildes: ['Niveau de preuve : observé. Contenir la plante (bordure enterrée, pot) suffit à lever le problème.'],
    sources: [
      { label: 'RHS, Jerusalem artichokes', url: 'https://www.rhs.org.uk/vegetables/jerusalem-artichokes/grow-your-own' },
      { label: 'RHS, Mint', url: 'https://www.rhs.org.uk/herbs/mint/grow-your-own' },
    ],
  },
  'maladies partagées (même famille)': {
    title: 'Maladies partagées (solanacées)',
    what: [
      'Tomate, pomme de terre, aubergine et poivron sont de la même famille et partagent des maladies. Le mildiou (Phytophthora infestans), la maladie la plus grave de la pomme de terre, touche aussi la tomate (RHS).',
    ],
    inGuildes: ['Niveau de preuve : observé. Éviter de les grouper et faire tourner les cultures limite la propagation.'],
    sources: [{ label: 'RHS, Potato and tomato blight', url: 'https://www.rhs.org.uk/disease/potato-and-tomato-blight' }],
  },
};
