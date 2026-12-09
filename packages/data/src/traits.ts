import type { Nativeness, Plant, PlantTraits, Pollination, Propagation, RootDepth, RootSystem, Succession } from '@guildes/engine';

/**
 * Traits complémentaires v0.1 (curation, à enrichir par Permapeople / PFAF / GBIF).
 * Format : id | pollinisation | racines | profondeur | floraison | gel tardif | succession | indigénat |
 *          sécheresse 0-2 | vent 0-2 | multiplication | toxicité / précautions
 * Pollinisation : S autofertile, P partiellement, C pollinisateur requis, D dioïque, - sans objet
 * Racines : T pivotant, F fasciculé, S traçant, Tu tubéreux, Rh rhizome — Profondeur : S superficiel, M moyen, D profond
 * Succession : P pionnière, I intermédiaire, M mature — Indigénat : F France, E Europe, X exotique
 * Multiplication : s semis, c bouture, l marcottage, d division, g greffe, k drageons
 */
const ROWS = `
chataignier|C|T|D|6-7|0|M|F|1|1|s,g|
noyer|P|T|D|4-5|1|M|E|1|1|s,g|feuilles et brou (juglone)
noyer-noir|P|T|D|5|1|M|X|1|1|s,g|juglone
pacanier|C|T|D|5|1|M|X|1|1|g|
cerisier|C|T|D|4|1|I|F|1|1|g,s|noyaux, feuilles fanées
tilleul|S|T|D|6-7|0|M|F|1|2|s,l|
aulne-glutineux|S|F|M|2-3|0|P|F|0|2|s|
aulne-cordata|S|F|M|2-3|0|P|E|2|2|s|
robinier|S|S|D|5-6|0|P|X|2|2|s,k|écorce, graines, feuilles
bouleau|S|S|S|4|0|P|F|1|2|s|
murier-blanc|P|S|M|4-5|0|I|X|2|1|c,s|
cormier|S|T|D|5|0|M|F|2|2|s,g|
pommier|C|S|M|4-5|1|I|F|1|1|g|pépins (amygdaline)
poirier|C|T|D|4|1|I|F|1|1|g|
prunier|P|S|M|4|1|I|E|1|1|g,k|noyaux
mirabellier|S|S|M|4|1|I|E|1|1|g|noyaux
abricotier|S|S|M|3|1|I|X|2|0|g|amandes des noyaux
pecher|S|S|M|3-4|1|I|X|1|0|g,s|noyaux
griottier|S|S|M|4|1|I|E|1|1|g,k|
cognassier|S|S|M|5|0|I|X|1|1|g,c,l|pépins
neflier|S|S|M|5|0|I|E|1|1|g|
figuier|S|S|D|-|0|I|E|2|1|c,l|latex irritant
kaki|S|T|D|5|0|I|X|1|1|g|
plaqueminier-virginie|D|T|D|6|0|I|X|2|1|s,g|
asiminier|C|T|M|4-5|1|M|X|0|0|s,g|
amandier|C|T|D|2-3|1|I|X|2|1|g|amandes amères
olivier|P|S|M|5-6|0|M|X|2|2|c,g|
murier-noir|S|S|M|5|0|I|X|2|1|c,l|
sureau|S|F|M|5-6|0|P|F|1|1|c,s|feuilles, tiges, baies vertes crues
cornouiller-male|P|F|M|2-3|0|I|E|2|2|s,l|
jujubier|P|T|D|6-7|0|I|X|2|1|k,g|
arbousier|S|F|M|10-12|0|I|F|2|2|s,c|
azerolier|S|T|D|5|0|I|E|2|1|g|
aubepine|S|T|D|4-5|0|P|F|2|2|s|
sorbier|S|S|M|5-6|0|P|F|1|2|s|fruits crus (à cuire)
amelanchier|S|F|M|4|0|P|E|1|2|s,k|graines
cedrele|S|S|M|6-7|0|I|X|1|1|k,s|
albizia|S|S|M|6-8|0|P|X|2|1|s|
erable-champetre|S|S|M|4-5|0|I|F|2|2|s|
saule-osier|S|F|S|3-4|0|P|F|0|2|c|
laurier-sauce|D|F|M|3-4|0|M|E|2|1|c,s|
noisetier|C|F|M|1-3|0|I|F|1|2|l,k,s|
prunellier|S|S|M|3-4|0|P|F|2|2|k,s|noyaux
poivrier-sichuan|P|F|M|4-5|0|I|X|1|1|s,c|
eleagnus-umbellata|P|F|M|5|0|P|X|2|2|s,c|
eleagnus-multiflora|S|F|M|4|0|P|X|1|2|c|
eleagnus-ebbingei|P|F|M|10-11|0|P|X|2|2|c|
argousier|D|S|S|3-4|0|P|F|2|2|k,s,c|
caraganier|S|T|D|5|0|P|X|2|2|s|graines crues
baguenaudier|S|T|M|5-7|0|P|E|2|2|s|graines
genet|S|T|D|5|0|P|F|2|2|s|toute la plante (alcaloïdes)
ajonc|S|T|D|2-5|0|P|F|2|2|s|
groseillier|S|F|S|4|1|I|F|1|1|c,l|
cassissier|P|F|S|4|1|I|F|0|1|c|
groseillier-maquereau|S|F|S|4|1|I|F|1|1|c,l|
casseillier|S|F|S|4|1|I|X|1|1|c|
framboisier|S|F|S|6-7|0|P|F|0|1|k,d|
ronce-sans-epines|S|F|M|6-7|0|P|E|1|1|l,c|
myrtillier-geant|P|F|S|4-5|1|I|X|0|1|c|
camerisier|C|F|S|2-3|0|I|X|1|2|c|
aronia|S|F|M|5|0|I|X|1|2|c,k|
goji|S|S|M|6-9|0|P|X|2|1|c,k|feuilles
feijoa|P|F|S|6|0|I|X|1|1|c,s|
grenadier|S|S|M|6-7|0|I|X|2|1|c|
rosier-rugueux|S|S|M|6-9|0|P|X|2|2|k,s|poils des graines irritants
eglantier|S|S|M|5-6|0|P|F|2|2|s,k|poils des graines irritants
epine-vinette|S|S|M|5|1|P|F|2|2|s|toutes parties sauf fruits mûrs
mahonia|S|S|S|3-4|0|I|X|1|1|s,k|
lavande|-|F|M|6-8|0|I|F|2|2|c,s|
romarin|-|F|M|2-5|0|I|F|2|1|c|
sauge|-|F|M|5-6|0|I|E|2|1|c,s|
vigne|S|T|D|6|1|I|E|2|1|c,g|
kiwai|D|S|M|6|1|M|X|0|0|c,g|
kiwi|D|S|M|5-6|1|M|X|0|0|c,g|
houblon|D|Rh|D|7-8|0|I|F|1|1|d,c|
akebia|C|S|M|4|1|M|X|1|1|s,l|
schisandra|D|S|M|5|0|M|X|0|0|s,l|
chevrefeuille|S|F|M|6-9|0|M|F|1|1|c,l|baies toxiques
passiflore|C|Tu|M|7-9|0|I|X|1|1|s,c|
glycine-tubereuse|-|Tu|M|7-8|0|I|X|0|1|d|tubercules crus : cuire
consoude|-|T|D|5-8|0|I|E|2|2|d|alcaloïdes : pas d'usage interne prolongé
rhubarbe|-|T|D|5-6|0|I|X|1|2|d|feuilles toxiques
artichaut|-|T|D|7-8|0|I|E|2|1|d,s|
asperge|-|F|D|5-6|0|I|E|2|1|d,s|baies
oseille|-|T|M|5-6|0|I|F|1|2|d,s|oxalates : modération
ail-des-ours|-|Tu|S|4-5|0|M|F|0|1|s,d|confusion possible avec muguet et colchique
achillee|-|Rh|M|6-9|0|P|F|2|2|d,s|
ortie|-|Rh|S|6-9|0|P|F|1|2|d,s|
trefle-blanc|-|S|S|5-9|0|P|F|1|2|s|
lupin|-|T|D|6-7|0|P|X|1|1|s|graines amères toxiques
luzerne|-|T|D|6-8|0|P|E|2|2|s|
topinambour|-|Tu|M|9-10|0|P|X|2|2|d|
fraisier|-|F|S|4-6|1|I|X|0|1|k,d|
fraisier-bois|-|F|S|4-9|0|I|F|1|1|k,s|
pissenlit|-|T|D|3-5|0|P|F|2|2|s|
chicoree-sauvage|-|T|D|7-9|0|P|F|2|2|s|
raifort|-|T|D|5-6|0|I|E|1|2|d|
menthe-poivree|-|Rh|S|7-9|0|I|E|0|1|d,c|
tanaisie|-|Rh|M|7-9|0|P|F|2|2|d,s|toxique en usage interne
absinthe|-|T|M|7-9|0|P|F|2|2|s,c|thuyone : usage encadré
thym|-|F|S|5-7|0|I|E|2|2|c,s|
melisse|-|F|M|6-8|0|I|E|1|1|d,s|
bourrache|-|T|M|5-9|0|P|E|1|1|s|alcaloïdes : modération
souci|-|F|S|6-10|0|P|E|1|1|s|
phacelie|-|F|M|6-8|0|P|X|2|1|s|
sarrasin|-|T|M|7-8|0|P|X|1|1|s|
pomme-de-terre|-|Tu|S|7|0|P|X|0|1|s,d|parties vertes et tubercules verdis
tomate|-|F|M|6-9|0|P|X|1|0|s|feuilles et fruits verts
haricot-sec|-|T|M|6-8|0|P|X|1|1|s|crus (lectines) : bien cuire
haricot-espagne|-|Tu|M|7-9|0|P|X|1|1|s|crus (lectines) : bien cuire
lentille|-|T|M|6-7|0|P|X|2|1|s|
pois-chiche|-|T|D|6-7|0|P|X|2|1|s|
lupin-blanc|-|T|D|6|0|P|X|1|1|s|variétés amères toxiques : choisir des variétés douces
soja|-|T|M|7|0|P|X|1|1|s|cru : bien cuire
quinoa|-|T|D|7-8|0|P|X|2|1|s|saponines : rincer
amarante|-|T|D|7-9|0|P|X|2|1|s|
courge|-|F|M|7-8|0|P|X|1|1|s|
mais|-|F|M|7|0|P|X|1|0|s|
`;

