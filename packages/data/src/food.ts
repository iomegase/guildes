import type { FoodData, FoodGroup } from '@guildes/engine';

/**
 * Données alimentaires v0.1 — ESTIMATIONS INDICATIVES (source « estimation-v0.1 »).
 * À remplacer par : table Ciqual (ANSES) pour la nutrition (scripts/importers/ciqual.ts),
 * rendements de référence régionaux / Interfel / ITAB pour les rendements, puis récoltes réelles saisies.
 * Rendements « jardin » (amateur, bio, sans irrigation intensive), à maturité.
 *
 * Format : id | groupe | unité | rendement kg | part comestible | mois de récolte | mois de conservation |
 *          kcal | protéines g | lipides g | glucides g   (pour 100 g comestibles)
 * Groupe : F fruits, L légumes, P légumineuses sèches, N fruits à coque et graines, S féculents/céréales
 * Unité : P par plante, M par m²
 */
const ROWS = `
pommier|F|P|40|0.9|8-10|5|52|0.3|0.2|12
poirier|F|P|35|0.9|8-10|3|55|0.4|0.1|12
prunier|F|P|30|0.95|7-9|1|50|0.7|0.3|11
mirabellier|F|P|30|0.95|8|1|60|0.7|0.2|14
abricotier|F|P|25|0.93|6-7|1|48|0.9|0.4|10
pecher|F|P|20|0.9|7-8|1|40|0.9|0.25|9
griottier|F|P|15|0.9|6-7|1|55|1|0.3|12
cerisier|F|P|40|0.9|6|0|60|1|0.3|13
cognassier|F|P|25|0.85|10|2|57|0.4|0.1|13
neflier|F|P|15|0.8|11|1|50|0.5|0.2|11
figuier|F|P|15|1|8-9|1|70|0.8|0.3|16
kaki|F|P|30|0.95|10-11|2|70|0.6|0.2|16
plaqueminier-virginie|F|P|15|0.85|10-11|1|120|0.8|0.4|30
asiminier|F|P|10|0.7|9-10|0|80|1.2|1|18
amandier|N|P|4|0.4|9|12|600|21|52|8
olivier|N|P|15|0.8|11-12|12|145|1|15|4
murier-blanc|F|P|15|1|6-7|0|45|1.4|0.4|9
murier-noir|F|P|15|1|7-8|0|45|1.4|0.4|9
cormier|F|P|20|0.8|10|1|60|0.5|0.2|14
sureau|F|P|5|0.9|8-9|6|73|0.7|0.5|18
cornouiller-male|F|P|10|0.75|8-9|3|60|1|0.3|13
jujubier|F|P|10|0.9|9-10|3|80|1.2|0.2|20
arbousier|F|P|5|1|10-11|0|70|0.8|0.5|16
azerolier|F|P|10|0.8|9-10|1|55|0.5|0.2|13
sorbier|F|P|5|0.9|9-10|3|60|0.5|0.3|14
amelanchier|F|P|3|1|6-7|0|60|1|0.5|13
prunellier|F|P|2|0.7|10-11|3|50|0.5|0.2|11
noyer|N|P|20|0.45|9-10|12|700|15|65|7
noyer-noir|N|P|10|0.25|10|12|620|24|59|10
pacanier|N|P|10|0.5|10-11|12|690|9|72|5
chataignier|S|P|30|0.8|10-11|6|190|2.5|2|40
noisetier|N|P|3|0.45|8-9|12|650|15|62|7
groseillier|F|P|4|1|6-7|0|45|1.1|0.2|10
cassissier|F|P|3|1|7|0|65|1.4|0.4|14
groseillier-maquereau|F|P|4|1|6-7|0|45|0.9|0.6|10
casseillier|F|P|4|1|7|0|50|1|0.3|11
framboisier|F|P|1.5|1|6-9|0|45|1.2|0.6|8
ronce-sans-epines|F|P|6|1|7-9|0|45|1.4|0.5|9
myrtillier-geant|F|P|3|1|7-8|0|55|0.7|0.3|12
camerisier|F|P|2|1|5-6|0|55|1|0.3|12
aronia|F|P|5|1|8-9|6|50|0.7|0.2|12
goji|F|P|1.5|1|8-10|6|60|1|0.4|13
feijoa|F|P|5|0.6|10-11|1|55|1|0.4|13
grenadier|F|P|8|0.55|10|2|80|1.7|1|19
rosier-rugueux|F|P|1|0.6|9-10|6|90|1.5|0.5|20
eglantier|F|P|1|0.6|10-11|6|90|1.5|0.5|20
epine-vinette|F|P|1|0.9|9-10|6|70|1|0.5|15
mahonia|F|P|0.5|0.9|7-8|0|50|1|0.5|11
eleagnus-umbellata|F|P|6|0.9|9-10|1|60|1|1|13
eleagnus-multiflora|F|P|3|0.9|6-7|0|60|1|1|13
eleagnus-ebbingei|F|P|2|0.8|4-5|0|60|1|1|13
argousier|F|P|4|0.9|9-10|6|80|1.2|5|7
vigne|F|P|5|0.95|9-10|1|70|0.6|0.2|16
kiwai|F|P|15|1|9-10|2|60|1|0.5|13
kiwi|F|P|30|0.9|11|4|60|1|0.5|11
akebia|F|P|3|0.5|9-10|0|60|1|0.3|14
schisandra|F|P|1|1|9|6|60|1|0.5|13
passiflore|F|P|2|0.5|8-9|0|95|2.2|0.7|23
cedrele|L|P|1|1|4-5|0|45|6|1|7
bardane|L|P|0.5|0.8|10-11|3|70|1.5|0.2|17
houblon|L|P|0.2|1|3-4|0|30|3|0.4|4
capucine|L|M|1|1|6-10|0|20|2|0.3|3
fraisier|F|P|0.3|1|5-7|0|35|0.7|0.3|7
fraisier-bois|F|P|0.1|1|6-9|0|35|0.7|0.3|7
myrtille|F|P|0.2|1|7-8|0|55|0.7|0.3|12
melon|F|M|2|0.6|8-9|0|35|0.8|0.2|8
rhubarbe|L|P|3|0.9|4-6|0|20|0.9|0.2|3
artichaut|L|P|1.5|0.4|5-7|0|45|3|0.2|6
asperge|L|P|0.4|0.9|4-5|0|25|2.5|0.2|3
oseille|L|P|0.5|1|3-10|0|25|2|0.4|3
chou-daubenton|L|P|3|0.9|1-12|0|45|4|1|5
poireau-perpetuel|L|P|0.5|0.8|9,10,11,12,1,2,3|0|30|1.5|0.3|5
ciboulette|L|P|0.3|1|3-10|0|30|3|0.6|2
ciboule|L|P|0.4|1|3-11|0|30|1.8|0.2|5
oignon-rocambole|L|P|0.3|0.9|7-8|6|40|1.1|0.1|8
liveche|L|P|0.5|1|4-9|0|25|2|0.4|3
bon-henri|L|P|0.5|1|3-6|0|25|3|0.5|3
ail-des-ours|L|P|0.1|1|2-4|0|25|2|0.5|2
ortie|L|P|0.5|1|3-6|0|40|6|0.8|3
pissenlit|L|P|0.2|1|2-4|0|45|2.5|0.7|6
chicoree-sauvage|L|P|0.2|1|2-4|0|20|1.5|0.2|3
plantain|L|P|0.1|1|3-5|0|30|2|0.3|4
mauve|L|P|0.3|1|4-8|0|30|3|0.5|3
raifort|L|P|0.5|0.8|10-11|4|50|1.2|0.7|8
topinambour|S|P|2|0.85|11,12,1,2,3|0|75|2|0|17
crosne|S|P|0.3|0.95|11,12,1,2|0|70|2|0|15
igname-chine|S|P|1|0.85|10-11|5|100|1.5|0.1|23
glycine-tubereuse|S|P|0.5|0.85|10-11|4|160|4|0.5|35
capucine-tubereuse|S|P|1|0.9|11|3|50|1.5|0.5|10
oca|S|M|1.5|0.95|11|3|60|1|0.1|13
yacon|L|M|3|0.85|10-11|4|40|0.4|0.1|9
tomate|L|M|5|0.95|7-9|0|20|0.9|0.2|3
poivron|L|M|2.5|0.85|8-9|0|30|1|0.3|5
aubergine|L|M|3|0.9|8-9|0|25|1|0.2|4
pomme-de-terre|S|M|2.5|0.85|7-9|6|80|2|0.1|17
patate-douce|S|M|2|0.85|10|4|86|1.6|0.1|20
courgette|L|M|5|0.95|7-9|0|17|1.2|0.3|2
courge|L|M|3|0.8|9-10|5|35|1|0.1|7
courge-graines|N|M|0.06|1|9-10|12|560|30|49|10
concombre|L|M|5|0.95|7-9|0|12|0.7|0.1|2
haricot-nain|L|M|1.2|1|7-9|0|30|2|0.2|4
haricot-rames|L|M|2|1|7-9|0|30|2|0.2|4
pois|L|M|1|0.4|5-6|0|80|5.5|0.4|12
feve|L|M|1.5|0.3|5-6|0|70|6|0.5|10
haricot-espagne|P|M|0.25|1|9-10|12|330|22|1.5|55
haricot-sec|P|M|0.2|1|9-10|12|330|22|1.5|55
pois-chiche|P|M|0.15|1|8|12|360|19|6|55
lentille|P|M|0.12|1|7-8|12|350|24|1.5|55
lupin-blanc|P|M|0.25|0.9|8-9|12|370|36|10|20
soja|P|M|0.2|1|9-10|12|420|36|20|20
quinoa|S|M|0.2|1|9|12|370|14|6|64
amarante|S|M|0.2|1|9-10|12|370|14|7|65
sarrasin|S|M|0.15|1|9|12|340|13|3|70
mais|S|M|0.5|1|9-10|12|360|9|4|70
tournesol|N|M|0.15|0.55|9|12|580|21|51|12
lin|N|M|0.1|1|8|12|530|18|42|2
cameline|N|M|0.1|1|7|12|520|25|38|10
laitue|L|M|2.5|0.85|4-10|0|15|1.2|0.2|2
epinard|L|M|1.5|0.9|3-5,10-11|0|25|3|0.4|1.5
blette|L|M|4|0.9|6-11|0|20|2|0.2|3
betterave|L|M|3|0.85|7-10|5|45|1.6|0.1|8
carotte|L|M|3|0.9|7-11|5|40|0.8|0.2|8
panais|L|M|2.5|0.85|10,11,12,1,2|0|75|1.2|0.3|15
radis|L|M|1.5|0.9|4-6|0|15|0.7|0.1|2
navet|L|M|3|0.85|6,10,11|2|25|0.9|0.1|5
chou|L|M|4|0.8|9-11|3|25|1.3|0.1|4
brocoli|L|M|1.5|0.8|7-10|0|34|3|0.4|5
kale|L|M|2|0.9|10,11,12,1,2,3|0|45|4|1|5
roquette|L|M|1|1|4-6,9-10|0|25|2.6|0.7|2
poireau|L|M|3|0.8|9,10,11,12,1,2,3|0|30|1.5|0.3|5
oignon|L|M|3|0.9|7-8|8|40|1.1|0.1|8
echalote|L|M|1.5|0.9|7|8|70|2.5|0.1|15
ail|L|M|0.8|0.85|7|9|130|6|0.5|25
celeri|L|M|3|0.8|9-11|3|18|0.7|0.2|3
fenouil-bulbeux|L|M|2|0.8|7-10|0|30|1.2|0.2|5
claytone|L|M|1|1|11,12,1,2,3|0|20|2|0.3|3
mache|L|M|0.6|1|10,11,12,1,2,3|0|20|2|0.4|2
pourpier|L|M|1|1|6-9|0|20|1.5|0.4|3
tetragone|L|M|2|1|7-10|0|20|1.5|0.2|3
arroche|L|M|1.5|1|5-8|0|25|2.5|0.3|3
`;

