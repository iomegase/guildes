import type { BioStatus, Specialty, Supplier, SupplierAccess, SupplierKind, SupplierSection } from '@guildes/engine';

/**
 * Annuaire v0.2 — 6 déc. 2026.
 * Sources : annuaire « Sylva — semenciers et pépinières pour jardins-forêts » (88 références, liens et statuts
 * repris tels quels) + vérifications Claude (presse, annuaires bio, sites officiels).
 *
 * Statut bio — on ne déduit JAMAIS le bio du discours écologique d'un vendeur :
 *   CERTIFIE  : certificat vérifié (annuaire Agence Bio) — aucun pour l'instant
 *   ANNONCE   : bio annoncé par le fournisseur (B) — vérifier le certificat
 *   PARTIEL   : gamme mixte (M)
 *   CONVERSION: en conversion (C) — pas du bio certifié
 *   PRATIQUES : démarche écologique sans preuve de certification (E)
 *   A_VERIFIER: non établi (U) — ne signifie pas « non bio »
 * Accès depuis la France : FC livraison FR confirmée · FS boutique FR · RV revendeur FR · EU livraison UE confirmée ·
 *   CT contact / retrait / devis · AV à vérifier · NO à ne pas proposer (UE exclue / phytosanitaire)
 *
 * Format : id | nom | pays | type (S semences, N pépinière, B les deux, M place de marché) | section |
 *          spécialités (L légumes, F fruitiers, P PPAM, Fl fleurs, E engrais verts, V vivaces, H haies) |
 *          bio (B M C E U) | accès | url | lieu | note
 */
