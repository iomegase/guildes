# Guildes — MVP v0.5

App mobile (iOS + Android) de conception de guildes permacoles et de jardins-forêts :
**Localiser → Sol → Plantes adaptées par strate → Guilde à association maximale → Composition 2D.**

## Structure

```
packages/engine     Moteur TypeScript pur (partagé app / serveur / scripts)
  ├─ filter.ts      Filtrage par strate : pH, rusticité, altitude, eau, relief → score + raisons d'exclusion
  ├─ guild.ts       Optimiseur « association maximale » (beam search) + suggestions de compléments
  ├─ relations.ts   Index des associations (paires explicites + règles famille/genre/fonction)
  ├─ climate.ts     Normales simplifiées, zone USDA, correction d'altitude
  └─ terrain.ts     Pente / exposition (méthode de Horn sur grille 3×3)
packages/data       Base plantes v0.1 (193 espèces : légumes, fruitiers, PPAM, service) + 134 paires + 23 règles
  └─ scripts/build.ts  → apps/mobile/assets/data/plants-bundle.json + supabase/seed.sql
apps/mobile         App Expo (SDK 58, Expo Router, MapLibre + fonds IGN)
supabase/           Migration Postgres + PostGIS (RLS incluse) et seed généré
scripts/importers/  Importeurs USDA, Baseflor, PFAF, Météo-France + fusion avec provenance
```

## Démarrage

Prérequis : Node 20+, Android Studio ou Xcode (ou un compte EAS pour builder dans le cloud).

```bash
npm install                 # à la racine (workspaces ; .npmrc active legacy-peer-deps)
npm test                    # 56 tests : moteur, base plantes, importeurs
npm run build:data          # régénère le bundle plantes et supabase/seed.sql
cd apps/mobile
npx expo run:android        # ou run:ios — build de développement
```

**Expo Go ne suffit pas** : MapLibre est un module natif. Il faut un build de développement
(`npx expo run:android|ios` en local, ou `npx eas-cli@latest build --profile development`).

## Nouveau en v0.20 — pharmacopées et jardins de soins

- **Fiche plante : « Pharmacopées »** pour 2 214 plantes. Elle donne les usages traditionnels tradition par tradition (Chine, Inde, Europe et Méditerranée, Moyen-Orient, Amériques, Afrique, Asie-Pacifique), avec les besoins du corps concernés et les propriétés. Pour 608 plantes, elle ajoute la médecine chinoise (nom, nature, saveurs, méridiens). Elle signale aussi les précautions et les risques, et mentionne une éventuelle monographie européenne (EMA).
- **Profil de guilde « Jardin de soins »** : on choisit ses besoins (sommeil, respiration, digestion, peau…). La guilde favorise les plantes qui y répondent et écarte les plus risquées, puis indique les besoins couverts. On y accède depuis une fiche (« Jardin de soins autour ») ou « Partir d'une plante ».
- **Catalogue** : filtres « Plantes qui soignent », tradition médicinale, sans risque élevé.
- **Accueil : deux nouvelles cartes.**
  - « Jardin de soins » : on choisit ses besoins, puis une plante de départ parmi les arbres et arbustes médicinaux adaptés au terrain.
  - « Pharmacopée » : l'inventaire de toutes les plantes médicinales, avec pour chacune ses besoins, ses traditions, sa médecine chinoise, son éventuelle monographie européenne et ses précautions. On peut chercher par nom français, latin ou pinyin, et filtrer.
- Les matières chinoises que TCM-MKG ne nomme que par leur nom pharmaceutique (« Fructus Lycii ») sont rattachées à leurs espèces officielles, d'après une table limitée aux cas certains.
- Sources : Dr. Duke's Phytochemical and Ethnobotanical Databases (USDA-ARS, CC0), TCM-MKG (CC BY-NC 4.0, usage non commercial) et monographies EMA/HMPC. Il s'agit d'usages traditionnels documentés : de l'information, jamais une prescription. Mise à jour : `npx tsx scripts/importers/pharmacopeia.ts` puis `npm run build:data`.

## Nouveau en v0.19 — plus de fonctions, plantes médicinales, cartes par strate

