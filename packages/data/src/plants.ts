import type { Category, Growth, Lifecycle, Light, Plant, PlantFunction, Stratum } from '@guildes/engine';

/**
 * Seed v0.1 — curation initiale (source « curation-v0.1 »), à enrichir / corriger
 * par les importeurs (USDA, Baseflor, PFAF, Tela Botanica…). Valeurs indicatives.
 *
 * Format d'une ligne (séparateur « | ») :
 * id | nom latin | nom commun | famille | strates | catégories | fonctions | cycle |
 * pH min-max | eau 1-5 | zone USDA min | lumière | hauteur m | largeur m | croissance |
 * années à maturité | hydromorphie 0-2 | altitude max | drapeaux
 *
 * Codes — strates : C canopée, S sous-canopée, B arbuste, H herbacée, G couvre-sol, R rhizosphère, L grimpante
 * catégories : L légume, F fruitier, P PPAM, S service, O ornement
 * fonctions : N fixateur d'azote, A accumulateur, M mellifère, E comestible, Md médicinale, Ar aromatique,
 *             W brise-vent, Mu paillage/biomasse, P répulsif, B auxiliaires, G couvre-sol
 * cycle : A annuelle, Bi bisannuelle, P vivace — lumière : S soleil, P mi-ombre, O ombre
 * croissance : L lente, M moyenne, R rapide — drapeaux : I envahissante
 */