const ROWS = `
germinance|Germinance|FR|S|FR_SEED|L,P,Fl,E|B|FS|https://www.germinance.com/|Anjou|Semences bio et biodynamiques, toutes reproductibles, françaises à 99 %.
biau-germe|Le Biau Germe|FR|S|FR_SEED|L,P,Fl,E|B|FS|https://www.biaugerme.com/|Montpezat (Lot-et-Garonne)|Groupement de fermes semencières bio depuis 1981.
graines-del-pais|Graines del Païs|FR|S|FR_SEED|L,Fl|B|NO|https://www.grainesdelpais.com/|Aude|INACTIF : activité cessée en juin 2025 (bulletin GRAB, sept.-oct. 2025). Conservé pour mémoire.
sainte-marthe|Ferme de Sainte Marthe|FR|S|FR_SEED|L,P,Fl|B|FS|https://www.fermedesaintemarthe.com/|Loire-Authion (Anjou)|Semences bio et reproductibles depuis 1974 ; bulbes, tubercules, plants.
kokopelli|Kokopelli|FR|S|FR_SEED|L,P,Fl|B|FS|https://kokopelli-semences.fr/|Ariège|Semences bio, libres de droits et reproductibles ; variétés anciennes.
agrosemens|Agrosemens / La Semence Bio|FR|S|FR_SEED|L,P,Fl|B|FS|https://www.agrosemens.com/|Rousset (Bouches-du-Rhône)|Semences 100 % bio, gammes pro et jardin.
essembio|Essem’Bio|FR|S|FR_SEED|L|B|FS|https://essembio.com/||Semences potagères bio, maraîchage professionnel.
jardins-coudre|Les Jardins du Coudré|FR|S|FR_SEED|L|U|FS|https://lesjardinsducoudre.fr/||Graines paysannes artisanales.
potager-sante|Le Potager de Santé|FR|S|FR_SEED|L|B|FS|https://www.lepotagerdesante.com/||Tomates et légumes sélectionnés en conditions sèches.
lou-vayu|Lou Vayu|FR|S|FR_SEED|L|B|AV|https://louvayu.fr/||Semences potagères, diversité cultivée.
magellan-bio|Magellan Bio|FR|S|FR_SEED|L,P,V|M|FS|https://www.magellan-bio.fr/||Graines, plants, bulbes et matériel.
comptoir-graines|Comptoir des Graines|FR|S|FR_SEED|L,P,F|M|FS|https://www.comptoir-des-graines.fr/||Graines rares, arbustes, aromatiques.
jardins-semences|Les Jardins des Semences|FR|S|FR_SEED|L,P|E|FS|https://www.lesjardinsdessemences.fr/boutique/||Légumes, aromatiques, plantes compagnes.
graines-et-bio|Graines et Bio|FR|S|FR_SEED|L|M|FS|https://graines-et-bio.fr/||Semences et produits de jardin.
atmosvert|Atmosvert|FR|N|FR_SPECIALIST|F,V,P,H|M|FC|https://www.atmosvert.fr/||Toutes strates : fruitiers, mellifères, plantes compagnes.
forets-a-croquer|Des Forêts à Croquer|FR|N|FR_SPECIALIST|V,F|B|FS|https://desforetsacroquer.fr/||Vivaces comestibles, petits fruits, arbres rustiques.
pepiniere-jardin-foret|Pépinière Jardin Forêt|FR|N|FR_SPECIALIST|F,V|B|FC|https://pepinierejardinforet.fr/||Fruitiers, noix, agrumes rustiques, compagnes.
alveoles|Les Alvéoles|FR|N|FR_SPECIALIST|H,V|E|CT|https://www.root.alveoles.fr/pepiniere||Haies nourricières, vivaces, fixatrices d’azote.
pepiniere-du-fruitier|La Pépinière du Fruitier|FR|N|FR_SPECIALIST|F|B|FS|https://lapepinieredufruitier.fr/||Fruitiers biologiques pour jardins-forêts.
asimine-cie|Asimine & Cie|FR|N|FR_SPECIALIST|F|E|FS|https://asimine-compagnie.com/||Asiminiers, fruitiers, agrumes rustiques.
foret-comestible|Pépinière La Forêt Comestible|FR|N|FR_SPECIALIST|F,V|E|AV|https://www.pepinierelaforetcomestible.com/||Plantes de permaculture et de jardin-forêt.
ribanjou|Ribanjou|FR|N|FR_SPECIALIST|F|B|FS|https://www.ribanjou.com/||Petits fruits : kiwaï, aronia, cassis, mûres.
pepiniere-bosc|Pépinière du Bosc|FR|N|FR_SPECIALIST|F|U|FC|https://pepinieredubosc.fr/||Fruitiers rares : kaki, asimine, noix, agrumes.
au-coin-du-fruit|Au Coin du Fruit|FR|N|FR_SPECIALIST|F|B|FS|https://aucoindufruit.fr/||Fruitiers anciens et rares, greffés.
pepinette|La Pépinette|FR|N|FR_SPECIALIST|F|B|FC|https://lapepinette.fr/catalogue/|La Chapelle-sur-Erdre (Loire-Atlantique)|Pépinière paysanne bio : fruitiers greffés, petits fruits.
nature-verger|Nature et Verger|FR|N|FR_SPECIALIST|F|M|CT|https://www.natureetverger.fr/catalogue-p221248.html||Fruitiers, châtaigniers, noyers.
lucanes|Pépinière des Lucanes|FR|N|FR_SPECIALIST|V,F|B|CT|https://pepinieredeslucanes.fr/||Comestibles, vivaces et petits fruits rustiques.
celestine|Les Jardins de Célestine|FR|N|FR_SPECIALIST|P,V|B|FC|https://www.lesjardinsdecelestine.fr/produits-disponibles-a-la-pepiniere||Aromatiques, vivaces et autres plants.
valpomia|Valpomia|FR|N|FR_REGIONAL|F|U|AV|https://www.valpomia.fr/|Cantal|Fruitiers de moyenne montagne.
rayon-vert|Le Rayon Vert|FR|N|FR_REGIONAL|V,F|E|AV|https://www.rayonvert.net/|Nord Cantal|Vivaces rustiques et fruitiers.
lachaze|Pépinières Lachaze|FR|N|FR_REGIONAL|H|U|CT|https://pepiniere-lachaze.fr/|Cantal|Ligneux, plants champêtres. Végétal local.
sylve-fruit|Sylve et Fruit|FR|N|FR_REGIONAL|F|E|CT|https://www.sylvefruit.fr/|Isère|Fruitiers adaptés à la montagne.
racines-fruits|Des Racines et des Fruits|FR|N|FR_REGIONAL|F|B|CT|https://www.racinesetfruits.fr/|Isère|Fruitiers en racines nues et petits fruits.
bel-arbre|Jardin du Bel Arbre|FR|N|FR_REGIONAL|F|U|CT|https://jardin-du-bel-arbre.fr/|Haute-Loire|Variétés fruitières auvergnates.
songe|Pépinière d’un Songe|FR|N|FR_REGIONAL|V,F,H|B|CT|https://pepiniere-songe.fr/|Rhône|Vivaces, arbres, arbustes.
aromantique|Arom’antique|FR|N|FR_REGIONAL|P,L|B|FS|https://www.plantearomatique.com/|Drôme|Aromatiques, légumes anciens.
lecuyer|Pépinières Lecuyer|FR|N|FR_REGIONAL|H,F|M|CT|https://www.pepiniereslecuyer.fr/nos-vegetaux||Jeunes plants, baies, haies, plantes utiles.
wadel-wininger|Wadel-Wininger|FR|N|FR_REGIONAL|H|U|CT|https://www.pepinieres-wadel-wininger.fr/catalogue||Haies, forestiers, mellifères. Végétal local.
naudet|Pépinières Naudet|FR|N|FR_REGIONAL|H,F|U|CT|https://www.pepinieres-naudet.com/||Plants forestiers et agroforesterie ; une gamme de fruitiers bio annoncée. Végétal local.
bauchery|Bauchery|FR|N|FR_REGIONAL|H|U|CT|https://www.bauchery.fr/||Plants forestiers, haies et jeunes plants.
pepiflo|Pépiflo|FR|N|FR_REGIONAL|F|B|CT|https://www.pepiflo.com/|Finistère|Fruitiers diversifiés en racines nues ; retrait confirmé.
arbre-aux-fruits|De l’Arbre aux Fruits (Watson)|FR|N|FR_REGIONAL|F|B|CT|https://www.larbreauxfruits.fr/|Aude|Fruitiers anciens rustiques.
promesse-fleurs|Promesse de Fleurs|FR|N|FR_GENERAL|V,F,L|M|FS|https://www.promessedefleurs.com/||Vivaces, fruitiers, grimpantes, bulbes, potager.
huchet|Pépinières Huchet|FR|N|FR_GENERAL|V,F|U|FS|https://www.pepinieres-huchet.com/||Vivaces, graminées, bulbes, fruitiers.
pepinieres-francais|Pépinières Français|FR|N|FR_GENERAL|H,V,F|U|FC|https://www.pepinieres-francais.fr/||Haies, vivaces, arbres et fruitiers.
ma-pepiniere|Ma Pépinière|FR|M|FR_GENERAL|V,F,H|U|FC|https://ma-pepiniere.fr/fr/livraison-et-expedition||Place de marché de pépiniéristes.
pepiniere-des-fruitiers|Pépinière des Fruitiers|FR|N|FR_GENERAL|F|U|FC|https://www.pepinieredesfruitiers.com/||Arbres fruitiers et variétés de verger.
terra-fruit|Terra Fruit Trees|FR|N|FR_GENERAL|F|U|EU|https://terrafruittrees.eu/||Fruitiers anciens, vergers patrimoniaux.
petits-fruits|Économe à Légumes (plants petits fruits)|FR|N|FR_GENERAL|F|U|FC|https://plantspetitsfruits.com/||Petits fruits, lots professionnels.
rayon-de-serre|Rayon de Serre|FR|N|FR_GENERAL|F|U|FS|https://www.rayon-de-serre.com/||Fruitiers tropicaux et espèces rares (complément, hors climat tempéré).
pepiniere-aquatique|La Pépinière aquatique|FR|N|FR_GENERAL|V|E|AV|https://lapepiniereaquatique.com/||Plantes aquatiques, vivaces, zones humides.
cazeneuve|Olivier Cazeneuve|FR|N|FR_GENERAL|V,P|E|AV|https://www.plantesvivaces.fr/||Vivaces rustiques, graminées, aromatiques.
racines-du-vent|Les Racines du Vent|FR|N|FR_GENERAL|V,F|B|AV|https://www.les-racines-du-vent.fr/||Vivaces, arbustes et rosiers.
ermite|Les Jardins de l’Ermite|FR|N|FR_GENERAL|V,F|U|FS|https://lesjardinsdelermite.fr/||Plants issus d’un projet nourricier.
semailles|Semailles|BE|S|EU_SEED|L,P,Fl|B|RV|https://www.semaille.com/fr/|Faulx-les-Tombes (Namur)|Artisan-semencier bio, plus de 650 variétés anciennes ; revendeurs en France.
cycle-en-terre|Cycle en Terre|BE|S|EU_SEED|L,P,Fl|C|AV|https://www.cycle-en-terre.be/|Havelange (Namur)|Coopérative : semences locales, bio ou en conversion, reproductibles ; aussi plants.
de-bolster|De Bolster|NL|S|EU_SEED|L,Fl,E|B|FC|https://www.bolster.eu/||Semences bio et biodynamiques, pro et jardin.
reinsaat|ReinSaat|AT|S|EU_SEED|L,Fl|B|FC|https://www.reinsaat.at/shop/FR/||Potagères et fleurs, biodynamie (ferme Demeter).
bingenheimer|Bingenheimer Saatgut|DE|S|EU_SEED|L,P,Fl,E|B|RV|https://www.bingenheimersaatgut.de/|Echzell (Hesse)|Semences 100 % bio et non hybrides.
magic-garden|Magic Garden Seeds|DE|S|EU_SEED|P,Fl,L|M|FS|https://www.magicgardenseeds.fr/||Graines rares, médicinales, sauvages.
jelitto|Jelitto|DE|S|EU_SEED|V,Fl|U|AV|https://www.jelitto.com/||Semences de vivaces, graminées et couvre-sols.
sativa|Sativa Rheinau|CH|S|EU_SEED|L,P,Fl|B|FC|https://www.sativa.bio/fr/|Rheinau (Zurich)|Semences bio sans OGM depuis 1998 ; représentant en France.
zollinger|Zollinger Bio|CH|S|EU_SEED|L,Fl,P|B|AV|https://www.zollinger.bio/||Légumes, fleurs, aromatiques.
refardes|Les Refardes|ES|S|EU_SEED|L|B|AV|https://lesrefardes.coop/||Variétés traditionnelles ibériques.
sementes-vivas|Sementes Vivas|PT|S|EU_SEED|L,Fl|B|AV|https://sementesvivas.bio/en||Semences bio et reproductibles.
benjis|Benjis Seeds|PT|S|EU_SEED|L|U|FC|https://www.benjisseeds.pt/||Graines potagères et variétés rares.
botanis|Botanis|IT|S|EU_SEED|V,Fl|U|EU|https://botanis.it/||Graines de plantes rares.
seedaholic|Seedaholic|IE|S|EU_SEED|Fl,P,L|U|FC|https://www.seedaholic.com/||Semences de fleurs, herbes, légumes.
dreschflegel|Dreschflegel|DE|S|EU_SEED|L,P,Fl|B|AV|https://dreschflegel-saatgut.de/||Réseau de 18 fermes : semences bio reproductibles pour l’autonomie.
arcoiris|Arcoiris|IT|S|EU_SEED|L,P|U|AV|||Semencier partenaire du réseau ReinSaat / Sativa ; statut à confirmer.
jardins-du-monde|Jardins du Monde|BE|N|EU_NURSERY|F,H|U|FC|https://www.jardins-du-monde.be/fr/||Arbres, arbustes et plants botaniques rares.
ecomestibles|Ecomestibles|BE|N|EU_NURSERY|V,F|E|AV|https://www.ecomestibles.be/||Plantes indigènes et jardin nourricier.
pepi-pepi|Pepi Pepi|BE|N|EU_NURSERY|F,V|E|AV|https://pepipepi.be/||Fruitiers, lianes, vivaces, petits fruits.
ecosem|Ecosem|BE|S|EU_NURSERY|Fl,V|U|AV|https://www.ecosem.be/||Prairies fleuries, plantes indigènes.
ecoflora|Ecoflora|BE|B|EU_NURSERY|V,E,Fl|M|AV|https://www.ecoflora.be/|Halle|Plantes indigènes, engrais verts et graines.
saint-michel|Les Jardins Saint Michel|BE|N|EU_NURSERY|F,H|U|AV|https://www.lesjardinssaintmichel.be/||Fruitiers anciens, arbres indigènes.
gailleroux|Le Potager du Gailleroux|BE|B|EU_NURSERY|V,P|E|AV|https://www.lepotagerdugailleroux.com/||Plantes comestibles, médicinales, graines.
planthaies|Plant’Haies|BE|N|EU_NURSERY|H|U|AV|https://www.pepiniere-planthaies.com/||Arbres et arbustes pour haies.
apiflora|Apiflora|BE|N|EU_NURSERY|V|U|AV|https://www.apiflora.net/||Vivaces indigènes.
haie-cologique|Haie-cologique|BE|N|EU_NURSERY|H|U|AV|https://www.haiecologique.be/|Havelange (Namur)|Arbres et arbustes indigènes pour haies.
arborealis|Arborealis|NL|N|EU_NURSERY|F,V|E|AV|https://www.arborealis.nl/||Plantes de forêt nourricière et vivaces.
graeb|Graeb|DE|N|EU_NURSERY|F|U|FC|https://www.graeb.com/en/tree-nursery/||Fruitiers, variétés et porte-greffes.
lubera|Lubera|CH|N|EU_NURSERY|F,V|U|AV|https://www.lubera.com/||Petits fruits, fruitiers rares, légumes vivaces.
jardin-foret-ch|Jardin-Forêt Suisse|CH|N|EU_NURSERY|F,V|U|CT|https://www.jardin-foret.ch/||Réseau et offre de plants agroforestiers.
among-seeds|Among Seeds|ES|B|EU_NURSERY|V,F|U|FC|https://amongseeds.com/||Graines et plants botaniques.
deaflora|Deaflora|DE|B|EU_NURSERY|V,P|U|EU|https://www.deaflora.de/||Plantes et graines comestibles peu communes.
glauser|Glauser’s Bio-Baumschule|CH|N|EU_NURSERY|F|B|CT||Noflen (Berne)|Pépinière bio d’arbres fruitiers hautes tiges.
richters|Richters Herbs|CA|S|INTL|P|M|NO|https://www.richters.com/||Graines sur vérification ; pas de plants hors Amérique du Nord.
johnnys|Johnny’s Selected Seeds|US|S|INTL|L|M|NO|https://www.johnnyseeds.com/||Export sur devis ; livraison France non validée.
seedscart|SeedsCart|IN|S|INTL|L,P|U|NO|https://www.seedscart.in/||Export sous conditions phytosanitaires.
plant-world|Plant World Seeds|GB|S|INTL|Fl,V|U|AV|https://www.plant-world-seeds.com/||Graines rares et botaniques ; import à vérifier.
art|Agroforestry Research Trust (Martin Crawford)|GB|B|INTL|F,V,P|E|NO|https://www.agroforestry.co.uk/|Dartington (Devon)|Référence du jardin-forêt ; pas de plants vers l’UE, noix à semer non livrées dans l’UE.
baker-creek|Baker Creek Heirloom Seeds|US|S|INTL|L,Fl,P|U|NO|https://www.rareseeds.com/||UE exclue : ne pas proposer en France.
desmartis|Pépinières Desmartis|FR|N|FR_GENERAL|F|M|FS||Bergerac (Dordogne)|Fruitiers dont une gamme annoncée AB.
arbre-perche|L’Arbre Perché|FR|N|FR_REGIONAL|F|E|CT||Saint-Pierre-de-Genebroz (Savoie)|Fruitiers anciens rustiques ; non labellisée bio malgré ses pratiques.
ecotiere|Pépinière de l’Écotière|FR|N|FR_REGIONAL|F,P,H,L|U|CT||Cheffes (Maine-et-Loire)|Fruitiers anciens, petits fruits, médicinales, haies de semences locales.
pepiniere-comestibles|La Pépini’Ere des Comestibles|FR|N|FR_SPECIALIST|V,F|E|AV|https://pepiniere-des-comestibles.odoo.com/||Légumes vivaces et fruitiers rares, zéro pesticide chimique.
zfarm|ZFarm|FR|N|FR_REGIONAL|H|M|CT||Grand Est|Plants champêtres sans pesticides, une partie certifiée AB.
`;


