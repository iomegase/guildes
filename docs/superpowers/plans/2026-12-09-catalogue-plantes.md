# Catalogue des plantes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Écran « Catalogue des plantes » accessible depuis l'accueil : recherche + filtres combinables, liste menant à la fiche existante.

**Architecture:** Fonction pure `filterCatalogue` dans `packages/engine` (testée avec Vitest) ; écran Expo Router `/catalogue` avec état local de filtres ; bouton sur l'accueil.

**Tech Stack:** TypeScript, Vitest, Expo SDK 58 / Expo Router, React Native (web via react-native-web).

**Spec:** `docs/superpowers/specs/2026-12-09-catalogue-plantes-design.md`

## Global Constraints

- Ne pas modifier la fiche `apps/mobile/src/app/plante/[id].tsx` ni les filtres terrain du store (`useApp().filters`, `categories`).
- Aucune nouvelle dépendance.
- Textes en français ; libellés de catégories repris de `CATEGORY_LABEL` (`components/FilterPanel.tsx`), strates de `STRATUM_LABEL_FR`.
- OU à l'intérieur d'un groupe, ET entre groupes.
- Commits seulement si l'utilisateur les a demandés.

## Review Focus

- Recherche avec accents / majuscules / espaces (« Sureau », « sureau  », « érable » vs « erable ») → mêmes résultats.
- Recherche par nom latin partiel (« malus ») → trouve les pommiers.
- Aucun critère → les 204 plantes, triées par nom courant (ordre français, `localeCompare('fr')`).
- Combinaison qui ne donne rien → message « Aucune plante… » + bouton pour effacer les filtres.
- Plante multi-strates → trouvée par chacune de ses strates.

---

### Task 1: `filterCatalogue` dans le moteur

**Files:**
- Create: `packages/engine/src/catalogue.ts`
- Modify: `packages/engine/src/index.ts` (ajouter `export * from './catalogue';`)
- Test: `packages/engine/test/catalogue.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export interface CatalogueCriteria {
    query?: string;
    categories?: Category[];      // OU
    strata?: Stratum[];           // OU, sur toutes les strates de la plante
    functions?: PlantFunction[];  // OU
    light?: Light[];              // OU : la plante tolère au moins une
    waterMin?: 1|2|3|4|5;         // plage sur p.water
    waterMax?: 1|2|3|4|5;
    hardyToZone?: number;         // p.usdaMin <= hardyToZone
    nativeFR?: boolean;           // p.traits?.native === 'FR'
    nonToxic?: boolean;           // !p.traits?.toxicity
  }
  export function normalizeText(s: string): string;            // minuscules, sans accents, espaces réduits, trim
  export function filterCatalogue(plants: Plant[], c: CatalogueCriteria): Plant[]; // trié par common, localeCompare 'fr'
  export function countActiveCriteria(c: CatalogueCriteria): number;            // hors query
  ```

- [ ] **Step 1: Tests** (`catalogue.test.ts`, plantes fabriquées avec un helper `mk(partial)`) :
  - `aucun critère → toutes, triées` : ['Érable', 'abricotier', 'Zinnia'] → ['abricotier', 'Érable', 'Zinnia'].
  - `recherche insensible aux accents, à la casse, aux espaces` : query `'  ERABLE '` trouve « Érable champêtre » ; `'malus'` trouve latin `Malus domestica`.
  - `OU dans un groupe, ET entre groupes` : categories [FRUITIER, LEGUME] + strata [SHRUB] → seulement les fruitiers/légumes arbustifs.
  - `strate secondaire` : plante strata [CLIMBER, GROUNDCOVER] trouvée avec strata [GROUNDCOVER].
  - `eau, lumière, rusticité` : waterMin 3/waterMax 4 exclut water 2 et 5 ; light [SHADE] ne garde que les plantes avec SHADE ; hardyToZone 6 garde usdaMin 1 et 6, exclut 7.
  - `indigène et non toxique` : nativeFR exclut native undefined et 'EUROPE' ; nonToxic exclut toxicity défini.
  - `countActiveCriteria` : `{query:'x'}` → 0 ; `{categories:[], strata:['SHRUB'], nonToxic:true}` → 2 ; `{waterMin:2, waterMax:4}` → 1.
- [ ] **Step 2:** `npx vitest run packages/engine/test/catalogue.test.ts` → FAIL (module absent).
- [ ] **Step 3:** Implémenter `catalogue.ts` ; ré-exporter depuis `index.ts`. Tableaux vides = pas de filtre. Eau compte pour 1 critère.
- [ ] **Step 4:** `npx vitest run` → tout passe ; `npm run typecheck` → OK.

### Task 2: Écran `/catalogue` + bouton d'accueil

**Files:**
- Create: `apps/mobile/src/app/catalogue.tsx`
- Modify: `apps/mobile/src/app/_layout.tsx` (`<Stack.Screen name="catalogue" options={{ title: 'Catalogue des plantes' }} />`)
- Modify: `apps/mobile/src/app/index.tsx` (BigButton secondaire « Catalogue des plantes » → `router.push('/catalogue')`, juste après « Partir d'une plante »)

**Interfaces:**
- Consumes: `filterCatalogue`, `countActiveCriteria`, `CatalogueCriteria` (Task 1) ; `PLANTS` (`@/lib/data`) ; `PlantLine`, `Chip`, `Card`, `Muted`, `ToggleRow`, `C` (`@/components/ui`) ; `CATEGORY_LABEL` (`@/components/FilterPanel`) ; `STRATA`, `STRATUM_LABEL_FR` (`@guildes/engine`).

- [ ] **Step 1:** Écran : `FlatList` de `filterCatalogue(PLANTS, criteria)` (via `useMemo`) avec en-tête : `TextInput` « Rechercher une plante (nom ou latin)… » ; ligne de puces Catégorie (5, ordre FRUITIER, LEGUME, PPAM, SERVICE, ORNEMENT) ; ligne de puces Strate (7) ; « ▸ Plus de filtres » repliable avec fonctions (libellés FR, liste comme `pivot.tsx`), eau (puces 1 à 5 = plage : premier appui fixe min=max, second étend), lumière (Soleil / Mi-ombre / Ombre), rusticité (puces « zone 5 / 6 / 7 / 8 » → `hardyToZone`), `ToggleRow` « Indigène en France » et « Sans toxicité connue » ; ligne « N plantes » + « Effacer les filtres » (visible si `countActiveCriteria > 0` ou query non vide). Ligne de liste : `PlantLine` avec `sub` = `latin · strate principale` ; `onPress` → `router.push({ pathname: '/plante/[id]', params: { id } })`. Liste vide : « Aucune plante ne correspond à ces critères. » + bouton effacer.
- [ ] **Step 2:** Bouton d'accueil + `Stack.Screen`.
- [ ] **Step 3:** `cd apps/mobile && npx tsc --noEmit` → OK.
- [ ] **Step 4:** Vérification navigateur (Chrome headless, 390×844) : accueil → « Catalogue des plantes » → « 204 plantes » ; recherche « erable » → résultats avec « Érable » ; Fruitiers + Arbustes → compteur réduit, toutes les lignes arbustives ; toucher une plante → URL `/plante/<id>` et titre de fiche ; « Effacer les filtres » → 204 ; aucune erreur console.
- [ ] **Step 5:** README : une ligne dans la section v0.6.