- **Import Permapeople complété** : usages « Pest control », « Dynamic accumulator », « Wind breaker », « Biomass », « Essential Oil / Fragrance » → répulsif (24 → 298 plantes), accumulateur (20 → 227), brise-vent (440 → 569), biomasse / paillage (11 → 93), aromatique (33 → 1 012).
- **Plantes médicinales reconnues** (`packages/data/src/medicinal.ts`, espèces avec monographie européenne EMA/HMPC) : 107 → 181 plantes médicinales. L'usage « plante médicinale » de Wikidata a été écarté : trop large (pommier, pois, fléole…).
- **Cartes par strate** sur le modèle de l'accueil : onglet à la couleur de la strate et son rang (1 canopée … 7 racines), dans les propositions et dans la guilde ; une seule palette pour le plan, les cartes et les vignettes.
- **Associations dépliables** : « Voir les N autres associations » / « Réduire ».

## Nouveau en v0.18 — chaque guilde a son potager

- **Potager de la guilde** (écran Composer) : cultures au m² en lisière ou dans les clairières, avec leurs partenaires dans la guilde (↔) et leurs incompatibilités (✕) ; elles comptent dans les associations positives, les fonctions et les récoltes de la guilde.
- **Cultures qui profitent de cette guilde** (`suggestCrops`) : associées aux plantes de la guilde, sans incompatibilité, adaptées au terrain ; classées par variété des bénéfices (chaque mécanisme compte une fois), rendements vérifiés d'abord.
- **Autonomie** : « Votre jardin » liste chaque guilde avec son potager et ses kilos ; « Ajouter au potager » range la culture dans la guilde où elle a le plus d'associations positives (`bestGuildFor`) et le dit ; sans guilde, le bouton propose d'en construire une.
- Supprimer une guilde supprime son potager. Les cultures ajoutées avant (potager hors guilde) rejoignent automatiquement la guilde la mieux associée dès qu'une guilde existe.

## Nouveau en v0.17 — potager plus facile à gérer

- Bouton ✕ sur chaque culture du potager ; « Vider le potager » avec confirmation.
- Mes guildes sans guilde : rappel que le potager reste compté dans l'autonomie, avec un lien.
- Supprimer une guilde propose aussi « Supprimer la guilde et le potager » quand un potager existe.
- Jardin vide (ni guilde ni potager) : l'écran Autonomie n'affiche plus couverture, calendrier ni manques, mais une invitation à commencer.

## Nouveau en v0.16 — plantes toxiques signalées

- Deux niveaux (`toxicityInfo`) : **plante toxique** (rouge : mention Permapeople « Toxic », « Poisonous… ») et **précaution** (orange : partie à éviter, ex. pépins, noyaux). Mentions Permapeople traduites ; « Weed potential » n'est plus affiché.
- Signalé dans les propositions de guilde (étiquette « ⚠ toxique » et avertissement en tête), le résumé et la liste de la guilde, les fiches et les conseils.
- Plus de rendement estimé pour une plante toxique (8 plantes, dont le laurier-cerise) : elle reste proposable pour ses autres rôles, mais n'est plus comptée comme nourriture.

## Nouveau en v0.15 — contenu des guildes lisible

