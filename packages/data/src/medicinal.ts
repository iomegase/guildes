import type { Plant, PlantPart } from '@guildes/engine';
import { binomial } from './merge';

/**
 * Plantes médicinales reconnues : espèces dont une drogue végétale fait l'objet d'une monographie
 * de l'Union européenne (EMA, comité HMPC), liste établie pour Guildes. Usage médicinal reconnu ≠ automédication :
 * la fiche renvoie à un professionnel. Noms binomiaux (genre espèce).
 */
export const MEDICINAL_EMA: readonly string[] = [
  'Achillea millefolium', 'Aesculus hippocastanum', 'Agrimonia eupatoria', 'Alchemilla vulgaris', 'Allium sativum', 'Aloe vera',
  'Althaea officinalis', 'Angelica archangelica', 'Arctium lappa', 'Arctostaphylos uva-ursi', 'Arnica montana', 'Artemisia absinthium',
  'Avena sativa', 'Betula pendula', 'Betula pubescens', 'Calendula officinalis', 'Capsella bursa-pastoris', 'Carum carvi',
  'Centaurium erythraea', 'Cichorium intybus', 'Cimicifuga racemosa', 'Citrus aurantium', 'Coriandrum sativum', 'Crataegus monogyna',
  'Crataegus laevigata', 'Cynara cardunculus', 'Cynara scolymus', 'Echinacea purpurea', 'Echinacea angustifolia', 'Echinacea pallida',
  'Eleutherococcus senticosus', 'Equisetum arvense', 'Eschscholzia californica', 'Eucalyptus globulus', 'Filipendula ulmaria', 'Foeniculum vulgare',
  'Fragaria vesca', 'Fraxinus excelsior', 'Fumaria officinalis', 'Gentiana lutea', 'Ginkgo biloba', 'Glycyrrhiza glabra',
  'Hamamelis virginiana', 'Harpagophytum procumbens', 'Hedera helix', 'Humulus lupulus', 'Hypericum perforatum', 'Juglans regia',
  'Juniperus communis', 'Lavandula angustifolia', 'Leonurus cardiaca', 'Levisticum officinale', 'Linum usitatissimum', 'Lythrum salicaria',
  'Malva sylvestris', 'Marrubium vulgare', 'Matricaria chamomilla', 'Matricaria recutita', 'Chamaemelum nobile', 'Melilotus officinalis',
  'Melissa officinalis', 'Mentha piperita', 'Mentha x piperita', 'Menyanthes trifoliata', 'Olea europaea', 'Ononis spinosa',
  'Origanum majorana', 'Orthosiphon stamineus', 'Panax ginseng', 'Passiflora incarnata', 'Pelargonium sidoides', 'Peumus boldus',
  'Pimpinella anisum', 'Plantago lanceolata', 'Plantago ovata', 'Plantago afra', 'Polygonum aviculare', 'Potentilla erecta',
  'Primula veris', 'Primula elatior', 'Quercus robur', 'Quercus petraea', 'Rhamnus frangula', 'Frangula alnus',
  'Rheum palmatum', 'Rhodiola rosea', 'Ribes nigrum', 'Rosa canina', 'Rosmarinus officinalis', 'Salvia rosmarinus',
  'Rubus idaeus', 'Ruscus aculeatus', 'Salix alba', 'Salix purpurea', 'Salix fragilis', 'Salvia officinalis',
  'Sambucus nigra', 'Serenoa repens', 'Silybum marianum', 'Solidago virgaurea', 'Solidago canadensis', 'Symphytum officinale',
  'Syzygium aromaticum', 'Tanacetum parthenium', 'Taraxacum officinale', 'Thymus vulgaris', 'Thymus zygis', 'Thymus serpyllum',
  'Tilia cordata', 'Tilia platyphyllos', 'Tilia tomentosa', 'Trigonella foenum-graecum', 'Tropaeolum majus', 'Urtica dioica',
  'Urtica urens', 'Vaccinium myrtillus', 'Vaccinium macrocarpon', 'Valeriana officinalis', 'Verbascum thapsus', 'Verbascum densiflorum',
  'Verbascum phlomoides', 'Verbena officinalis', 'Viola tricolor', 'Viola arvensis', 'Vitis vinifera', 'Zingiber officinale',
  'Hyssopus officinalis', 'Origanum vulgare', 'Satureja montana', 'Salvia sclarea', 'Lavandula latifolia', 'Agastache foeniculum',
  'Borago officinalis', 'Galium verum', 'Galium aparine', 'Glechoma hederacea', 'Lamium album', 'Prunella vulgaris',
  'Pulmonaria officinalis', 'Stellaria media', 'Tussilago farfara', 'Sanguisorba minor', 'Sanguisorba officinalis', 'Geum urbanum',
];

/**
 * La fonction « médicinale » et la catégorie PPAM suivent la pharmacopée (Duke, TCM-MKG, EMA) : Permapeople en renseigne
 * très peu. Renvoie le nombre de plantes modifiées.
 */
export function markMedicinal(plants: Plant[], binomials: Iterable<string>): number {
  const keys = new Set([...binomials].map((b) => binomial(b)));
  let n = 0;
  for (const p of plants) {
    if (!keys.has(binomial(p.latin))) continue;
    const fn = !p.functions.includes('MEDICINAL');
    const cat = !p.categories.includes('PPAM');
    if (fn) p.functions.push('MEDICINAL');
    if (cat) p.categories.push('PPAM');
    if (fn || cat) n++;
  }
  return n;
}

// Noms pharmaceutiques latins (pharmacopée chinoise) : la partie employée est un des mots du nom (« Fructus Lycii »).
const LATIN_PART: Record<string, PlantPart> = {
  radix: 'root', rhizoma: 'rhizome', bulbus: 'bulb', cortex: 'bark', lignum: 'wood', caulis: 'stem', ramulus: 'stem',
  folium: 'leaf', flos: 'flower', spica: 'flower', fructus: 'fruit', pericarpium: 'peel', semen: 'seed', herba: 'aerial', resina: 'resin',
};

// Champ « Medicinal parts » de Permapeople (anglais, séparé par des virgules).
const EN_PART: Record<string, PlantPart> = {
  root: 'root', roots: 'root', rhizome: 'rhizome', rhizomes: 'rhizome', bulb: 'bulb', bulbs: 'bulb', bark: 'bark', wood: 'wood',
  stem: 'stem', stems: 'stem', leaf: 'leaf', leaves: 'leaf', flower: 'flower', flowers: 'flower', fruit: 'fruit', fruits: 'fruit',
  seed: 'seed', seeds: 'seed', resin: 'resin', 'whole plant': 'whole',
};

const uniq = <T>(xs: T[]) => [...new Set(xs)];

export function partsFromPharmaName(name: string): PlantPart[] {
  return uniq(name.toLowerCase().split(/\s+/).flatMap((w) => (LATIN_PART[w] ? [LATIN_PART[w]] : [])));
}

export function partsFromPermapeople(value: string): PlantPart[] {
  return uniq(value.split(',').flatMap((w) => {
    const p = EN_PART[w.trim().toLowerCase()];
    return p ? [p] : [];
  }));
}