const GROUP: Record<string, FoodGroup> = { F: 'FRUIT', L: 'LEGUME', P: 'PROTEO', N: 'NOIX_GRAINES', S: 'FECULENT' };

function months(spec: string): number[] {
  const out: number[] = [];
  for (const part of spec.split(',')) {
    const [a, b] = part.split('-').map(Number);
    if (b == null || Number.isNaN(b)) out.push(a);
    else for (let m = a; m <= b; m++) out.push(m);
  }
  return out;
}

export function parseFoodRow(line: string): FoodData {
  const f = line.split('|');
  if (f.length !== 11) throw new Error(`11 colonnes attendues : ${line}`);
  const [plantId, g, unit, y, edible, harvest, storage, kcal, protein, fat, carbs] = f;
  const group = GROUP[g];
  if (!group) throw new Error(`Groupe inconnu : ${line}`);
  return {
    plantId,
    group,
    unit: unit === 'M' ? 'M2' : 'PLANT',
    yieldKg: Number(y),
    edibleFraction: Number(edible),
    harvestMonths: months(harvest),
    storageMonths: Number(storage),
    per100g: { kcal: Number(kcal), protein: Number(protein), fat: Number(fat), carbs: Number(carbs) },
    source: 'estimation-v0.1',
  };
}

export const FOOD: FoodData[] = ROWS.trim()
  .split('\n')
  .map((l) => l.trim())
  .filter(Boolean)
  .map(parseFoodRow);