- **Mes guildes** : chaque carte montre les vignettes des plantes, les strates occupées, les associations positives, les récoltes à 10 ans et la surface ; toute la carte ouvre la guilde ; suppression en deux temps.
- **Composer** : résumé en tête (strates sur 7, associations positives, kg/an, fonctions absentes), puis le plan, puis la **liste des plantes par strate** (couleur du plan, vignette, récolte et rôle, partenaires). Toucher une plante dans la liste la met en évidence sur le plan, et inversement ; « Voir la fiche » et « Retirer de la guilde » sur la plante choisie.
- Moteur : `describeGuild` résume une guilde composée à la main (même contenu qu'une proposition).

## Nouveau en v0.14 — écran Autonomie plus clair

- **Trois étapes** : « Votre jardin » (guildes et potager, kilos de chaque culture), « Couverture de vos besoins », « Ce qui manque ».
- **Une carte par manque** : couverture actuelle, kilos manquants, trois plantes avec leur apport (« 10 m² ≈ 21 kg par an · +51 % de vos besoins »), boutons « Ajouter au potager » ou « Construire une guilde », et la quantité qui comblerait tout. Carte « Période creuse » pour les mois sans récolte fraîche.
- **Suggestions plus fiables** (`gapCards`) : fiches vérifiées d'abord, classées par récolte réelle ; jamais de plante aquatique, ni d'estimation sans nom français ou avec mise en garde de toxicité ; cultures basses (même vivaces) au potager, arbres et arbustes en guilde.
- « Planches et clairières (MSV) » devient « Potager ».
- Propositions de guilde : vignettes et liens vers les fiches pour les associations de chaque plante.
- Accueil : « Voir les plantes adaptées à votre sol ».

## Nouveau en v0.13 — guildes nourricières

- **Profil « Nourricière »** dans « Partir d'une plante » : favorise la production utile, les groupes d'aliments qui manquent à l'objectif d'autonomie du foyer (poids 1,2 si non couvert, 0,2 si couvert, évalués à 10 ans), la conservation et des récoltes étalées sur l'année. Garde les règles d'une vraie guilde (strates, associations, terrain).
- **Écran Autonomie** : bouton « Proposer une guilde nourricière » (part de la meilleure plante vivace suggérée, fiche vérifiée de préférence) ; suggestions limitées aux plantes adaptées au terrain ; titre et explication du niveau d'autonomie visé.
- **Rendements pour toute la base** : 4 039 plantes ont un rendement (140 vérifiés + 3 899 estimés d'après les parties comestibles Permapeople, `packages/data/src/food-estimate.ts`). Estimations prudentes, marquées « estimé », comptées à 60 %.
- Surface de culture d'un pied plafonnée à 4 m² (l'étalement d'une grimpante n'est pas une surface cultivée).
- Chaque proposition de guilde indique ce qu'elle ajouterait à la couverture du foyer (ex. « +70 % de vos besoins en fruits ») ; kilos et ciblage des manques calculés à la même année de référence (10 ans).

## Nouveau en v0.12 — hors-ligne (M3)

- **L'app s'ouvre sans réseau** une fois visitée en ligne : service worker généré au build (`apps/mobile/scripts/service-worker.mjs`, branché dans `web-postbuild.mjs`).
  - Code de l'app : mis en cache à l'installation ; pages : réseau d'abord (3 s), sinon la version en cache.
  - Photos (Wikimedia, Permapeople) et tuiles de carte IGN : gardées au fil de la consultation (800 photos, 1 500 tuiles au plus).
  - Recherche d'adresse, sol et climat hors France : réseau nécessaire (message affiché sinon).
  - Chaque déploiement change la version : l'ancien cache est supprimé, la nouvelle version est prise dès le retour en ligne.
- Vérifié de bout en bout : visite en ligne, coupure réseau, puis accueil, catalogue et fiche du pommier (avec ses 19 photos) affichés hors-ligne.
- Le serveur de développement (`expo start`) n'enregistre pas de service worker.

## Nouveau en v0.10 — 5 864 plantes (Permapeople) et nouvelle interface

- **Base plantes : de 204 à 5 864 espèces.** Import de l'API [Permapeople](https://permapeople.org) (9 171 fiches, licence CC BY-SA 4.0, attribution affichée sur chaque fiche).
  - `npx tsx scripts/importers/permapeople.ts` puis `npm run build:data`. Clé dans `.env` à la racine (`PERMAPEOPLE_KEY_ID`, `PERMAPEOPLE_KEY_SECRET`, jamais versionné) ; réponses en cache dans `packages/data/imports/permapeople/`.
  - Conversion testée (`scripts/importers/permapeople-lib.ts`) : strate, eau et engorgement, lumière, rusticité, hauteur, fonctions (azote, couvre-sol, haie, médicinale), catégories, origine.
  - Écartées : variétés, vivaces exotiques sans rusticité connue (souvent tropicales), fiches sans strate déductible ou sans hauteur.
  - Les 204 fiches curées restent prioritaires ; Permapeople ne fait que compléter leurs champs vides.
- **Noms français** via Wikidata (CC0) pour 1 612 espèces ; sinon le nom latin.
- **Valeurs estimées** : le pH manque dans 99 % des fiches Permapeople. Il est remplacé par la plage de jardin courante 5,5–7,5, affichée « pH (estimé) » ; un champ estimé compte pour moitié dans la fiabilité de la fiche.
- **Performance** : les règles d'association sont évaluées à la demande (17 ms au lieu de 2 s au démarrage) et la recherche de guildes présélectionne 40 candidats par strate (moins d'1 s au lieu de 10 à 15 s).
- **Interface** : police Urbanist, icônes Lucide, une couleur par section, bandeau titre sur chaque écran, boutons Retour et Accueil dans l'en-tête.