const POLL: Record<string, Pollination | undefined> = { S: 'SELF', P: 'PARTIAL', C: 'CROSS', D: 'DIOECIOUS', '-': undefined };
const ROOT: Record<string, RootSystem> = { T: 'TAP', F: 'FIBROUS', S: 'SPREADING', Tu: 'TUBEROUS', Rh: 'RHIZOME' };
const DEPTH: Record<string, RootDepth> = { S: 'SHALLOW', M: 'MEDIUM', D: 'DEEP' };
const SUCC: Record<string, Succession> = { P: 'PIONEER', I: 'INTERMEDIATE', M: 'MATURE' };
const NAT: Record<string, Nativeness> = { F: 'FR', E: 'EUROPE', X: 'EXOTIC' };
const PROP: Record<string, Propagation> = { s: 'SEED', c: 'CUTTING', l: 'LAYERING', d: 'DIVISION', g: 'GRAFT', k: 'SUCKER' };

function months(spec: string): number[] | undefined {
  if (!spec || spec === '-') return undefined;
  const out: number[] = [];
  for (const part of spec.split(',')) {
    const [a, b] = part.split('-').map(Number);
    if (!b) out.push(a);
    else if (a <= b) for (let m = a; m <= b; m++) out.push(m);
    else for (let m = a; m <= b + 12; m++) out.push(((m - 1) % 12) + 1);
  }
  return out;
}

