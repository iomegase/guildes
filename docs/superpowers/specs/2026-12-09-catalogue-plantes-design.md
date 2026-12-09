# Catalogue des plantes — design (petit chantier)

Validé le 9 déc. 2026.

## Intention
Accéder à toute la base plantes (204 espèces) sans analyser de terrain, ouvrir la fiche détaillée de chacune, et filtrer
par nom, catégorie et autres critères.

## Approches envisagées
- **Bouton dans le menu d'accueil + écran en pile** (retenu, choix de l'utilisateur) : cohérent avec la navigation actuelle
  (Stack, menu de boutons), aucun impact sur les autres écrans.
- Barre d'onglets en bas : refonte de toute la navigation, écartée.
- Étendre l'écran « Plantes adaptées » : il est lié au terrain et à ses filtres ; le mélanger au catalogue brouillerait les deux.

## Design
- **Accueil** : bouton « Catalogue des plantes » (secondaire), sous « Partir d'une plante ».
- **Écran `/catalogue`** : champ de recherche (nom courant ou latin, accents ignorés) ; puces Catégorie (5) et Strate (7) ;
  panneau repliable « Plus de filtres » : fonctions, besoin en eau, lumière, rusticité, indigène en France, sans toxicité
  connue ; compteur « N plantes » et « Effacer les filtres » ; liste alphabétique (pastille / photo, nom latin, strate).
  Toucher une plante → fiche existante `plante/[id]`, inchangée.
- **Logique** : fonction pure `filterCatalogue(plants, criteria)` dans `packages/engine`, testée.
  Sémantique : OU à l'intérieur d'un groupe (Fruitiers ou Légumes), ET entre groupes (Fruitiers et Arbustes).
- Filtres propres à l'écran (état local), sans toucher aux filtres terrain du store.

## Non-objectifs
- Filtre « adaptées à mon terrain » (la fiche affiche déjà le score terrain).
- Photos (import prévu au M2) ; barre d'onglets.

## Choix laissés au constructeur (mes décisions)
- Strate : une plante compte pour toutes ses strates, pas seulement la principale.
- Rusticité : « supporte au moins la zone X » = `usdaMin <= X` ; les annuelles (usdaMin 1) passent toujours.
- Indigène : uniquement `traits.native === 'FR'` (86 fiches n'ont pas l'information et sont exclues de ce filtre).
- Sans toxicité : `traits.toxicity` absent.
- Eau : plage min–max sur l'échelle 1–5 ; lumière : la plante tolère au moins une des lumières choisies.