## Nouveau en v0.9 — version web en ligne (M3)

- **https://iomegase.github.io/guildes/** : publiée automatiquement par GitHub Actions à chaque push sur `main`
  (tests, puis `npm run build:web` dans `apps/mobile`, puis GitHub Pages). Le GPS fonctionne (https).
- **Installable sur iPhone** : Safari → Partager → « Sur l'écran d'accueil » : l'app s'ouvre en plein écran.
- Construction locale : `cd apps/mobile && npm run build:web` (dossier `dist/`). L'app est servie sous `/guildes` :
  en développement, l’app reste servie à la racine (http://localhost:8081/).

## Nouveau en v0.8 — données fiabilisées (M2)

- **Nutrition Ciqual 2025** (ANSES, CC BY 4.0) pour 90 des 140 aliments (78 auparavant avec la table 2020, plus
  imports manuels) ; codes Ciqual épinglés, fichier `packages/data/imports/ciqual-food.json` versionné.
- **Plantes de bord d'eau** (besoin en eau 5, ex. aulne glutineux) : avertissement « demande un sol engorgé ou un bord
  de cours d'eau » (−30) quand le sol n'est pas hydromorphe, au lieu d'un simple « un peu sec ».
- **Indigénat corrigé** : pommier (domestiqué en Asie centrale) → exotique, poirier cultivé → Europe.
- En attente : Baseflor (API Tela Botanica en maintenance, site de l'auteur fermé) et USDA PLANTS (API en panne).

## Nouveau en v0.7 — climat Météo-France (hors-ligne)

- **Normales Météo-France 1991-2020** de 1 456 stations embarquées dans l'app (`assets/data/climate-stations.json`,
  450 Ko, Licence Ouverte) : le climat du terrain est calculé **sans réseau** à partir des 3 stations les plus
  représentatives (proches et d'altitude voisine), corrigé à l'altitude du terrain. Open-Meteo ne sert plus que de
  secours hors de France. La source et la station sont affichées sous le profil du terrain.
- **Zone USDA corrigée** : la réanalyse Open-Meteo rendait les hivers trop doux (Cantal 840 m : zone 8b, 61 jours de gel
  → 7b, 103 jours). La moyenne des minimales annuelles est estimée à partir des jours ≤ 0 / −5 / −10 °C des fiches
  (modèle « queue froide », `engine/stations.ts`), calibré sur 89 stations dont la valeur réelle est connue :
  erreur moyenne 0,5 °C hors échantillon, jusqu'à ~3 °C en haute montagne (> 1 400 m).
- Altitude corrigée à la main : le climat est recalculé (stations de montagne, jours de gel, pluie).
- Importeur : `npx tsx scripts/importers/meteofrance.ts` (télécharge ~10 Mo une fois, garde les fiches en cache) ;
  écrit aussi `supabase/climate_stations.sql`. Une station (10372001) est ignorée : fichier mal servi par Météo-France.

## Nouveau en v0.6 — version web utilisable

- **Lancer en web** : `cd apps/mobile && npx expo start --web`, puis http://localhost:8081 (aucun build natif requis).
- **Carte web** (`components/WebTileMap.tsx`) : ortho IGN + cadastre (dès le zoom 15) sans bibliothèque ;
  glisser à un doigt, pincer pour zoomer (molette sur ordinateur), boutons + / − ; un toucher bref rapproche la vue,
  puis, de près, choisit l'endroit du prélèvement.
- **Messages d'erreur clairs** : service saturé (429), délai dépassé, pas de connexion, au lieu de « HTTP 429 ».
- **Cache climat** (AsyncStorage / localStorage) : un point déjà analysé ne retélécharge pas ~100 Ko d'Open-Meteo.
- « Ma position » : erreur gérée (sur le web, le GPS exige https hors localhost).
- **Catalogue des plantes** (bouton sur l'accueil, `app/catalogue.tsx`) : les 204 espèces sans terrain, recherche
  nom / latin (accents ignorés), filtres combinables (catégorie, strate, fonction, eau, lumière, rusticité, indigène,
  sans toxicité), accès à la fiche. Logique dans `engine/catalogue.ts` (OU dans un groupe, ET entre groupes).
- Les interrupteurs (« Montrer les plantes exclues », filtres…) se basculent en touchant toute la ligne.
- **Photos : 202 / 204 plantes** (Wikidata P18, plusieurs candidates, hybrides « × », secours image Wikipédia ;
  licences libres vérifiées, auteur toujours crédité). Manquent : amélanchier, poireau.
- **Import de plantes consolidé** : la fusion entre enfin dans la base de l'app (`build:data`) ; elle ne perd plus les
  variétés (l'ancienne version réduisait 204 plantes à 194) et ignore les fichiers qui ne sont pas des sources de plantes.
- Corrections : pH vide affiché « à saisir » (et non « neutre »), premier appui ± part de 6,5 ; la liste d'adresses
  se referme après le choix ; plan de compost sans étapes « 0 à 0 kg ».

## Nouveau en v0.5 — photos et annuaire étendu

- **Photos des plantes** : miniature dans toutes les listes, grande photo sur la fiche avec **attribution obligatoire**
  (auteur, licence, lien), pastille colorée par strate en attendant. Mise en cache disque et préchargement des
  photos d'une guilde (usage hors-ligne). Importeur : `npx tsx scripts/importers/photos.ts`
  (Wikidata P18 → Wikimedia Commons ; seules les licences domaine public, CC0, CC BY, CC BY-SA sont retenues),
  puis `npm run build:data`.
- **Annuaire étendu à 92 références** (annuaire Sylva + vérifications) : statuts bio détaillés (certifié vérifié,
  bio annoncé, gamme partielle, conversion, démarche écologique, non établi), accès depuis la France, Végétal local,
  pépinières du Cantal / Massif central, fournisseurs hors UE masqués par défaut, Graines del Païs marqué inactif
  (cessation juin 2025).
- Migration `0005_supplier_details.sql` : preuves bio, règles d'expédition, audit des offres, photo des plantes.
- **Proximité par code postal** (écran « Où acheter ») : tri « plus proches d'abord » par défaut (tranches de 50 km, puis bio), ou « bio d'abord ». Code postal → département hors-ligne (`engine/postal.ts`), affiné à la commune par le géocodage IGN quand le réseau est disponible.
- Corrections : plante pivot au centre du plan, intitulé « nombre de personnes », mention de disponibilité à vérifier.

## Nouveau en v0.4 — pépinières et semenciers

- **Annuaire** (`packages/data/src/suppliers.ts`) : 24 fournisseurs vérifiés en déc. 2026 — semenciers français et
  européens (Belgique, Allemagne, Suisse, Autriche, Pays-Bas, Italie) et pépinières (France, Royaume-Uni, Suisse,
  Belgique, Allemagne), avec **statut bio** (certifié / gamme partielle / sans pesticides non certifié / à vérifier),
  semences reproductibles, vente en ligne ou directe, spécialités, localisation approximative.
- **Moteur** (`engine/suppliers.ts`) : forme d'achat par plante (graines / plants), recherche filtrée (bio,
  reproductibles, France / Europe) et triée (bio puis distance), liste d'achats par guilde.
- **Écran « Où acheter »** : annuaire filtrable, fiche plante → fournisseurs, guilde → liste d'achats.
- Migration `0004_suppliers.sql` : `supplier`, `supplier_offer` (offres par plante, liens affiliés signalés).

## Nouveau en v0.3 — traits, fiabilité, conseils

- **Traits** (`packages/data/src/traits.ts`, 130 plantes) : pollinisation, système et profondeur racinaires, floraison,
  sensibilité au gel tardif, succession, indigénat, tolérance sécheresse / vent, multiplication, toxicité.
- **Score de fiabilité** par fiche (`engine/quality.ts`) : seules les fiches complètes sont proposées par l'optimiseur.
- **Moteur** : bonus de complémentarité racinaire, alertes pollinisateur requis / pieds mâle-femelle, gel tardif,
  sécheresse estivale, précautions de toxicité.
- **Module conseils** (`engine/advice.ts`, écran « Conseils ») : plage de pH visée par guilde, correction du pH
  (dolomie, lithothamne, cendres / soufre, paillis acidifiants) dosée selon la texture et la surface,
  préparation MSV selon la couverture initiale, paillage par strate, compost, calendrier de plantation
  (gelées tardives selon l'altitude), gestes de plantation, plan d'action sur 3 ans.
- **Importeurs** Permapeople (API ou export) et GBIF (identifiant + présence locale autour d'un point).
- Migration `0003_traits.sql`.

## Nouveau en v0.2 — autonomie alimentaire végétarienne

- **11 plantes ajoutées** : légumineuses sèches (haricot sec, haricot d'Espagne, pois chiche, lentille, lupin blanc doux, soja),
  pseudo-céréales (quinoa, amarante), oléagineux (lin, cameline, courge à graines nues).
- **140 fiches alimentaires** (`packages/data/src/food.ts`) : groupe, rendement « jardin », part comestible, mois de récolte,
  conservation, nutrition pour 100 g. Nutrition Ciqual 2025 (90 aliments) ; **rendements estimés**.
- **Moteur** (`packages/engine/src/autonomy.ts`) : production du jardin selon l'âge des arbres, couverture par groupe
  (fruits, légumes, légumineuses, fruits à coque et graines, féculents) et par nutriment (énergie, protéines, lipides),
  disponibilité mois par mois (récolte + conservation), **période de soudure**, suggestions pour combler les manques.
- **Écran « Autonomie alimentaire »** : nombre de personnes **optionnel**, niveau visé (30 à 100 %), année 1 à 12,
  planches / clairières MSV en m², guildes comptées automatiquement.
- Les propositions de guildes affichent la récolte annuelle estimée à maturité.
- **Importeur Ciqual** : `npx tsx scripts/importers/ciqual.ts` (télécharge la table 2025 depuis Zenodo, ~3 Mo, CC BY 4.0), puis `npm run build:data`.
  Codes Ciqual épinglés par plante ; 90 aliments sur 140 (les autres — fruits sauvages, vivaces rares — restent estimés).
- Migration `0002_autonomie.sql` : `plant_food`, `garden_bed`, `harvest_log` (récoltes réelles), `household_goal`.

## Ce qui fonctionne

- **Localiser** : toucher la carte (ortho IGN + cadastre), GPS, adresse (géocodage IGN) ou parcelle cadastrale
  (code INSEE + section + numéro). Calcul automatique : altitude RGE ALTI, pente, exposition, pluie annuelle et
  estivale, jours de gel, zone USDA (10 ans de données, corrigées à l'altitude du terrain). Altitude modifiable.
- **Sol** : pH obligatoire (gros boutons ±0,1), origine (kit / labo / estimé SoilGrids affiché comme tel),
  hydromorphie, détails d'analyse optionnels.
- **Plantes** : résultats par strate (7 onglets) avec score, pastille couleur et raisons (« pH trop acide (5,2 < 6) »),
  plantes exclues visibles sur demande. Interrupteurs pH / climat / altitude / eau, filtre par catégorie.
- **Guilde autour d'une plante** : 3 propositions contrastées (maximum d'associations, fruitière, médicinale),
  chaque plante affiche avec qui elle s'associe et pourquoi, fonctions manquantes, avertissements.
  Fonctionne aussi sans terrain (seules les associations comptent).
- **Composer** : plan 2D avec emprise adulte, glisser-déposer, incompatibilités, meilleurs compléments en un geste.
- **Hors-ligne** : base plantes embarquée, filtrage et optimisation sur l'appareil (< 50 ms / ~0,5 s),
  guildes enregistrées localement.
- **Sync Supabase** (optionnelle) : renseigner `EXPO_PUBLIC_SUPABASE_URL` et `EXPO_PUBLIC_SUPABASE_ANON_KEY`
  dans `apps/mobile/.env`.

## Supabase

```bash
supabase link --project-ref <ref>
supabase db push                      # applique supabase/migrations/0001_init.sql
psql "$DATABASE_URL" -f supabase/seed.sql
```
La migration a été testée sur Postgres 16 + PostGIS 3 (création, seed, isolation RLS entre utilisateurs).

## Enrichir la base plantes

Les importeurs tournent sur ta machine avec les fichiers téléchargés depuis les sites sources :

```bash
npx tsx scripts/importers/photos.ts           # photos libres (Wikidata + Commons, secours Wikipédia) — sans clé, ~30 s
npx tsx scripts/importers/usda.ts --file ./downloads/usda-characteristics.csv
npx tsx scripts/importers/baseflor.ts --file ./downloads/baseflor.csv --sep ";"
npx tsx scripts/importers/pfaf.ts --file ./downloads/pfaf.csv
npx tsx scripts/importers/merge.ts            # rapport facultatif : ce que la fusion va changer (sans rien reconstruire)
npm run build:data                            # fusionne les imports dans la base de l'app et le seed Supabase
npx tsx scripts/importers/meteofrance.ts --file ./downloads/normales.csv   # → supabase/climate_stations.sql
```
**Fusion** (`packages/data/src/merge.ts`, testée) : appariement par nom latin, toutes les variétés d'une espèce
enrichies (chou, brocoli, kale…), la curation reste prioritaire, `traits` fusionnés champ par champ, valeurs hors
bornes rejetées et listées dans `packages/data/imports/merge-report.json`, provenance par champ écrite dans
`plant_trait_source` (seed). Les fichiers de `imports/` ne sont pas versionnés (licences des sources), sauf
`photos.json` (liens et crédits sous licence libre).
Chaque importeur a un bloc `COLS` en tête : adapter les en-têtes si le fichier reçu diffère.

## Limites connues (v0.1)

- **Données plantes** : curation initiale indicative, à vérifier et enrichir par les importeurs.
  Les compagnonnages portent un niveau de confiance (étude / observé / tradition).
- **Appels réseau** (IGN géocodage / altimétrie / WMTS, API Carto, Open-Meteo, SoilGrids) **vérifiés le 9 déc. 2026**
  depuis le navigateur (CORS autorisé partout) sur plusieurs sites (Cantal, Ariège, Camargue, Bretagne).
- **Zone USDA** : estimée à partir des normales Météo-France (v0.7) ; hors de France, Open-Meteo (hivers trop doux).
- **Climat** : normales Météo-France embarquées (v0.7) ; Open-Meteo (usage non commercial) seulement hors de France.
- **SoilGrids** : API REST en bêta, parfois suspendue → l'app affiche un message et le pH reste à saisir.
- **Sync** : dernier écrit gagne ; stockage local via AsyncStorage (SQLite prévu pour la V2, déjà installé).
- **Pas encore** : éléments hydrauliques et environnement (V2), photos géolocalisées (V2), 3D et simulation
  temporelle (V3), options payantes (table `entitlement` prête).

## v0.5.2 — Adresse des fournisseurs (code postal + pays)

- 60 fournisseurs sur 98 ont maintenant **code postal + commune** (vérifiés sur leur site, leurs mentions légales ou un annuaire public, 6 déc. 2026), et 71 ont des coordonnées. Le pays (code ISO) était déjà renseigné pour tous.
- 6 autres sont localisés à la région seulement (Pays de Caux, Trièves, Monts du Lyonnais, Val de Loire, Agenais, Aywaille).
- Restent sans localisation : surtout des boutiques en ligne européennes et hors UE ; ils s'affichent après ceux dont on connaît la distance.
- Affichage : « Pépinière · 15380 Moussages, France · 35 km ».
- Migration `0006_supplier_address.sql` : colonnes `postal_code`, `city` ; le seed les remplit.
- Corrections au passage : Atmosvert est à Saint-Dizier-les-Domaines (Creuse), Les Jardins des Semences à Barjols (Var), Le Rayon Vert à Moussages (Cantal).