export function parseTraitRow(line: string): [string, PlantTraits] {
  const f = line.split('|');
  if (f.length !== 12) throw new Error(`12 colonnes attendues : ${line}`);
  const [id, pol, root, depth, flower, frost, succ, nat, drought, wind, prop, tox] = f;
  const map = <T>(m: Record<string, T>, k: string) => {
    if (k === '-' || k === '') return undefined;
    if (!(k in m)) throw new Error(`Code inconnu « ${k} » : ${line}`);
    return m[k];
  };
  return [
    id,
    {
      pollination: POLL[pol],
      rootSystem: map(ROOT, root),
      rootDepth: map(DEPTH, depth),
      floweringMonths: months(flower),
      lateFrostSensitive: frost === '1',
      succession: map(SUCC, succ),
      native: map(NAT, nat),
      droughtTolerance: Number(drought) as 0 | 1 | 2,
      windTolerance: Number(wind) as 0 | 1 | 2,
      propagation: prop ? prop.split(',').map((c) => map(PROP, c)!) : undefined,
      toxicity: tox || undefined,
    },
  ];
}

export const TRAITS = new Map(
  ROWS.trim()
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .map(parseTraitRow),
);

/** Fusionne les traits dans les fiches plantes. */
export function withTraits(plants: Plant[]): Plant[] {
  return plants.map((p) => (TRAITS.has(p.id) ? { ...p, traits: { ...p.traits, ...TRAITS.get(p.id) } } : p));
}