const ROWS = `
chataignier|Castanea sativa|Châtaignier|Fagaceae|C|F|E,M|P|4.5-6.5|3|5|S,P|20|15|M|8|0|1000|
noyer|Juglans regia|Noyer commun|Juglandaceae|C|F|E|P|6-8|3|5|S|20|15|M|8|0|1000|
noyer-noir|Juglans nigra|Noyer noir|Juglandaceae|C|F,S|E,W|P|6-7.5|3|4|S|25|15|M|10|1|800|
pacanier|Carya illinoinensis|Pacanier|Juglandaceae|C|F|E|P|6-7.5|3|6|S|25|15|L|10|1|500|
cerisier|Prunus avium|Cerisier / merisier|Rosaceae|C|F|E,M|P|6-7.5|3|4|S|15|10|M|5|0|1200|
tilleul|Tilia cordata|Tilleul à petites feuilles|Malvaceae|C|P,S|M,Md,A,Mu|P|5.5-7.5|3|3|S,P|25|12|M|10|0|1400|
aulne-glutineux|Alnus glutinosa|Aulne glutineux|Betulaceae|C|S|N,W,Mu|P|5-7.5|5|3|S,P|20|8|R|5|2|1200|
aulne-cordata|Alnus cordata|Aulne de Corse|Betulaceae|C|S|N,W,Mu|P|5.5-8|3|5|S|15|7|R|5|1|1200|
robinier|Robinia pseudoacacia|Robinier faux-acacia|Fabaceae|C|S|N,M,W|P|5-8|2|4|S|20|10|R|4|0|1200|I
bouleau|Betula pendula|Bouleau verruqueux|Betulaceae|C|S,P|A,Md,W|P|4.5-7|3|2|S|20|8|R|5|1|1800|
murier-blanc|Morus alba|Mûrier blanc|Moraceae|C|F|E|P|5.5-7.5|2|5|S|12|10|R|4|0|800|
cormier|Sorbus domestica|Cormier|Rosaceae|C|F|E,M|P|6-8|2|5|S|15|10|L|10|0|900|
pommier|Malus domestica|Pommier (demi-tige)|Rosaceae|S|F|E,M|P|6-7|3|4|S|5|5|M|4|0|1200|
poirier|Pyrus communis|Poirier (demi-tige)|Rosaceae|S|F|E,M|P|6-7.5|3|5|S|6|5|M|5|1|1000|
prunier|Prunus domestica|Prunier|Rosaceae|S|F|E,M|P|6-7.5|3|5|S|6|5|M|4|1|1200|
mirabellier|Prunus domestica subsp. syriaca|Mirabellier|Rosaceae|S|F|E,M|P|6-7.5|3|5|S|5|5|M|4|0|1000|
abricotier|Prunus armeniaca|Abricotier|Rosaceae|S|F|E,M|P|6.5-8|2|5|S|5|5|M|4|0|1000|
pecher|Prunus persica|Pêcher|Rosaceae|S|F|E,M|P|6-7.5|3|6|S|5|5|R|3|0|900|
griottier|Prunus cerasus|Griottier|Rosaceae|S|F|E,M|P|6-7.5|3|4|S,P|5|4|M|3|0|1300|
cognassier|Cydonia oblonga|Cognassier|Rosaceae|S|F|E,M|P|5.5-7.5|3|5|S|5|4|M|5|1|900|
neflier|Mespilus germanica|Néflier|Rosaceae|S|F|E,M|P|5.5-7.5|3|5|S,P|5|5|L|5|0|1000|
figuier|Ficus carica|Figuier|Moraceae|S|F|E|P|6-8|2|7|S|6|6|M|3|0|700|
kaki|Diospyros kaki|Plaqueminier kaki|Ebenaceae|S|F|E|P|6-7.5|3|7|S|7|5|L|5|0|600|
plaqueminier-virginie|Diospyros virginiana|Plaqueminier de Virginie|Ebenaceae|S|F|E|P|5.5-7.5|3|5|S,P|10|6|L|6|1|800|
asiminier|Asimina triloba|Asiminier|Annonaceae|S|F|E|P|5.5-7|4|5|S,P|5|4|L|6|0|700|
amandier|Prunus dulcis|Amandier|Rosaceae|S|F|E,M|P|6.5-8|2|7|S|6|5|M|4|0|800|
olivier|Olea europaea|Olivier|Oleaceae|S|F|E|P|6.5-8.5|1|8|S|8|6|L|8|0|600|
murier-noir|Morus nigra|Mûrier noir|Moraceae|S|F|E|P|6-7.5|3|6|S|7|6|L|6|0|700|
sureau|Sambucus nigra|Sureau noir|Adoxaceae|S,B|F,P|E,Md,M,B,A|P|5.5-8|3|4|S,P,O|5|4|R|3|1|1500|
cornouiller-male|Cornus mas|Cornouiller mâle|Cornaceae|S,B|F|E,M|P|6-8|3|4|S,P|5|4|L|5|0|1300|
jujubier|Ziziphus jujuba|Jujubier|Rhamnaceae|S|F|E,M|P|6-8|2|6|S|6|4|L|4|0|700|
arbousier|Arbutus unedo|Arbousier|Ericaceae|S,B|F|E,M|P|4.5-7|2|7|S,P|5|4|L|5|0|600|
azerolier|Crataegus azarolus|Azerolier|Rosaceae|S|F|E,M|P|6-8|2|6|S|6|5|L|5|0|800|
aubepine|Crataegus monogyna|Aubépine|Rosaceae|S,B|S,P|M,Md,W,B|P|5.5-8|2|4|S,P|6|4|M|4|0|1500|
sorbier|Sorbus aucuparia|Sorbier des oiseleurs|Rosaceae|S|F,S|E,M,B|P|4.5-7|3|3|S,P|10|5|M|5|0|2000|
amelanchier|Amelanchier lamarckii|Amélanchier|Rosaceae|S,B|F|E,M|P|5-7.5|3|4|S,P|6|4|M|3|1|1500|
cedrele|Toona sinensis|Cédrèle de Chine|Meliaceae|S|L|E|P|5.5-7.5|3|6|S|10|5|R|3|0|800|I
albizia|Albizia julibrissin|Arbre à soie|Fabaceae|S|S,O|N,M|P|6-8|2|6|S|8|6|R|4|0|600|
erable-champetre|Acer campestre|Érable champêtre|Sapindaceae|S|S|W,M,Mu|P|6-8|2|5|S,P|10|7|M|6|0|1000|
saule-osier|Salix viminalis|Saule des vanniers|Salicaceae|S|S|W,Mu,M|P|5.5-8|5|4|S|6|4|R|2|2|1500|
laurier-sauce|Laurus nobilis|Laurier-sauce|Lauraceae|S,B|P|Ar,Md,E|P|6-8|2|8|S,P|6|4|L|5|0|500|
noisetier|Corylus avellana|Noisetier|Betulaceae|B,S|F|E,M,W|P|6-8|3|4|S,P,O|5|4|R|3|0|1600|
prunellier|Prunus spinosa|Prunellier|Rosaceae|B|F,P,S|E,Md,M,W|P|6-8|2|4|S,P|3|2.5|M|3|0|1500|I
poivrier-sichuan|Zanthoxylum simulans|Poivrier du Sichuan|Rutaceae|B|P|Ar,E|P|6-7.5|3|6|S,P|4|3|M|3|0|800|
eleagnus-umbellata|Elaeagnus umbellata|Chalef d’automne|Elaeagnaceae|B|F,S|N,E,M,W|P|5-8|2|3|S,P|4|4|R|3|0|1200|I
eleagnus-multiflora|Elaeagnus multiflora|Goumi du Japon|Elaeagnaceae|B|F,S|N,E,M|P|5-7.5|3|5|S,P|3|3|M|3|0|1000|
eleagnus-ebbingei|Elaeagnus x ebbingei|Chalef d’Ebbinge|Elaeagnaceae|B|F,S|N,E,W,M|P|5-8|2|7|S,P,O|3|3|R|3|0|800|
argousier|Hippophae rhamnoides|Argousier|Elaeagnaceae|B|F,P,S|N,E,Md,W|P|6-8.5|2|3|S|4|3|R|3|0|2000|I
caraganier|Caragana arborescens|Caraganier de Sibérie|Fabaceae|B|S|N,M,W,E|P|6-8.5|1|2|S|5|4|M|3|0|2000|
baguenaudier|Colutea arborescens|Baguenaudier|Fabaceae|B|S|N,M|P|6.5-8.5|1|5|S|3|3|R|2|0|1500|
genet|Cytisus scoparius|Genêt à balais|Fabaceae|B|S|N,M,Mu|P|4.5-6.5|2|5|S|2|2|R|2|0|1600|
ajonc|Ulex europaeus|Ajonc d’Europe|Fabaceae|B|S|N,M,W|P|4.5-6.5|2|7|S|2|2|R|2|0|1000|I
groseillier|Ribes rubrum|Groseillier rouge|Grossulariaceae|B|F|E,M|P|6-7.5|3|3|P,S,O|1.5|1.5|M|2|0|1800|
cassissier|Ribes nigrum|Cassissier|Grossulariaceae|B|F,P|E,Md,M|P|6-7.5|4|3|P,S|1.5|1.5|M|2|1|1800|
groseillier-maquereau|Ribes uva-crispa|Groseillier à maquereau|Grossulariaceae|B|F|E,M|P|6-7.5|3|3|P,S,O|1.2|1.2|M|2|0|1800|
casseillier|Ribes x nidigrolaria|Casseillier|Grossulariaceae|B|F|E,M|P|6-7.5|3|4|P,S|1.8|1.5|M|2|0|1500|
framboisier|Rubus idaeus|Framboisier|Rosaceae|B|F,P|E,M,Md|P|5.5-7|3|3|S,P|1.6|1|R|2|0|1800|I
ronce-sans-epines|Rubus fruticosus|Mûrier sans épines (ronce)|Rosaceae|B,L|F|E,M|P|5.5-7.5|3|5|S,P|2.5|3|R|2|0|1200|I
myrtillier-geant|Vaccinium corymbosum|Myrtillier arbustif|Ericaceae|B|F|E,M|P|4-5.5|4|4|S,P|1.8|1.5|L|3|1|1200|
camerisier|Lonicera caerulea|Camérisier (baie de mai)|Caprifoliaceae|B|F|E,M|P|5.5-7.5|3|2|S,P|1.5|1.5|M|2|0|2000|
aronia|Aronia melanocarpa|Aronia|Rosaceae|B|F,P|E,Md,M|P|5-7.5|3|3|S,P|2|2|M|3|1|1500|
goji|Lycium barbarum|Goji|Solanaceae|B|F,P|E,Md|P|6.5-8|2|5|S|2.5|2.5|R|2|0|1200|I
feijoa|Acca sellowiana|Feijoa|Myrtaceae|B|F|E,M|P|5.5-7|3|8|S,P|3|3|L|4|0|400|
grenadier|Punica granatum|Grenadier|Lythraceae|B|F|E|P|5.5-7.5|2|8|S|3|3|L|4|0|500|
rosier-rugueux|Rosa rugosa|Rosier rugueux|Rosaceae|B|F,P,O|E,Md,M,W|P|5-7.5|2|2|S,P|1.5|1.5|R|2|0|1500|I
eglantier|Rosa canina|Églantier|Rosaceae|B|P,S|E,Md,M,W|P|5.5-8|2|3|S,P|3|2.5|R|2|0|1600|
epine-vinette|Berberis vulgaris|Épine-vinette|Berberidaceae|B|F,P|E,Md,M,W|P|6-8|2|4|S,P|2.5|2|M|3|0|1800|
mahonia|Mahonia aquifolium|Mahonia|Berberidaceae|B|F,O|E,M|P|5-7.5|3|5|P,O|1.5|1.5|M|3|0|1200|
lavande|Lavandula angustifolia|Lavande vraie|Lamiaceae|B,H|P|Ar,Md,M,P,B|P|6.5-8.5|1|5|S|0.6|0.8|M|2|0|1500|
romarin|Salvia rosmarinus|Romarin|Lamiaceae|B|P|Ar,Md,M,P,E|P|6-8|1|7|S|1.2|1|M|2|0|800|
sauge|Salvia officinalis|Sauge officinale|Lamiaceae|B,H|P|Ar,Md,M,P,E|P|6-8|2|5|S|0.6|0.8|M|1|0|1500|
helichryse|Helichrysum italicum|Immortelle d’Italie|Asteraceae|B|P|Ar,Md|P|6.5-8|1|7|S|0.5|0.6|M|1|0|600|
verveine-citronnelle|Aloysia citrodora|Verveine citronnelle|Verbenaceae|B|P|Ar,Md|P|6-7.5|3|8|S|1.5|1.2|R|1|0|500|
vigne|Vitis vinifera|Vigne|Vitaceae|L|F|E,M|P|6-8|2|6|S|10|3|R|3|0|900|
kiwai|Actinidia arguta|Kiwaï|Actinidiaceae|L|F|E|P|5.5-7|3|4|S,P|8|4|R|4|0|1000|
kiwi|Actinidia deliciosa|Kiwi|Actinidiaceae|L|F|E|P|5.5-7|4|7|S,P|8|4|R|4|0|600|
houblon|Humulus lupulus|Houblon|Cannabaceae|L|P,L|Md,E,B|P|6-7.5|3|4|S,P|7|2|R|1|0|1400|
akebia|Akebia quinata|Akébia|Lardizabalaceae|L|F|E|P|5.5-7.5|3|5|S,P,O|8|3|R|3|0|900|
schisandra|Schisandra chinensis|Schisandra|Schisandraceae|L|P,F|Md,E|P|5.5-7|3|4|P,O|8|2|M|4|0|1200|
chevrefeuille|Lonicera periclymenum|Chèvrefeuille des bois|Caprifoliaceae|L|P,S,O|Md,M,B|P|5.5-7.5|3|4|P,O,S|6|2|R|2|0|1500|
passiflore|Passiflora incarnata|Passiflore officinale|Passifloraceae|L|P,F|Md,E,M|P|6-7.5|3|6|S|5|2|R|2|0|500|I
glycine-tubereuse|Apios americana|Glycine tubéreuse|Fabaceae|L,R|L|N,E|P|5.5-7|4|4|S,P|3|1|R|2|1|1000|
igname-chine|Dioscorea polystachya|Igname de Chine|Dioscoreaceae|L,R|L|E|P|5.5-7.5|3|5|S,P|3|1|R|2|0|800|
capucine-tubereuse|Tropaeolum tuberosum|Capucine tubéreuse (mashua)|Tropaeolaceae|L,R|L|E,P|P|5.5-7|3|8|S,P|2|1|R|1|0|1500|
haricot-rames|Phaseolus vulgaris var. vulgaris|Haricot à rames|Fabaceae|L|L|N,E|A|6-7.5|3|1|S|2.5|0.4|R|0|0||
pois|Pisum sativum|Pois|Fabaceae|L|L|N,E|A|6-7.5|3|1|S,P|1.5|0.3|R|0|0||
concombre|Cucumis sativus|Concombre|Cucurbitaceae|L,G|L|E|A|6-7|4|1|S|2|1|R|0|0||
capucine|Tropaeolum majus|Capucine|Tropaeolaceae|G,L|L,P,O|E,P,B,G|A|6-7.5|3|1|S,P|0.3|1.5|R|0|0||
consoude|Symphytum x uplandicum|Consoude de Russie (Bocking 14)|Boraginaceae|H|S,P|A,Mu,M,Md|P|6-8|3|4|S,P,O|1|0.9|R|1|1|1500|
rhubarbe|Rheum rhabarbarum|Rhubarbe|Polygonaceae|H|L|E,A|P|5.5-7|4|3|S,P|1|1.2|M|2|0|1800|
artichaut|Cynara cardunculus var. scolymus|Artichaut|Asteraceae|H|L|E,M|P|6.5-8|3|7|S|1.2|1.2|M|1|0|800|
asperge|Asparagus officinalis|Asperge|Asparagaceae|H|L|E|P|6.5-8|2|4|S|1.5|0.6|L|3|0|1200|
oseille|Rumex acetosa|Oseille|Polygonaceae|H|L,P|E,A|P|5.5-7|3|3|S,P|0.6|0.4|M|1|1|2000|
chou-daubenton|Brassica oleracea var. ramosa|Chou Daubenton|Brassicaceae|H|L|E,M|P|6.5-7.5|3|6|S,P|1|1.2|M|1|0|1200|
poireau-perpetuel|Allium ampeloprasum|Poireau perpétuel|Amaryllidaceae|H|L|E,P|P|6-8|3|5|S,P|0.8|0.3|M|1|0|1500|
ciboulette|Allium schoenoprasum|Ciboulette|Amaryllidaceae|H|L,P|E,P,M|P|6-7.5|3|3|S,P|0.3|0.3|M|1|0|2500|
ciboule|Allium fistulosum|Ciboule|Amaryllidaceae|H|L|E,P|P|6-7.5|3|5|S,P|0.5|0.3|M|1|0|1800|
oignon-rocambole|Allium x proliferum|Oignon rocambole|Amaryllidaceae|H|L|E,P|P|6-7.5|3|4|S|0.8|0.3|M|1|0|1500|
liveche|Levisticum officinale|Livèche|Apiaceae|H|L,P|Ar,Md,E,B|P|6-7.5|3|4|S,P|1.8|0.8|M|2|0|1800|
angelique|Angelica archangelica|Angélique officinale|Apiaceae|H|P|Md,Ar,E,B|Bi|6-7.5|4|4|P,S|2|1|R|2|1|2000|
fenouil|Foeniculum vulgare|Fenouil commun|Apiaceae|H|P,L|Ar,Md,E,B|P|6-8|2|5|S|1.8|0.6|R|1|0|1200|
bourrache|Borago officinalis|Bourrache|Boraginaceae|H|P,L|Md,E,M,A,B|A|6-7.5|3|1|S,P|0.6|0.4|R|0|0||
souci|Calendula officinalis|Souci officinal|Asteraceae|H|P,O|Md,E,B,P|A|6-7.5|3|1|S|0.5|0.4|R|0|0||
achillee|Achillea millefolium|Achillée millefeuille|Asteraceae|H,G|P,S|Md,A,B,M|P|6-8|2|3|S,P|0.6|0.5|R|1|0|2500|
tanaisie|Tanacetum vulgare|Tanaisie|Asteraceae|H|P,S|Md,P,B,A|P|6-8|2|4|S,P|1.2|0.6|R|1|0|1800|I
melisse|Melissa officinalis|Mélisse|Lamiaceae|H|P|Md,Ar,M,E|P|6-7.5|3|4|S,P|0.7|0.6|R|1|0|1600|
menthe-poivree|Mentha x piperita|Menthe poivrée|Lamiaceae|G,H|P|Md,Ar,P,M,E|P|6-7.5|4|4|S,P|0.6|0.8|R|1|1|1800|I
menthe-verte|Mentha spicata|Menthe verte|Lamiaceae|G,H|P,L|Ar,E,P,M|P|6-7.5|4|4|S,P|0.6|0.8|R|1|1|1800|I
origan|Origanum vulgare|Origan|Lamiaceae|G,H|P|Ar,Md,M,E|P|6-8|2|4|S|0.5|0.5|M|1|0|2000|
thym|Thymus vulgaris|Thym commun|Lamiaceae|G|P|Ar,Md,M,P,E|P|6.5-8.5|1|5|S|0.3|0.4|M|1|0|1500|
serpolet|Thymus serpyllum|Serpolet|Lamiaceae|G|P|Ar,Md,M,G|P|6-8|1|4|S|0.1|0.5|M|1|0|2500|
sarriette|Satureja montana|Sarriette des montagnes|Lamiaceae|H,G|P|Ar,Md,M,P,E|P|6.5-8.5|1|5|S|0.4|0.4|M|1|0|1500|
hysope|Hyssopus officinalis|Hysope|Lamiaceae|H|P|Ar,Md,M,B|P|6.5-8|1|4|S|0.5|0.5|M|1|0|1800|
camomille-romaine|Chamaemelum nobile|Camomille romaine|Asteraceae|G|P|Md,Ar,G|P|5.5-7.5|2|5|S|0.2|0.4|M|1|0|1000|
matricaire|Matricaria chamomilla|Camomille matricaire|Asteraceae|H|P|Md,Ar,B|A|5.5-7.5|2|1|S|0.4|0.3|R|0|0||
echinacee|Echinacea purpurea|Échinacée pourpre|Asteraceae|H|P,O|Md,M,B|P|6-7.5|2|4|S|1|0.5|M|2|0|1200|
valeriane|Valeriana officinalis|Valériane officinale|Caprifoliaceae|H|P|Md,M,A|P|6-7.5|4|4|S,P|1.5|0.6|M|2|1|2000|
millepertuis|Hypericum perforatum|Millepertuis|Hypericaceae|H|P|Md,M|P|6-8|2|4|S,P|0.7|0.4|M|1|0|2000|
guimauve|Althaea officinalis|Guimauve officinale|Malvaceae|H|P|Md,E,M|P|6-8|4|4|S|1.5|0.8|M|2|1|1000|
mauve|Malva sylvestris|Mauve sylvestre|Malvaceae|H|P,L|Md,E,M|P|6-8|2|4|S,P|1|0.6|R|1|0|1600|
reine-des-pres|Filipendula ulmaria|Reine-des-prés|Rosaceae|H|P|Md,M|P|6-8|5|3|S,P|1.2|0.6|M|1|2|1600|
sauge-sclaree|Salvia sclarea|Sauge sclarée|Lamiaceae|H|P|Ar,Md,M|Bi|6-8|2|5|S|1|0.5|R|1|0|1200|
ortie|Urtica dioica|Ortie dioïque|Urticaceae|H|P,L,S|Md,E,A,B,Mu|P|6-8|3|3|S,P,O|1.2|0.5|R|1|1|2400|I
plantain|Plantago major|Grand plantain|Plantaginaceae|G|P|Md,A,E|P|6-7.5|3|3|S,P|0.2|0.3|R|1|1|2500|
pissenlit|Taraxacum officinale|Pissenlit|Asteraceae|R,H|L,P,S|A,E,Md,M|P|6-7.5|3|3|S,P|0.3|0.3|R|1|0|3000|
chicoree-sauvage|Cichorium intybus|Chicorée sauvage|Asteraceae|R,H|L,P,S|A,E,Md,M|P|6-8|2|3|S|1.2|0.4|M|1|0|1800|
bardane|Arctium lappa|Bardane|Asteraceae|R|L,P|E,Md,A|Bi|6-7.5|3|3|S,P|1.5|1|R|1|0|1800|
raifort|Armoracia rusticana|Raifort|Brassicaceae|R|L,P|E,Md,A,P|P|6-7.5|3|4|S,P|0.8|0.6|R|1|1|1500|I
topinambour|Helianthus tuberosus|Topinambour|Asteraceae|H,R|L|E,W,M,Mu|P|5.5-7.5|3|3|S|2.5|0.6|R|1|0|1500|I
crosne|Stachys affinis|Crosne du Japon|Lamiaceae|R|L|E|P|6-7.5|4|5|S,P|0.4|0.4|R|1|0|1200|I
oca|Oxalis tuberosa|Oca du Pérou|Oxalidaceae|R|L|E|A|5.5-7|3|1|S,P|0.4|0.4|M|0|0||
yacon|Smallanthus sonchifolius|Yacon|Asteraceae|R,H|L|E|A|6-7.5|4|1|S|1.8|0.8|R|0|0||
bon-henri|Blitum bonus-henricus|Épinard bon-henri|Amaranthaceae|H|L|E,A|P|6-7.5|3|4|P,S|0.5|0.4|M|1|0|2500|
ail-des-ours|Allium ursinum|Ail des ours|Amaryllidaceae|G|L,P|E,Md|P|6-7.5|4|5|O,P|0.3|0.3|L|2|1|1800|
ail|Allium sativum|Ail|Amaryllidaceae|R|L,P|E,Md,P|A|6-7.5|2|1|S|0.5|0.15|M|0|0||
lupin|Lupinus polyphyllus|Lupin vivace|Fabaceae|H|S,O|N,M|P|5.5-7|3|4|S,P|1.2|0.6|R|1|0|1800|I
trefle-blanc|Trifolium repens|Trèfle blanc|Fabaceae|G|S|N,M,G|P|6-7.5|3|3|S,P|0.15|0.5|R|1|1|2500|
trefle-violet|Trifolium pratense|Trèfle violet|Fabaceae|H|S,P|N,M,Md|P|6-7.5|3|4|S,P|0.5|0.3|R|1|0|2200|
luzerne|Medicago sativa|Luzerne|Fabaceae|H|S|N,A,M|P|6.5-8|2|4|S|0.8|0.4|M|1|0|1600|
phacelie|Phacelia tanacetifolia|Phacélie|Boraginaceae|H|S|M,B,Mu|A|6-7.5|2|1|S|0.7|0.3|R|0|0||
sarrasin|Fagopyrum esculentum|Sarrasin|Polygonaceae|H|S,L|M,B,A,Mu|A|5-7|3|1|S|0.8|0.2|R|0|0||
tournesol|Helianthus annuus|Tournesol|Asteraceae|H|L,S|E,M,B|A|6-7.5|3|1|S|2|0.5|R|0|0||
tagete|Tagetes patula|Œillet d’Inde|Asteraceae|H|S,O|P,B|A|6-7.5|3|1|S|0.3|0.3|R|0|0||
aneth|Anethum graveolens|Aneth|Apiaceae|H|P,L|Ar,E,B|A|6-7.5|3|1|S|1|0.3|R|0|0||
coriandre|Coriandrum sativum|Coriandre|Apiaceae|H|P,L|Ar,E,B,Md|A|6-7.5|3|1|S,P|0.6|0.3|R|0|0||
persil|Petroselinum crispum|Persil|Apiaceae|H|P,L|Ar,E,B,A|Bi|6-7.5|3|5|S,P|0.4|0.3|M|0|0||
basilic|Ocimum basilicum|Basilic|Lamiaceae|H|P,L|Ar,E,P,Md|A|6-7.5|3|1|S|0.5|0.3|R|0|0||
cerfeuil|Anthriscus cerefolium|Cerfeuil|Apiaceae|H|P,L|Ar,E|A|6-7.5|3|1|P,O|0.5|0.3|R|0|0||
estragon|Artemisia dracunculus|Estragon|Asteraceae|H|P|Ar,E,Md|P|6-7.5|2|4|S|0.8|0.5|M|1|0|1200|
absinthe|Artemisia absinthium|Absinthe|Asteraceae|H|P|Md,P,Ar|P|6.5-8|1|4|S|1|0.8|M|1|0|2000|
cataire|Nepeta cataria|Herbe à chats|Lamiaceae|H|P|Md,M,P|P|6-7.5|2|3|S,P|0.9|0.6|R|1|0|1800|
monarde|Monarda didyma|Monarde (bergamote)|Lamiaceae|H|P,O|Md,Ar,M,B|P|6-7|3|4|S,P|1|0.6|M|1|0|1500|
agastache|Agastache foeniculum|Agastache anisée|Lamiaceae|H|P,O|Ar,Md,M,B,E|P|6-7.5|2|4|S|1|0.5|M|1|0|1500|
violette|Viola odorata|Violette odorante|Violaceae|G|P,O|Md,E,G|P|6-7.5|3|5|P,O|0.15|0.3|M|1|0|1500|
asperule|Galium odoratum|Aspérule odorante|Rubiaceae|G|P|Md,Ar,G|P|5.5-7.5|3|4|O,P|0.2|0.4|M|1|0|1600|
lierre-terrestre|Glechoma hederacea|Lierre terrestre|Lamiaceae|G|P|Md,E,G,M|P|6-7.5|3|3|P,O,S|0.15|0.5|R|1|1|2000|I
bugle|Ajuga reptans|Bugle rampante|Lamiaceae|G|P,S,O|G,M,Md|P|5.5-7.5|3|3|P,O|0.15|0.4|R|1|1|1800|
fraisier|Fragaria x ananassa|Fraisier|Rosaceae|G|F|E,G,M|P|5.5-6.8|3|4|S,P|0.25|0.4|R|1|0|1500|
fraisier-bois|Fragaria vesca|Fraisier des bois|Rosaceae|G|F,P|E,G,Md,M|P|5.5-7|3|4|P,S,O|0.2|0.3|R|1|0|2000|
myrtille|Vaccinium myrtillus|Myrtille sauvage|Ericaceae|G,B|F,P|E,Md,G|P|4-5.5|3|3|P,O|0.4|0.5|L|3|1|2500|
claytone|Claytonia perfoliata|Claytone de Cuba|Montiaceae|G|L|E,G|A|6-7.5|3|1|P,O|0.2|0.2|R|0|0||
mache|Valerianella locusta|Mâche|Caprifoliaceae|G|L|E,G|A|6-7.5|3|1|S,P|0.1|0.15|M|0|0||
pourpier|Portulaca oleracea|Pourpier|Portulacaceae|G|L|E,G|A|6-7.5|2|1|S|0.2|0.4|R|0|0||
tetragone|Tetragonia tetragonoides|Tétragone cornue|Aizoaceae|G|L|E,G|A|6-7.5|3|1|S|0.4|1|R|0|0||
arroche|Atriplex hortensis|Arroche|Amaranthaceae|H|L|E|A|6-8|3|1|S,P|1.5|0.4|R|0|0||
tomate|Solanum lycopersicum|Tomate|Solanaceae|H|L|E|A|6-7|3|1|S|1.8|0.6|R|0|0||
poivron|Capsicum annuum|Poivron / piment|Solanaceae|H|L|E|A|6-7|3|1|S|0.7|0.5|M|0|0||
aubergine|Solanum melongena|Aubergine|Solanaceae|H|L|E|A|6-7|3|1|S|0.8|0.6|M|0|0||
pomme-de-terre|Solanum tuberosum|Pomme de terre|Solanaceae|R|L|E|A|5-6.5|3|1|S|0.6|0.4|R|0|0||
courgette|Cucurbita pepo|Courgette|Cucurbitaceae|G|L|E,G,M|A|6-7.5|4|1|S|0.7|1.2|R|0|0||
courge|Cucurbita maxima|Courge / potimarron|Cucurbitaceae|G|L|E,G,M|A|6-7.5|3|1|S|0.5|2.5|R|0|0||
melon|Cucumis melo|Melon|Cucurbitaceae|G|L|E,M|A|6-7.5|3|1|S|0.3|1.2|R|0|0||
patate-douce|Ipomoea batatas|Patate douce|Convolvulaceae|G|L|E,G|A|5.5-6.5|3|1|S|0.4|1.2|R|0|0||
haricot-nain|Phaseolus vulgaris var. nanus|Haricot nain|Fabaceae|H|L|N,E|A|6-7.5|3|1|S|0.5|0.3|R|0|0||
feve|Vicia faba|Fève|Fabaceae|H|L|N,E,M|A|6-7.5|3|1|S|1|0.3|R|0|0||
laitue|Lactuca sativa|Laitue|Asteraceae|H|L|E|A|6-7.5|3|1|S,P|0.3|0.3|R|0|0||
epinard|Spinacia oleracea|Épinard|Amaranthaceae|H|L|E|A|6.5-7.5|3|1|S,P|0.3|0.25|R|0|0||
blette|Beta vulgaris subsp. cicla|Blette|Amaranthaceae|H|L|E|Bi|6-7.5|3|1|S,P|0.6|0.4|R|0|0||
betterave|Beta vulgaris subsp. vulgaris|Betterave|Amaranthaceae|R|L|E|Bi|6-7.5|3|1|S,P|0.4|0.2|R|0|0||
carotte|Daucus carota subsp. sativus|Carotte|Apiaceae|R|L|E|Bi|6-7|3|1|S|0.3|0.1|M|0|0||
panais|Pastinaca sativa|Panais|Apiaceae|R|L|E|Bi|6-7.5|3|1|S,P|0.5|0.2|M|0|0||
radis|Raphanus sativus|Radis|Brassicaceae|R|L|E|A|6-7.5|3|1|S,P|0.2|0.1|R|0|0||
navet|Brassica rapa subsp. rapa|Navet|Brassicaceae|R|L|E|A|6-7.5|3|1|S,P|0.3|0.2|R|0|0||
chou|Brassica oleracea var. capitata|Chou cabus|Brassicaceae|H|L|E|Bi|6.5-7.5|3|1|S|0.5|0.6|M|0|0||
brocoli|Brassica oleracea var. italica|Brocoli|Brassicaceae|H|L|E|A|6.5-7.5|3|1|S|0.7|0.6|M|0|0||
kale|Brassica oleracea var. sabellica|Chou kale|Brassicaceae|H|L|E|Bi|6.5-7.5|3|1|S,P|0.8|0.5|M|0|0||
roquette|Eruca vesicaria|Roquette|Brassicaceae|H|L|E|A|6-7.5|3|1|S,P|0.4|0.2|R|0|0||
poireau|Allium porrum|Poireau|Amaryllidaceae|H|L|E,P|Bi|6-7.5|3|1|S|0.6|0.2|M|0|0||
oignon|Allium cepa|Oignon|Amaryllidaceae|R|L|E,P|Bi|6-7.5|2|1|S|0.4|0.15|M|0|0||
echalote|Allium cepa var. aggregatum|Échalote|Amaryllidaceae|R|L|E,P|A|6-7.5|2|1|S|0.3|0.15|M|0|0||
celeri|Apium graveolens|Céleri|Apiaceae|H|L|E,Ar|Bi|6-7.5|4|1|S,P|0.6|0.4|M|0|1||
fenouil-bulbeux|Foeniculum vulgare var. azoricum|Fenouil bulbeux|Apiaceae|H|L|E,Ar|A|6-7.5|3|1|S|0.6|0.3|M|0|0||
mais|Zea mays|Maïs|Poaceae|H|L|E|A|6-7.5|3|1|S|2|0.4|R|0|0||
haricot-espagne|Phaseolus coccineus|Haricot d’Espagne (grain sec)|Fabaceae|L|L|N,E,M|A|6-7.5|3|1|S|3|0.4|R|0|0||
haricot-sec|Phaseolus vulgaris subsp. grain sec|Haricot sec (lingot, coco…)|Fabaceae|H|L|N,E|A|6-7.5|3|1|S|0.5|0.3|R|0|0||
pois-chiche|Cicer arietinum|Pois chiche|Fabaceae|H|L|N,E|A|6-8|2|1|S|0.5|0.3|R|0|0||
lentille|Lens culinaris|Lentille|Fabaceae|H|L|N,E|A|6-8|2|1|S|0.4|0.2|R|0|0||
lupin-blanc|Lupinus albus|Lupin blanc doux|Fabaceae|H|L,S|N,E,M|A|5-7|2|1|S|0.8|0.3|R|0|0||
soja|Glycine max|Soja|Fabaceae|H|L|N,E|A|6-7.5|3|1|S|0.8|0.4|M|0|0||
quinoa|Chenopodium quinoa|Quinoa|Amaranthaceae|H|L|E|A|6-8.5|2|1|S|1.5|0.4|R|0|0||
amarante|Amaranthus cruentus|Amarante à grains|Amaranthaceae|H|L|E,M|A|6-7.5|2|1|S|1.5|0.5|R|0|0||
lin|Linum usitatissimum|Lin oléagineux|Linaceae|H|L,P|E,Md,M|A|6-7|3|1|S|0.8|0.2|R|0|0||
cameline|Camelina sativa|Cameline|Brassicaceae|H|L|E,M|A|6-8|2|1|S|0.8|0.2|R|0|0||
courge-graines|Cucurbita pepo var. styriaca|Courge à graines nues|Cucurbitaceae|G|L|E,G,M|A|6-7.5|3|1|S|0.5|2|R|0|0||
`;