/**
 * Adresses vérifiées le 6 déc. 2026 (site officiel du fournisseur : pied de page, contact ou mentions légales ;
 * à défaut fiche Ecocert, annuaire public ou bulletin GRAB). Coordonnées = centre de la commune (± 2 km).
 * id → [code postal, commune, lat, lon, source]
 */
const ADDRESS: Record<string, [string, string, number, number, string]> = {
  // France — semenciers
  germinance: ['49150', 'Baugé-en-Anjou', 47.54, -0.1, 'fiche fournisseurs Ecophytopic 2026'],
  'biau-germe': ['47360', 'Montpezat', 44.35, 0.52, 'site'],
  'sainte-marthe': ['49800', 'Loire-Authion', 47.45, -0.42, 'site'],
  kokopelli: ['09290', 'Le Mas-d’Azil', 43.08, 1.36, 'mentions vendeur'],
  agrosemens: ['13790', 'Rousset', 43.48, 5.62, 'mentions légales'],
  essembio: ['32700', 'Lectoure', 43.93, 0.62, 'site'],
  'jardins-coudre': ['79120', 'Rom', 46.3, 0.12, 'site'],
  'potager-sante': ['34700', 'Olmet-et-Villecun', 43.73, 3.29, 'site'],
  'lou-vayu': ['84270', 'Vedène', 43.98, 4.9, 'mentions légales'],
  'magellan-bio': ['59830', 'Cysoing', 50.57, 3.22, 'site'],
  'jardins-semences': ['83670', 'Barjols', 43.56, 6.01, 'site'],
  // France — pépinières
  atmosvert: ['23270', 'Saint-Dizier-les-Domaines', 46.31, 2.03, 'site'],
  'forets-a-croquer': ['09300', 'Lesparrou', 42.93, 1.89, 'liste exposants Foire aux plantes'],
  'pepiniere-jardin-foret': ['11220', 'Labastide-en-Val', 43.07, 2.46, 'site'],
  'pepiniere-du-fruitier': ['59530', 'Le Quesnoy', 50.25, 3.64, 'site'],
  'asimine-cie': ['24610', 'Saint-Méard-de-Gurçon', 44.91, 0.19, 'site'],
  'foret-comestible': ['71120', 'Charolles', 46.43, 4.28, 'site (secteur de Charolles)'],
  ribanjou: ['49125', 'Briollay', 47.56, -0.5, 'fiche Ecocert'],
  'pepiniere-bosc': ['34700', 'Le Bosc', 43.7, 3.38, 'OT Lodévois et Larzac'],
  'au-coin-du-fruit': ['09500', 'Rieucros', 43.09, 1.77, 'site'],
  pepinette: ['44240', 'La Chapelle-sur-Erdre', 47.3, -1.55, 'site'],
  'nature-verger': ['09400', 'Saurat', 42.87, 1.53, 'site'],
  lucanes: ['35520', 'Melesse', 48.22, -1.7, 'site'],
  valpomia: ['15170', 'Chalinargues', 45.15, 2.98, 'site'],
  'rayon-vert': ['15380', 'Moussages', 45.24, 2.49, 'site'],
  'racines-fruits': ['38340', 'Voreppe', 45.28, 5.64, 'Isère Tourisme'],
  aromantique: ['26750', 'Parnans', 45.1, 5.15, 'site'],
  'wadel-wininger': ['68580', 'Ueberstrass', 47.52, 7.2, 'site'],
  naudet: ['21290', 'Leuglay', 47.78, 4.79, 'liste pépinières forestières'],
  bauchery: ['41220', 'Crouy-sur-Cosson', 47.65, 1.62, 'site'],
  pepiflo: ['29670', 'Taulé', 48.6, -3.9, 'site'],
  'arbre-aux-fruits': ['11140', 'Rodome', 42.79, 2.05, 'site'],
  'promesse-fleurs': ['59840', 'Prémesques', 50.66, 2.95, 'site'],
  huchet: ['35370', 'Gennes-sur-Seiche', 47.99, -1.13, 'site'],
  'pepinieres-francais': ['89000', 'Perrigny', 47.82, 3.55, 'site'],
  'pepiniere-des-fruitiers': ['26800', 'Montoison', 44.8, 4.94, 'site'],
  'petits-fruits': ['39140', 'Bletterans', 46.75, 5.45, 'site'],
  'pepiniere-aquatique': ['89710', 'Volgré', 47.93, 3.36, 'site'],
  cazeneuve: ['42520', 'Saint-Appolinard', 45.35, 4.65, 'site'],
  'racines-du-vent': ['71460', 'Cormatin', 46.54, 4.68, 'site'],
  ermite: ['12620', 'Castelnau-Pégayrols', 44.13, 2.94, 'site'],
  desmartis: ['24100', 'Bergerac', 44.85, 0.48, 'annuaire'],
  'arbre-perche': ['73360', 'Saint-Pierre-de-Genebroz', 45.45, 5.75, 'catalogue'],
  ecotiere: ['49125', 'Cheffes', 47.63, -0.5, 'Anjou Tourisme'],
  // Europe
  semailles: ['5340', 'Faulx-les-Tombes', 50.43, 5.0, 'site'],
  'cycle-en-terre': ['5370', 'Havelange', 50.38, 5.24, 'site'],
  'haie-cologique': ['5370', 'Havelange', 50.38, 5.24, 'annuaire'],
  'de-bolster': ['8161 PL', 'Epe', 52.35, 5.98, 'site'],
  reinsaat: ['3572', 'St. Leonhard am Hornerwald', 48.6, 15.55, 'site'],
  bingenheimer: ['61209', 'Echzell', 50.39, 8.88, 'site'],
  sativa: ['8462', 'Rheinau', 47.64, 8.6, 'site'],
  refardes: ['08278', 'Mura', 41.69, 1.97, 'site'],
  'sementes-vivas': ['6060-270', 'Ladoeiro (Idanha-a-Nova)', 39.83, -7.26, 'site'],
  ecoflora: ['1500', 'Halle', 50.73, 4.24, 'annuaire'],
  'saint-michel': ['1315', 'Glimes', 50.68, 4.83, 'annuaire écoconso'],
  gailleroux: ['1370', 'Jodoigne', 50.72, 4.87, 'site (commune seule)'],
  planthaies: ['6850', 'Paliseul', 49.9, 5.13, 'annuaire écoconso'],
  arborealis: ['8384 DD', 'Wilhelminaoord', 52.86, 6.3, 'site'],
  graeb: ['56220', 'Kettig', 50.4, 7.46, 'site'],
  glauser: ['3116', 'Noflen', 46.8, 7.55, 'liste ProSpecieRara'],
};

