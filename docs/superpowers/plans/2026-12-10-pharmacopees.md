# Pharmacopées — plan

**Spec :** docs/superpowers/specs/2026-12-10-pharmacopees-design.md

1. Moteur `packages/engine/src/care.ts` : types `BodySystem` (12), `Tradition`, `CareData` {uses[{tradition, systems, properties, countries}], tcm?{pinyin, hanzi, nature, flavors, meridians}, ema?, evidence 'E0'|'E1', risk 'R0'|'R2'|'R3', riskReasons}; `careScore(care, needs)`; libellés FR. Tests.
2. Correspondances `packages/data/src/pharmacopeia-map.ts` : activité Duke → systèmes + propriété FR ; pays → tradition ; activités exclues / à risque. Tests.
3. Importeur `scripts/importers/pharmacopeia.ts` : télécharge Duke (figshare 43363335) et TCM-MKG (Zenodo 13763953 D6, D7) dans un cache ignoré, écrit `packages/data/imports/pharmacopeia.json` (par binôme). Lib testée.
4. Build : `apps/mobile/assets/data/pharmacopeia.json` (par id de plante, avec risque issu de toxicityInfo et EMA).
5. Guildes : profil `SOIN`, `GuildRequest.care` + `careNeeds` ; score et présélection ; résumé « besoins couverts ». Tests.
6. App : fiche (partie Pharmacopées), pivot (besoins de soin → Jardin de soins), catalogue (filtres), résumé de guilde.
7. Vérifs (tests, types, build web, navigateur), README, commit, push.