const STRATUM: Record<string, Stratum> = {
  C: 'CANOPY',
  S: 'SUBCANOPY',
  B: 'SHRUB',
  H: 'HERBACEOUS',
  G: 'GROUNDCOVER',
  R: 'RHIZOSPHERE',
  L: 'CLIMBER',
};
const CAT: Record<string, Category> = { L: 'LEGUME', F: 'FRUITIER', P: 'PPAM', S: 'SERVICE', O: 'ORNEMENT' };
const FN: Record<string, PlantFunction> = {
  N: 'NITROGEN_FIXER',
  A: 'DYNAMIC_ACCUMULATOR',
  M: 'MELLIFEROUS',
  E: 'EDIBLE',
  Md: 'MEDICINAL',
  Ar: 'AROMATIC',
  W: 'WINDBREAK',
  Mu: 'MULCH',
  P: 'PEST_REPELLENT',
  B: 'BENEFICIAL_ATTRACTOR',
  G: 'GROUNDCOVER',
};
const LIFE: Record<string, Lifecycle> = { A: 'ANNUAL', Bi: 'BIENNIAL', P: 'PERENNIAL' };
const LIGHT: Record<string, Light> = { S: 'SUN', P: 'PART', O: 'SHADE' };
const GROWTH: Record<string, Growth> = { L: 'SLOW', M: 'MEDIUM', R: 'FAST' };

