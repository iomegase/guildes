import { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, View } from 'react-native';
import { Text } from '@/components/AppText';
import { ToxicityNote } from '@/components/Toxicity';
import { CareSection } from '@/components/CareSection';
import { CARE } from '@/lib/care';
import { completeness, evaluatePlant, monthNameFr, plantingWindow, rankCompanions, STRATUM_LABEL_FR, type Plant } from '@guildes/engine';
import { BigButton, C, Card, H, Muted, Pill, Screen } from '@/components/ui';
import { PlantHero, PlantThumb } from '@/components/PlantPhoto';
import { PLANT_BY_ID, RELATIONS } from '@/lib/data';
import { siteConditions, useApp } from '@/lib/store';

const LIGHT = { SUN: 'soleil', PART: 'mi-ombre', SHADE: 'ombre' } as const;
const POL = { SELF: 'autofertile', PARTIAL: 'partiellement autofertile', CROSS: 'pollinisateur requis', DIOECIOUS: 'pieds mâle et femelle' } as const;
const ROOT = { SHALLOW: 'superficielles', MEDIUM: 'moyennes', DEEP: 'profondes' } as const;
const SUCC = { PIONEER: 'pionnière', INTERMEDIATE: 'intermédiaire', MATURE: 'forêt mature' } as const;
const NAT = { FR: 'indigène en France', EUROPE: 'européenne', EXOTIC: 'exotique' } as const;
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

  return (
    <Screen hero={{ title: p.common, lead: `${p.latin} · ${p.family}` }}>
      <PlantHero plant={p} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <Pill label="Strate" value={p.strata.map((s) => STRATUM_LABEL_FR[s]).join(', ')} />
        <Pill label={est('phMin') ? 'pH (estimé)' : 'pH'} value={`${p.phMin} – ${p.phMax}`} />
        <Pill label={est('water') ? 'Eau (estimée)' : 'Eau'} value={`${p.water}/5`} />
        <Pill label={est('usdaMin') ? 'Rusticité (estimée)' : 'Rusticité'} value={p.lifecycle === 'PERENNIAL' ? `zone ${p.usdaMin}` : p.lifecycle === 'ANNUAL' ? 'annuelle' : 'bisannuelle'} />
        <Pill label="Taille adulte" value={`${p.height} × ${p.width} m`} />
        <Pill label={est('light') ? 'Lumière (estimée)' : 'Lumière'} value={p.light.map((l) => LIGHT[l]).join(', ')} />
        {p.altMax ? <Pill label="Altitude max" value={`${p.altMax} m`} /> : null}
        {p.traits?.pollination ? <Pill label="Pollinisation" value={POL[p.traits.pollination]} /> : null}
        {p.traits?.rootDepth ? <Pill label="Racines" value={ROOT[p.traits.rootDepth]} /> : null}
        {p.traits?.floweringMonths ? <Pill label="Floraison" value={p.traits.floweringMonths.map((m) => monthNameFr(m).slice(0, 4)).join(' ')} /> : null}
        {p.traits?.succession ? <Pill label="Succession" value={SUCC[p.traits.succession]} /> : null}
        {p.traits?.native ? <Pill label="Origine" value={NAT[p.traits.native]} /> : null}
        <Pill label="Fiabilité de la fiche" value={`${Math.round(completeness(p).score * 100)} %`} />
      </View>
      <Muted>
        Plantation : {plantingWindow(p, { altitude: site?.altitude, usdaZone: site?.usdaZone }).months.map(monthNameFr).join(', ')}
      </Muted>
      <ToxicityNote plant={p} />
      {fit ? (
        <Card style={{ borderColor: fit.status === 'ok' ? C.ok : fit.status === 'warning' ? C.warn : C.bad }}>
          <Text style={{ fontWeight: '800' }}>Sur votre terrain : {fit.status === 'excluded' ? 'non adaptée' : `${fit.score}/100`}</Text>
          {fit.reasons.map((r) => (
            <Text key={r.code}>• {r.message}</Text>
          ))}
        </Card>
      ) : null}
      {CARE.get(p.id) ? <CareSection care={CARE.get(p.id)!} /> : null}

      {ranked.known.length ? (
        <>
          <H>Associations connues ({ranked.known.length})</H>
          <Muted>Documentées pour cette plante précise.</Muted>
          <View>
            {ranked.known.map(({ plant: o, edge: e }) => (
              <PlantLink key={o.id} plant={o}>
                <Text style={link}>{o.common}</Text>
                <Text style={{ color: C.muted }}>
                  {e.mechanism.includes(`(${CONF[e.confidence]})`) ? e.mechanism : `${e.mechanism} (${CONF[e.confidence]})`}
                </Text>
              </PlantLink>
            ))}
          </View>
        </>
      ) : null}
      {ranked.antagonists.length ? (
        <>
          <H>À éviter ({ranked.antagonists.length})</H>
          <Muted>Associations déconseillées : concurrence, maladies partagées, substances qui gênent la croissance.</Muted>
          <View>
            {avoidKnown.map(({ plant: o, edge: e }) => (
              <PlantLink key={o.id} plant={o}>
                <Text style={[link, { color: C.bad, textDecorationColor: C.bad }]}>{o.common}</Text>
                <Text style={{ color: C.bad }}>{e.mechanism}</Text>
              </PlantLink>
            ))}
          </View>
          {avoidGroups.map(([mechanism, entries]) => {
            const key = `avoid:${mechanism}`;
            const n = shown[key] ?? GROUP_SHOWN;
            return (
              <View key={key} style={{ gap: 2 }}>
                <Text style={{ fontWeight: '800', fontSize: 17, color: C.bad }}>
                  {mechanism.charAt(0).toUpperCase() + mechanism.slice(1)} <Text style={{ color: C.muted, fontWeight: '500' }}>· {entries.length.toLocaleString('fr-FR')}</Text>
                </Text>
                {entries.slice(0, n).map(({ plant: o }) => (
                  <PlantLink key={o.id} plant={o}>
                    <Text style={[link, { color: C.bad, textDecorationColor: C.bad }]}>{o.common}</Text>
                    <Text style={{ color: C.muted }}>{o.common !== o.latin ? o.latin : STRATUM_LABEL_FR[o.strata[0]]}</Text>
                  </PlantLink>
                ))}
                {entries.length > n ? (
                  <Pressable onPress={() => setShown({ ...shown, [key]: n + 20 })} accessibilityRole="button" style={{ paddingVertical: 8 }}>
                    <Text style={{ fontWeight: '700', fontSize: 15 }}>Voir {Math.min(20, entries.length - n)} de plus</Text>
                  </Pressable>
                ) : null}
              </View>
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
              <View key={g.mechanism} style={{ gap: 2 }}>
                <Text style={{ fontWeight: '800', fontSize: 17 }}>
                  {groupTitle(g.mechanism, g.entries[0].plant)} <Text style={{ color: C.muted, fontWeight: '500' }}>· {g.entries.length.toLocaleString('fr-FR')}</Text>
                </Text>
                {g.entries.slice(0, n).map(({ plant: o }) => (
                  <PlantLink key={o.id} plant={o}>
                    <Text style={link}>{o.common}</Text>
                    <Text style={{ color: C.muted }}>{o.common !== o.latin ? o.latin : STRATUM_LABEL_FR[o.strata[0]]}</Text>
                  </PlantLink>
                ))}
                {g.entries.length > n ? (
                  <Pressable onPress={() => setShown({ ...shown, [g.mechanism]: n + 20 })} accessibilityRole="button" style={{ paddingVertical: 8 }}>
                    <Text style={{ fontWeight: '700', fontSize: 15 }}>Voir {Math.min(20, g.entries.length - n)} de plus</Text>
                  </Pressable>
                ) : null}
              </View>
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

const link = { fontWeight: '700' as const, fontSize: 16, textDecorationLine: 'underline' as const };

/** Ligne cliquable (vignette + nom + raison) qui ouvre la fiche d'une autre plante. */
function PlantLink({ plant, children }: { plant: Plant; children: React.ReactNode }) {
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/plante/[id]', params: { id: plant.id } })}
      accessibilityRole="link"
      accessibilityLabel={`Fiche : ${plant.common}`}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 6, opacity: pressed ? 0.5 : 1 })}
    >
      <PlantThumb plant={plant} size={44} />
      <View style={{ flex: 1 }}>{children}</View>
    </Pressable>
  );
}