/** Localisation sans code postal connu (région seulement). */
const REGION_ONLY: Record<string, [string, number, number]> = {
  'terra-fruit': ['Agenais (Lot-et-Garonne)', 44.2, 0.62],
  lecuyer: ['Pays de Caux (Seine-Maritime)', 49.65, 0.75],
  'sylve-fruit': ['Trièves (Isère)', 44.85, 5.65],
  songe: ['Monts du Lyonnais', 45.65, 4.45],
  'rayon-de-serre': ['Val de Loire', 47.4, 0.7],
  ecomestibles: ['Aywaille (Liège)', 50.47, 5.68],
};

/** Coordonnées approximatives (commune ou chef-lieu) pour le tri par distance. */
const COORDS: Record<string, [number, number]> = {
  Ariège: [43.07, 1.4],
  Anjou: [47.47, -0.55],
  'Montpezat (Lot-et-Garonne)': [44.35, 0.52],
  'Loire-Authion (Anjou)': [47.45, -0.42],
  'Rousset (Bouches-du-Rhône)': [43.48, 5.62],
  Aude: [43.21, 2.35],
  'La Chapelle-sur-Erdre (Loire-Atlantique)': [47.3, -1.55],
  Cantal: [45.03, 2.44],
  'Nord Cantal': [45.35, 2.55],
  Isère: [45.19, 5.72],
  'Haute-Loire': [45.04, 3.88],
  Rhône: [45.76, 4.84],
  Drôme: [44.73, 5.05],
  Finistère: [48.2, -4.1],
  'Faulx-les-Tombes (Namur)': [50.43, 5.0],
  'Havelange (Namur)': [50.38, 5.24],
  'Echzell (Hesse)': [50.39, 8.88],
  'Rheinau (Zurich)': [47.64, 8.6],
  Halle: [50.73, 4.24],
  'Noflen (Berne)': [46.8, 7.55],
  'Dartington (Devon)': [50.45, -3.7],
  'Bergerac (Dordogne)': [44.85, 0.48],
  'Saint-Pierre-de-Genebroz (Savoie)': [45.45, 5.75],
  'Cheffes (Maine-et-Loire)': [47.63, -0.5],
  'Grand Est': [48.7, 6.2],
};