function codes<T>(raw: string, map: Record<string, T>, line: string): T[] {
  return raw.split(',').map((c) => {
    const v = map[c.trim()];
    if (v === undefined) throw new Error(`Code inconnu « ${c} » : ${line}`);
    return v;
  });
}

export function parsePlantRow(line: string): Plant {
  const f = line.split('|');
  if (f.length !== 19) throw new Error(`19 colonnes attendues (${f.length}) : ${line}`);
  const [id, latin, common, family, strata, cats, fns, life, ph, water, usda, light, h, w, growth, years, hydro, alt, flags] = f;
  const [phMin, phMax] = ph.split('-').map(Number);
  const lifecycle = LIFE[life];
  if (!lifecycle) throw new Error(`Cycle inconnu : ${line}`);
  return {
    id,
    latin,
    common,
    family,
    strata: codes(strata, STRATUM, line),
    categories: codes(cats, CAT, line),
    functions: codes(fns, FN, line),
    lifecycle,
    phMin,
    phMax,
    water: Number(water) as Plant['water'],
    usdaMin: Number(usda),
    altMax: alt ? Number(alt) : undefined,
    light: codes(light, LIGHT, line),
    height: Number(h),
    width: Number(w),
    growth: GROWTH[growth],
    yearsToMaturity: Number(years),
    hydromorphyTolerance: Number(hydro) as Plant['hydromorphyTolerance'],
    invasive: flags.includes('I') || undefined,
    source: 'curation-v0.1',
  };
}

export const BASE_PLANTS: Plant[] = ROWS.trim()
  .split('\n')
  .map((l) => l.trim())
  .filter(Boolean)
  .map(parsePlantRow);
