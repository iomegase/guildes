import type { BodySystem, Tradition } from '@guildes/engine';

/**
 * Correspondances Dr. Duke (ETHNOBOT, USDA, CC0) → Guildes. Un usage traditionnel n'est pas une efficacité démontrée.
 * Format : activité → [systèmes, propriété française (facultative)].
 */
type S = BodySystem;
const A: Record<string, [S[], string?]> = {
  // Nerveux
  Sedative: [['NERVEUX'], 'sédative'], Nervine: [['NERVEUX'], 'calmante'], Tranquilizer: [['NERVEUX'], 'calmante'], Calmative: [['NERVEUX'], 'calmante'],
  Insomnia: [['NERVEUX'], 'aide au sommeil'], Soporific: [['NERVEUX'], 'aide au sommeil'], Hypnotic: [['NERVEUX'], 'aide au sommeil'], Hysteria: [['NERVEUX']],
  Nerves: [['NERVEUX']], Neurasthenia: [['NERVEUX']], 'Ache(Head)': [['NERVEUX'], 'contre les maux de tête'], Vertigo: [['NERVEUX']], Epilepsy: [['NERVEUX']],
  Anodyne: [['NERVEUX', 'MUSCULO'], 'antalgique'], Analgesic: [['NERVEUX', 'MUSCULO'], 'antalgique'], Pain: [['NERVEUX', 'MUSCULO'], 'antalgique'], Stimulant: [['NERVEUX'], 'stimulante'],
  'CNS stimulant': [['NERVEUX'], 'stimulante'], Tonic: [['IMMUNITAIRE'], 'tonique'], Restorative: [['IMMUNITAIRE'], 'tonique'], Debility: [['IMMUNITAIRE'], 'tonique'],
  // Respiratoire
  Expectorant: [['RESPIRATOIRE'], 'expectorante'], Cough: [['RESPIRATOIRE'], 'contre la toux'], Antitussive: [['RESPIRATOIRE'], 'contre la toux'], Pectoral: [['RESPIRATOIRE'], 'pectorale'],
  Bronchitis: [['RESPIRATOIRE']], Asthma: [['RESPIRATOIRE']], Catarrh: [['RESPIRATOIRE']], Cold: [['RESPIRATOIRE', 'IMMUNITAIRE']], 'Chest-Cold': [['RESPIRATOIRE']],
  'Cold(Head)': [['RESPIRATOIRE']], Flu: [['RESPIRATOIRE', 'IMMUNITAIRE']], 'Sore(Throat)': [['RESPIRATOIRE', 'SENSORIEL']], Throat: [['RESPIRATOIRE']], Lung: [['RESPIRATOIRE']],
  Chest: [['RESPIRATOIRE']], Pertussis: [['RESPIRATOIRE']], Laryngitis: [['RESPIRATOIRE']], Hoarseness: [['RESPIRATOIRE']], Pharyngitis: [['RESPIRATOIRE']], Tonsillitis: [['RESPIRATOIRE']],
  Dyspnea: [['RESPIRATOIRE']], Respiratory: [['RESPIRATOIRE']], Congestion: [['RESPIRATOIRE']], Gargle: [['RESPIRATOIRE', 'SENSORIEL']],
  // Digestif
  Carminative: [['DIGESTIF'], 'carminative'], Stomachic: [['DIGESTIF'], 'stomachique'], Digestive: [['DIGESTIF'], 'digestive'], Dyspepsia: [['DIGESTIF'], 'digestive'],
  Indigestion: [['DIGESTIF'], 'digestive'], Apertif: [['DIGESTIF'], 'apéritive'], Laxative: [['DIGESTIF'], 'laxative'], Aperient: [['DIGESTIF'], 'laxative'], Constipation: [['DIGESTIF'], 'laxative'],
  Purgative: [['DIGESTIF'], 'purgative'], Cathartic: [['DIGESTIF'], 'purgative'], Diarrhea: [['DIGESTIF'], 'antidiarrhéique'], Antidiarrheic: [['DIGESTIF'], 'antidiarrhéique'],
  Dysentery: [['DIGESTIF']], Colic: [['DIGESTIF'], 'antispasmodique'], 'Ache(Stomach)': [['DIGESTIF']], Stomach: [['DIGESTIF']], Gastritis: [['DIGESTIF']], Gastralgia: [['DIGESTIF']],
  Nausea: [['DIGESTIF'], 'contre les nausées'], Flatulence: [['DIGESTIF'], 'carminative'], Vermifuge: [['DIGESTIF'], 'vermifuge'], Anthelminthic: [['DIGESTIF'], 'vermifuge'],
  Taenifuge: [['DIGESTIF'], 'vermifuge'], Enteritis: [['DIGESTIF']], Piles: [['DIGESTIF', 'CARDIO']], Hiccup: [['DIGESTIF']], Bowel: [['DIGESTIF']], Emetic: [['DIGESTIF'], 'émétique'],
  Astringent: [['DIGESTIF', 'CUTANE'], 'astringente'], Bitter: [['DIGESTIF'], 'amère'],
  // Foie
  Liver: [['HEPATO']], Jaundice: [['HEPATO']], Hepatitis: [['HEPATO']], Hepatosis: [['HEPATO']], Cholagogue: [['HEPATO'], 'cholagogue'], Gall: [['HEPATO']], Deobstruent: [['HEPATO']],
  // Urinaire
  Diuretic: [['URINAIRE'], 'diurétique'], Kidney: [['URINAIRE']], Bladder: [['URINAIRE']], Cystitis: [['URINAIRE']], Gravel: [['URINAIRE']], Stone: [['URINAIRE']], Calculus: [['URINAIRE']],
  Lithontriptic: [['URINAIRE']], Nephritis: [['URINAIRE']], Urethritis: [['URINAIRE']], Dropsy: [['URINAIRE', 'CARDIO']], Edema: [['URINAIRE', 'CARDIO']], Oliguria: [['URINAIRE']], Enuresis: [['URINAIRE']],
  Urogenital: [['URINAIRE', 'REPRODUCTEUR']],
  // Cœur, circulation
  Cardiotonic: [['CARDIO'], 'cardiotonique'], Heart: [['CARDIO']], Cardiac: [['CARDIO']], Hypertension: [['CARDIO']], Circulation: [['CARDIO']], Palpitation: [['CARDIO']],
  Hemostat: [['CARDIO', 'CUTANE'], 'hémostatique'], Hemostatic: [['CARDIO', 'CUTANE'], 'hémostatique'], Styptic: [['CARDIO', 'CUTANE'], 'hémostatique'], Hemorrhage: [['CARDIO']],
  Epistaxis: [['CARDIO']], Anemia: [['CARDIO']], Blood: [['CARDIO']], Depurative: [['CUTANE', 'URINAIRE'], 'dépurative'], Alterative: [['CUTANE'], 'dépurative'],
  // Immunité, fièvre
  Fever: [['IMMUNITAIRE'], 'fébrifuge'], Febrifuge: [['IMMUNITAIRE'], 'fébrifuge'], Refrigerant: [['IMMUNITAIRE'], 'rafraîchissante'], Sudorific: [['IMMUNITAIRE'], 'sudorifique'],
  Diaphoretic: [['IMMUNITAIRE'], 'sudorifique'], Antiseptic: [['IMMUNITAIRE', 'CUTANE'], 'antiseptique'], Bactericide: [['IMMUNITAIRE'], 'antibactérienne'], Antibiotic: [['IMMUNITAIRE'], 'antibactérienne'],
  Viricide: [['IMMUNITAIRE'], 'antivirale'], Fungicide: [['CUTANE'], 'antifongique'], Infection: [['IMMUNITAIRE']], Scurvy: [['IMMUNITAIRE']], Chill: [['IMMUNITAIRE']],
  // Peau
  Wound: [['CUTANE'], 'cicatrisante'], Vulnerary: [['CUTANE'], 'cicatrisante'], Cicatrizant: [['CUTANE'], 'cicatrisante'], Sore: [['CUTANE']], Skin: [['CUTANE']], Burn: [['CUTANE']],
  Scald: [['CUTANE']], Boil: [['CUTANE']], Abscess: [['CUTANE']], Abcess: [['CUTANE']], Wart: [['CUTANE']], Corn: [['CUTANE']], Eczema: [['CUTANE']], Dermatosis: [['CUTANE']],
  Dermatitis: [['CUTANE']], Rash: [['CUTANE']], Itch: [['CUTANE']], Ringworm: [['CUTANE']], Scabies: [['CUTANE']], Psoriasis: [['CUTANE']], Pimple: [['CUTANE']], Bruise: [['CUTANE']],
  Emollient: [['CUTANE'], 'émolliente'], Demulcent: [['CUTANE', 'DIGESTIF'], 'adoucissante'], Poultice: [['CUTANE']], Cataplasm: [['CUTANE']], Swelling: [['CUTANE', 'MUSCULO']],
  Inflammation: [['MUSCULO', 'CUTANE'], 'anti-inflammatoire'], Antiphlogistic: [['MUSCULO'], 'anti-inflammatoire'], 'Bite(Bug)': [['CUTANE']], Alopecia: [['CUTANE']], Dandruff: [['CUTANE']],
  Herpes: [['CUTANE']], Whitlow: [['CUTANE']], Carbuncle: [['CUTANE']], Erysipelas: [['CUTANE']], Callus: [['CUTANE']], Pediculicide: [['CUTANE'], 'antiparasitaire'], Parasiticide: [['CUTANE'], 'antiparasitaire'],
  'Repellant(Insect)': [['CUTANE'], 'répulsive'],
  // Muscles, articulations
  Rheumatism: [['MUSCULO']], Arthritis: [['MUSCULO']], Gout: [['MUSCULO']], Spasm: [['MUSCULO', 'DIGESTIF'], 'antispasmodique'], Antispasmodic: [['MUSCULO', 'DIGESTIF'], 'antispasmodique'],
  Sprain: [['MUSCULO']], Lumbago: [['MUSCULO']], 'Ache(Back)': [['MUSCULO']], Sciatica: [['MUSCULO']], Myalgia: [['MUSCULO']], Fracture: [['MUSCULO']], Trauma: [['MUSCULO']], Rubefacient: [['MUSCULO'], 'rubéfiante'],
  Bones: [['MUSCULO']], Liniment: [['MUSCULO']],
  // Reproduction
  Emmenagogue: [['REPRODUCTEUR'], 'emménagogue'], Dysmenorrhea: [['REPRODUCTEUR']], Amenorrhea: [['REPRODUCTEUR']], Menorrhagia: [['REPRODUCTEUR']], Leucorrhea: [['REPRODUCTEUR']],
  Lactogogue: [['REPRODUCTEUR'], 'galactogène'], Lactagogue: [['REPRODUCTEUR'], 'galactogène'], Uterus: [['REPRODUCTEUR']], Female: [['REPRODUCTEUR']], Parturition: [['REPRODUCTEUR']],
  Aphrodisiac: [['REPRODUCTEUR'], 'aphrodisiaque'], Impotency: [['REPRODUCTEUR']], Mastitis: [['REPRODUCTEUR']], Breast: [['REPRODUCTEUR']], Vaginitis: [['REPRODUCTEUR']], Fertility: [['REPRODUCTEUR']],
  // Métabolisme
  Diabetes: [['ENDOCRINIEN']], Hyperglycemia: [['ENDOCRINIEN']], Thirst: [['ENDOCRINIEN']], Obesity: [['ENDOCRINIEN']],
  // Sens, bouche
  Eye: [['SENSORIEL']], Ophthalmia: [['SENSORIEL']], Conjunctivitis: [['SENSORIEL']], Collyrium: [['SENSORIEL']], Cataract: [['SENSORIEL']], 'Ache(Ear)': [['SENSORIEL']], Earache: [['SENSORIEL']],
  Ear: [['SENSORIEL']], Deafness: [['SENSORIEL']], 'Ache(Tooth)': [['SENSORIEL'], 'contre les maux de dents'], Stomatitis: [['SENSORIEL']], Gingivitis: [['SENSORIEL']], Mouthwash: [['SENSORIEL']],
  Mouth: [['SENSORIEL']], Thrush: [['SENSORIEL']], Halitosis: [['SENSORIEL']], Caries: [['SENSORIEL']],
};

