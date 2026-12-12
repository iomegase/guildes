import { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { ToxicityNote } from '@/components/Toxicity';
import { CareSection } from '@/components/CareSection';
import { CARE } from '@/lib/care';
import { completeness, evaluatePlant, plantingWindow, rankCompanions, STRATUM_LABEL_FR, toxicityInfo, type Plant } from '@guildes/engine';
import { BigButton, H, Muted, Screen } from '@/components/ui';
import { PlantHero } from '@/components/PlantPhoto';
import { CAUSES } from '@/lib/causes';
import { FactBlock, FitCard, FitLocked, LinkBlock, SeasonStrip, type Fact, type SeasonRow } from '@/components/PlantSheetParts';
import { fitStats } from '@/lib/fit-stats';
import { FOOD_BY_ID, PLANT_BY_ID, RELATIONS } from '@/lib/data';
import { siteConditions, useApp } from '@/lib/store';

const LIGHT = { SUN: 'soleil', PART: 'mi-ombre', SHADE: 'ombre' } as const;
const POL = { SELF: 'autofertile', PARTIAL: 'partiellement autofertile', CROSS: 'pollinisateur requis', DIOECIOUS: 'pieds mâle et femelle' } as const;
const ROOT = { SHALLOW: 'superficielles', MEDIUM: 'moyennes', DEEP: 'profondes' } as const;
const SUCC = { PIONEER: 'pionnière', INTERMEDIATE: 'intermédiaire', MATURE: 'forêt mature' } as const;
const NAT = { FR: 'indigène en France', EUROPE: 'européenne', EXOTIC: 'exotique' } as const;
const WATER: Record<number, string> = { 1: 'très peu (1/5)', 2: 'peu (2/5)', 3: 'moyen (3/5)', 4: 'frais (4/5)', 5: 'sol humide (5/5)' };
const fmtM = (n: number) => `${n.toLocaleString('fr-FR')} m`;
const CONF = { SCIENTIFIC: 'étude', OBSERVED: 'observé', TRADITIONAL: 'tradition' } as const;

/** Plantes affichées d'emblée par rôle ; les autres derrière « Voir 20 de plus ». */
const GROUP_SHOWN = 5;

/** Titre d'un groupe, du point de vue de la plante consultée (la règle est symétrique : qui donne, qui reçoit). */
function groupTitle(mechanism: string, sample: Plant): string {
  const has = (f: Plant['functions'][number]) => sample.functions.includes(f);
  switch (mechanism) {
    case 'fixation d’azote':
      return has('NITROGEN_FIXER') ? 'Fixateurs d’azote' : 'Profitent de son azote';
    case 'pollinisation':
      return has('MELLIFEROUS') && !sample.categories.includes('FRUITIER') ? 'Fleurs pour les pollinisateurs' : 'Fruitiers à polliniser';
    case 'support pour grimpante':
      return sample.strata[0] === 'CLIMBER' ? 'Grimpantes à porter' : 'Supports où grimper';
    case 'couvre-sol : limite les adventices, garde l’humidité':
      return has('GROUNDCOVER') ? 'Couvre-sols pour son pied' : 'Arbres et arbustes à couvrir';
    case 'biomasse / paillage':
      return has('MULCH') ? 'Plantes à pailler' : 'Profitent de son paillage';
    case 'accumulateur, paillage':
      return has('DYNAMIC_ACCUMULATOR') ? 'Accumulateurs de nutriments' : 'Profitent de ses nutriments';
    case 'attire les auxiliaires':
      return has('BENEFICIAL_ATTRACTOR') ? 'Attirent les auxiliaires' : 'Protégées par ses auxiliaires';
    case 'répulsif':
      return has('PEST_REPELLENT') ? 'Plantes répulsives' : 'Protégées par ses odeurs';
    default:
      return mechanism.charAt(0).toUpperCase() + mechanism.slice(1);
  }
}

export default function PlantSheet() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { site, soil, filters } = useApp();
  const [shown, setShown] = useState<Record<string, number>>({});
  const p = PLANT_BY_ID.get(id);
  if (!p) return <Screen><Muted>Plante inconnue.</Muted></Screen>;
  const est = (field: string) => !!p.estimated?.includes(field);
  const cond = siteConditions(site, soil);
  const fit = cond ? evaluatePlant(p, cond, filters) : undefined;
  // Associations : connues d'abord, puis par rôle ; dans chaque rôle, les plantes adaptées au terrain en tête.
  const ranked = rankCompanions(
    p,
    PLANT_BY_ID,
    RELATIONS,
    cond
      ? (o) => {
          const r = evaluatePlant(o, cond, filters);
          return r.status === 'excluded' ? 0 : r.score;
        }
      : undefined,
  );

  // À éviter : associations documentées une par une ; celles qui viennent d'une règle (noyer, fenouil…) regroupées par cause.
  const avoidKnown = ranked.antagonists.filter((a) => a.edge.origin === 'pair');
  const byCause = new Map<string, typeof ranked.antagonists>();
  for (const a of ranked.antagonists) if (a.edge.origin !== 'pair') byCause.set(a.edge.mechanism, [...(byCause.get(a.edge.mechanism) ?? []), a]);
  const avoidGroups = [...byCause].sort((a, b) => b[1].length - a[1].length);

  const planting = plantingWindow(p, { altitude: site?.altitude, usdaZone: site?.usdaZone });
  const season: SeasonRow[] = [
    { label: 'Plantation', months: planting.months, color: '#4C8C3F' },
    ...(p.traits?.floweringMonths?.length ? [{ label: 'Floraison', months: p.traits.floweringMonths, color: '#D27AA5' }] : []),
    ...(FOOD_BY_ID.get(p.id)?.harvestMonths.length ? [{ label: 'Récolte', months: FOOD_BY_ID.get(p.id)!.harvestMonths, color: '#E39B2D' }] : []),
  ];
  const needs: Fact[] = [
    { label: 'Lumière', def: 'light', value: p.light.map((l) => LIGHT[l]).join(', '), estimated: est('light') },
    { label: 'Eau', def: 'water', value: WATER[p.water] ?? `${p.water}/5`, estimated: est('water') },
    { label: 'pH du sol', def: 'ph', value: `${p.phMin} à ${p.phMax}`, estimated: est('phMin') },
    { label: 'Rusticité', def: 'climate', value: p.lifecycle === 'PERENNIAL' ? `zone ${p.usdaMin}` : p.lifecycle === 'ANNUAL' ? 'annuelle' : 'bisannuelle', estimated: est('usdaMin') },
    ...(p.altMax ? [{ label: 'Altitude max', def: 'altitude' as const, value: `${p.altMax.toLocaleString('fr-FR')} m` }] : []),
  ];
  const portrait: Fact[] = [
    { label: 'Strate', def: 'strata', value: p.strata.map((s) => STRATUM_LABEL_FR[s]).join(', ') },
    { label: 'Taille adulte', def: 'size', value: `${fmtM(p.height)} de haut, ${fmtM(p.width)} de large` },
    ...(p.traits?.rootDepth ? [{ label: 'Racines', def: 'roots' as const, value: ROOT[p.traits.rootDepth] }] : []),
    ...(p.traits?.pollination ? [{ label: 'Pollinisation', def: 'pollination' as const, value: POL[p.traits.pollination] }] : []),
    ...(p.traits?.succession ? [{ label: 'Succession', def: 'succession' as const, value: SUCC[p.traits.succession] }] : []),
    ...(p.traits?.native ? [{ label: 'Origine', def: 'origin' as const, value: NAT[p.traits.native] }] : []),
    { label: 'Fiche renseignée', def: 'completeness', value: `${Math.round(completeness(p).score * 100)} %` },
  ];

  return (
    <Screen hero={{ title: p.common, lead: `${p.latin} · ${p.family}` }}>
      <PlantHero plant={p} />
      {fit && cond ? <FitCard fit={fit} stats={fitStats(fit, p, cond, filters)} place={site?.place?.city} /> : <FitLocked />}
      <ToxicityNote plant={p} banner />

      <FactBlock title="Ses besoins" facts={needs} />
      <FactBlock title="Son portrait" facts={portrait} />

      <H>Calendrier</H>
      <SeasonStrip rows={season} current={new Date().getMonth() + 1}>
        <Muted>{planting.method}{planting.note ? `. ${planting.note}` : ''}</Muted>
      </SeasonStrip>

      {CARE.get(p.id) ? <CareSection care={CARE.get(p.id)!} omit={toxReasons(p)} /> : null}

      {ranked.known.length ? (
        <>
          <H>Associations connues</H>
          <LinkBlock
            title="Documentées pour cette plante"
            count={ranked.known.length}
            items={ranked.known.map(({ plant: o, edge: e }) => ({ plant: o, sub: e.mechanism.includes(`(${CONF[e.confidence]})`) ? e.mechanism : `${e.mechanism} (${CONF[e.confidence]})` }))}
          />
        </>
      ) : null}
      {ranked.antagonists.length ? (
        <>
          <H>À éviter</H>
          <Muted>Concurrence, maladies partagées, substances qui gênent la croissance.</Muted>
          {avoidKnown.length ? <LinkBlock tone="bad" title="Déconseillées" count={avoidKnown.length} items={avoidKnown.map(({ plant: o, edge: e }) => ({ plant: o, sub: e.mechanism }))} /> : null}
          {avoidGroups.map(([mechanism, entries]) => {
            const key = `avoid:${mechanism}`;
            const n = shown[key] ?? GROUP_SHOWN;
            return (
              <LinkBlock
                key={key}
                tone="bad"
                info={CAUSES[mechanism]}
                title={mechanism.charAt(0).toUpperCase() + mechanism.slice(1)}
                count={entries.length}
                items={entries.slice(0, n).map(({ plant: o }) => ({ plant: o, sub: o.common !== o.latin ? o.latin : STRATUM_LABEL_FR[o.strata[0]] }))}
                more={entries.length > n ? { label: `Voir ${Math.min(20, entries.length - n)} de plus`, onPress: () => setShown({ ...shown, [key]: n + 20 }) } : undefined}
              />
            );
          })}
        </>
      ) : null}
      {ranked.groups.length ? (
        <>
          <H>Par fonction</H>
          <Muted>{cond ? 'Plantes qui jouent ce rôle, les plus adaptées à votre terrain d’abord.' : 'Plantes qui jouent ce rôle. Localisez votre terrain pour les classer selon vos conditions.'}</Muted>
          {ranked.groups.map((g) => {
            const n = shown[g.mechanism] ?? GROUP_SHOWN;
            return (
              <LinkBlock
                key={g.mechanism}
                title={groupTitle(g.mechanism, g.entries[0].plant)}
                count={g.entries.length}
                items={g.entries.slice(0, n).map(({ plant: o }) => ({ plant: o, sub: o.common !== o.latin ? o.latin : STRATUM_LABEL_FR[o.strata[0]] }))}
                more={g.entries.length > n ? { label: `Voir ${Math.min(20, g.entries.length - n)} de plus`, onPress: () => setShown({ ...shown, [g.mechanism]: n + 20 }) } : undefined}
              />
            );
          })}
        </>
      ) : null}
      <BigButton title="Où acheter" variant="secondary" onPress={() => router.push({ pathname: '/fournisseurs', params: { plant: p.id } })} />
      <BigButton title="Construire une guilde autour" onPress={() => router.push({ pathname: '/pivot', params: { id: p.id } })} />
      {CARE.get(p.id)?.uses.length ? (
        <BigButton title="Jardin de soins autour" variant="secondary" onPress={() => router.push({ pathname: '/pivot', params: { id: p.id, profil: 'soin' } })} />
      ) : null}
      <Muted>Source : {sourceLabel(p.source)}</Muted>
      {p.estimated?.length ? <Muted>Les valeurs « estimées » manquent dans la source : une valeur courante au jardin les remplace en attendant mieux.</Muted> : null}
    </Screen>
  );
}

/** Libellé de la source, avec l'attribution exigée par la licence. */
function sourceLabel(source: string): string {
  if (source === 'permapeople') return 'Permapeople.org, licence CC BY-SA 4.0 (nom français : Wikidata)';
  return source;
}


/** Raisons de risque de la pharmacopée qui reprennent la toxicité de la plante (déjà affichée en haut de la fiche). */
function toxReasons(p: Plant): string[] {
  const t = toxicityInfo(p);
  if (!t) return [];
  return t.level === 'danger' ? [`plante toxique${t.text ? ` (${t.text})` : ''}`] : t.text ? [t.text] : [];
}
