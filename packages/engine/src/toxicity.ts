import type { Plant } from './types';

/** Mise en garde d'une plante, en français, avec sa gravité. */
export interface ToxicityInfo {
  /** danger : plante toxique (ne pas consommer) ; precaution : partie à éviter (noyaux, pépins, feuilles…) ou autre mise en garde. */
  level: 'danger' | 'precaution';
  text: string;
}

/** Mentions Permapeople (anglais) traduites ; « Weed potential » n'est pas une mise en garde de toxicité. */
const PP_FR: [RegExp, string][] = [
  [/^toxic for cats$/i, 'toxique pour les chats'],
  [/^toxic$/i, 'toxique'],
  [/^poisonous seeds$/i, 'graines toxiques'],
  [/^poisonous leaves$/i, 'feuilles toxiques'],
  [/^invasive$/i, 'envahissante'],
  [/^not for compost$/i, 'à ne pas composter'],
  [/^not for insects or bees$/i, 'néfaste aux insectes et aux abeilles'],
  [/^dont touch$/i, 'ne pas toucher'],
  [/^prone to white pine blister rust$/i, 'sensible à la rouille vésiculeuse du pin'],
  [/^weed potential$/i, ''],
];

/**
 * Mise en garde d'une plante, ou undefined. « Danger » : la plante elle-même est toxique (mention Permapeople
 * « Toxic », « Poisonous… », « dont touch ») ; les fiches vérifiées nomment les parties à éviter → « précaution ».
 */
export function toxicityInfo(p: Plant): ToxicityInfo | undefined {
  const raw = p.traits?.toxicity?.trim();
  if (!raw) return undefined;
  const isEnglish = PP_FR.some(([re]) => raw.split(/,\s*/).some((t) => re.test(t.trim())));
  if (!isEnglish) return { level: 'precaution', text: raw };
  const parts = raw
    .split(/,\s*/)
    .map((t) => {
      const hit = PP_FR.find(([re]) => re.test(t.trim()));
      return hit ? hit[1] : t.trim();
    })
    .filter(Boolean);
  if (!parts.length) return undefined;
  const danger = /toxic|poison|dont touch/i.test(raw);
  // En cas de danger, « toxique » est déjà dit par le niveau : le texte garde les précisions.
  const text = (danger ? parts.filter((x) => x !== 'toxique') : parts).join(', ');
  return { level: danger ? 'danger' : 'precaution', text };
}