const KIND: Record<string, SupplierKind> = { S: 'SEED', N: 'NURSERY', B: 'BOTH', M: 'MARKETPLACE' };
const SPEC: Record<string, Specialty> = { L: 'LEGUME', F: 'FRUITIER', P: 'PPAM', Fl: 'FLEURS', E: 'ENGRAIS_VERTS', V: 'VIVACES', H: 'HAIES' };
const BIO: Record<string, BioStatus> = { B: 'ANNONCE', M: 'PARTIEL', C: 'CONVERSION', E: 'PRATIQUES', U: 'A_VERIFIER' };
const ACCESS: Record<string, SupplierAccess> = {
  FC: 'FR_CONFIRMED',
  FS: 'FR_SHOP',
  RV: 'FR_RESELLER',
  EU: 'EU_CONFIRMED',
  CT: 'CONTACT',
  AV: 'TO_CHECK',
  NO: 'NOT_FOR_FR',
};
/** Semences reproductibles documentées (fournisseur ou sources citées). */
const OPEN_POLLINATED = new Set(['kokopelli', 'germinance', 'biau-germe', 'sainte-marthe', 'cycle-en-terre', 'semailles', 'bingenheimer', 'dreschflegel', 'sementes-vivas', 'jardins-coudre']);

export function parseSupplierRow(line: string): Supplier {
  const f = line.split('|');
  if (f.length !== 11) throw new Error(`11 colonnes attendues : ${line}`);
  const [id, name, country, kind, section, specs, bio, access, url, place, note] = f;
  const map = <T>(m: Record<string, T>, k: string) => {
    if (!(k in m)) throw new Error(`Code inconnu « ${k} » : ${line}`);
    return m[k];
  };
  const a = ADDRESS[id];
  const r = REGION_ONLY[id];
  let coords: [number, number] | undefined = place ? COORDS[place] : undefined;
  let label = place || undefined;
  if (a) {
    coords = [a[2], a[3]];
    label = a[1];
  } else if (r) {
    coords = [r[1], r[2]];
    label = r[0];
  }
  return {
    id,
    name,
    country,
    postalCode: a?.[0],
    city: a?.[1],
    kind: map(KIND, kind),
    section: section as SupplierSection,
    specialties: specs.split(',').map((s) => map(SPEC, s)),
    bio: map(BIO, bio),
    access: map(ACCESS, access),
    url: url || undefined,
    place: label,
    lat: coords?.[0],
    lon: coords?.[1],
    online: ['FR_CONFIRMED', 'FR_SHOP', 'EU_CONFIRMED', 'FR_RESELLER'].includes(ACCESS[access]),
    openPollinated: OPEN_POLLINATED.has(id) || undefined,
    vegetalLocal: /Végétal local/.test(note) || undefined,
    active: !note.startsWith('INACTIF'),
    note,
    lastCheckedAt: '2026-12-06',
  };
}

export const SUPPLIERS: Supplier[] = ROWS.trim()
  .split('\n')
  .map((l) => l.trim())
  .filter(Boolean)
  .map(parseSupplierRow);