export const DUKE_ACTIVITY: Readonly<Record<string, [BodySystem[], string?]>> = A;

/** Activités qui signalent un risque (jamais affichées comme usages). */
export const DUKE_RISK: Readonly<Record<string, { level: 'R2' | 'R3'; reason: string }>> = {
  Poison: { level: 'R2', reason: 'signalée toxique dans certaines sources' },
  'Poison(Arrow)': { level: 'R3', reason: 'poison de flèche' },
  'Arrow-poison': { level: 'R3', reason: 'poison de flèche' },
  Narcotic: { level: 'R2', reason: 'narcotique' },
  Hallucinogen: { level: 'R2', reason: 'hallucinogène' },
  Intoxicant: { level: 'R2', reason: 'enivrante' },
  Cyanogenetic: { level: 'R2', reason: 'cyanogène (libère du cyanure)' },
  Abortifacient: { level: 'R2', reason: 'abortive : à éviter pendant la grossesse' },
  Ecbolic: { level: 'R2', reason: 'abortive : à éviter pendant la grossesse' },
  Emmenagogue: { level: 'R2', reason: 'emménagogue : à éviter pendant la grossesse' },
  Vesicant: { level: 'R2', reason: 'vésicante (irrite la peau)' },
};

/** Pays de l'usage → tradition. */
export function traditionOf(country: string): Tradition {
  const c = country.toLowerCase();
  if (/china|tibet|taiwan|hong ?kong|korea|japan|manchuria|mongol/.test(c)) return 'CHINE';
  if (/india|ceylon|sri lanka|pakistan|nepal|bangladesh|santal|ayurved/.test(c)) return 'INDE';
  if (/iraq|iran|persia|arab|turkey|syria|lebanon|israel|palestin|jordan|egypt|saudi|yemen|oman|kuwait|afghan/.test(c)) return 'MOYEN_ORIENT';
  if (/europe|spain|france|ital|german|engl|brit|scot|ireland|russia|poland|greece|portugal|balkan|yugo|romania|hungar|austria|swiss|switz|sweden|norw|denmark|finland|holland|netherl|belgi|czech|ukrain|crimea|cyprus|malta|mediterr|caucas/.test(c)) return 'EUROPE';
  if (/^us$|usa|america|canada|mexic|brazil|peru|bolivia|ecuador|colombia|venez|argent|chile|parag|urugu|guian|guyan|surinam|caribb|haiti|cuba|jamaica|trinidad|puerto|curacao|panama|costa rica|nicarag|hondur|guatem|salvador|belize|indian|amazon|antill|bahama|barbad|domin|grenad|martiniq|guadel|virgin|yucatan|cherokee|navajo|iroquo|apache|hopi|zuni|ojibw|blackfoot|cheyenne|sioux|lakota|algonq/.test(c)) return 'AMERIQUES';
  if (/africa|nigeria|ghana|kenya|tanzan|uganda|congo|zaire|ethiop|sudan|somal|madagas|mozamb|zimbab|zambia|malawi|angola|namib|botswana|senegal|guinea|ivory|cameroon|gabon|benin|togo|liberia|sierra|mali|niger|chad|morocc|algeri|tunis|libya|mauri|rwanda|burundi|lesotho|swazi|reunion|zulu|bantu/.test(c)) return 'AFRIQUE';
  if (/java|malay|indones|sumatra|borneo|philipp|thai|siam|vietnam|indochin|cambod|laos|burma|myanmar|new guinea|papua|fiji|hawai|samoa|tonga|polynes|melanes|microne|pacific|australia|new zealand|maori|solomon|vanuatu|caledon|celebes|moluc|bali|guam|tahiti/.test(c)) return 'ASIE_PACIFIQUE';
  return 'AUTRE';
}

/** Médecine chinoise (TCM-MKG, D7) → libellés français. */
export const TCM_FR: Readonly<Record<string, string>> = {
  'Cold therapeutic': 'froide', 'Cool therapeutic': 'fraîche', 'Neutral therapeutic': 'neutre', 'Warm therapeutic': 'tiède', 'Hot therapeutic': 'chaude',
  'Sweet medicinal': 'douce', 'Bitter medicinal': 'amère', 'Pungent medicinal': 'piquante', 'Salty medicinal': 'salée', 'Sour medicinal': 'acide', 'Astringent medicinal': 'astringente',
  'Lung meridian': 'Poumon', 'Large intestine meridian': 'Gros intestin', 'Stomach meridian': 'Estomac', 'Spleen meridian': 'Rate', 'Heart meridian': 'Cœur',
  'Small intestine meridian': 'Intestin grêle', 'Bladder meridian': 'Vessie', 'Kidney meridian': 'Rein', 'Pericardium meridian': 'Maître du cœur',
  'Triple burner meridian': 'Triple réchauffeur', 'Gallbladder meridian': 'Vésicule biliaire', 'Liver meridian': 'Foie',
};
