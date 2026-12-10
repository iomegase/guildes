# Pharmacopées et jardins de soins — conception

## Intention
Associer les plantes médicinales aux guildes : choisir un besoin de soin (sommeil, respiration, digestion…) et obtenir une vraie guilde (strates, associations, terrain) dont les plantes y répondent, toutes traditions confondues. Informer, jamais prescrire.

## Objectifs / non-objectifs
- Objectifs : usages par tradition sur chaque fiche ; profil de guilde « Jardin de soins » ; filtres du catalogue ; niveaux de preuve et de risque honnêtes.
- Non-objectifs (étapes suivantes) : molécules (LOTUS, Duke CHEMICALS), formules, essais cliniques, interactions médicamenteuses, ayurveda détaillé (rasa, dosha).
- Anti-objectifs : présenter un usage traditionnel comme efficace ; afficher « traite le cancer » ; attribuer un niveau de preuve ou de risque sans source.

## Contraintes
- App non commerciale (confirmé) : TCM-MKG (CC BY-NC 4.0) utilisable, avec attribution.
- Hors ligne : données embarquées, fichier séparé `pharmacopeia.json` (quelques centaines de Ko).
- Licences notées par source ; aucune propriété inventée.

## Approches
- A (retenue) : socle embarqué hors ligne, multi-traditions, profil de guilde. Léger, utile au jardin.
- B : pharmacopée en ligne (Supabase) — écartée pour l'instant (pas de projet Supabase, pas de réseau au jardin).
- C : encyclopédie complète (molécules, formules) — plus tard, en module téléchargeable.

## Données
- Dr. Duke, ETHNOBOT (USDA, CC0) : activité × taxon × pays. Pays → tradition (Chine, Inde, Europe & Méditerranée, Moyen-Orient, Amériques, Afrique, Asie du Sud-Est & Pacifique, non précisée). Activités → 12 systèmes du corps et propriétés normalisées (table de correspondance versionnée ; activités non médicinales ou non affichables — cancer, tumeur, poison… — exclues des usages).
- TCM-MKG (D6 matières, D7 propriétés) : pinyin, hanzi, nature thermique, saveurs, méridiens, rattachés par nom binomial.
- Liste EMA (src/medicinal.ts) : mention « monographie européenne ».
- Toxicité existante (toxicityInfo) et activités Duke « Poison », « Abortifacient », « Narcotic » → risque.

## Niveaux (internes, non officiels)
- Preuve : E0 non évalué ; E1 usage traditionnel documenté (Duke, TCM-MKG, EMA traditionnel). E2–E5 réservés aux sources d'études (étape suivante) : jamais attribués sans source.
- Risque : R0 non évalué ; R2 précautions (toxicité « précaution », abortif) ; R3 risque élevé (plante toxique, poison, narcotique). R1 non attribué faute de source.

## Guildes
- Profil `SOIN` (« Jardin de soins ») : besoins choisis (systèmes) ; une plante vaut par le nombre de besoins couverts et de traditions concordantes ; risque R3 pénalisé fortement ; sans besoin choisi, tous les systèmes comptent.
- Résumé de guilde : besoins de soin couverts.

## Écrans
- Fiche : partie « Pharmacopées » (traditions, systèmes, propriétés, MTC : nature / saveurs / méridiens, risque, preuve, sources, avertissement).
- « Partir d'une plante » : choix des besoins de soin → proposition « Jardin de soins ».
- Catalogue : filtres par besoin de soin et tradition.

## Laissé au constructeur
Libellés exacts, ordre d'affichage, seuils du score.
