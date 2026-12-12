import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import type { MatchResult, Plant } from '@guildes/engine';
import { Text } from './AppText';
import { PlantThumb } from './PlantPhoto';
import { useSection } from './section';
import { F, HOME } from './theme';
import { C, H } from './ui';
import { fitVerdict, type FitStat, type StatState } from '@/lib/fit-stats';
import { STAT_DEFINITION, type Definition, type DefinitionKey } from '@/lib/definitions';
import { InfoLabel } from './Definition';

/* ------------------------------------------------------------------ Score « Sur votre terrain » */

const STATE: Record<StatState, { label: string; color: string }> = {
  ok: { label: 'Conforme', color: C.ok },
  edge: { label: 'En limite', color: C.warn },
  out: { label: 'Hors plage', color: C.bad },
  na: { label: 'Non évalué', color: HOME.muted },
};

/** Score du terrain : note sur 100 et tableau comparant, critère par critère, le besoin de la plante et la valeur du terrain. */
export function FitCard({ fit, stats, place }: { fit: MatchResult; stats: FitStat[]; place?: string }) {
  const tone = fit.status === 'ok' ? C.ok : fit.status === 'warning' ? C.warn : C.bad;
  const score = fit.status === 'excluded' ? 0 : fit.score;
  const infos = fit.reasons.filter((x) => x.severity === 'info' && x.code !== 'TOXIC');
  const notes = stats.filter((x) => x.message);
  return (
    <View style={fc.box} accessibilityLabel={`Sur votre terrain : ${score} sur 100, ${fitVerdict(fit).toLowerCase()}`}>
      <View style={fc.head}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={fc.title}>Sur votre terrain</Text>
          {place ? <Text style={fc.place}>{place}</Text> : null}
        </View>
        <Text style={fc.score}>
          {score}
          <Text style={fc.outOf}> / 100</Text>
        </Text>
      </View>
      <View style={fc.track}>
        <View style={[fc.fill, { width: `${score}%`, backgroundColor: tone }]} />
      </View>
      <Text style={[fc.verdict, { color: tone }]}>{fitVerdict(fit)}</Text>

      <View>
        <View style={[fc.tr, fc.th]}>
          <Text style={[fc.c1, fc.thText]}>Critère</Text>
          <Text style={[fc.c2, fc.thText]}>Besoin</Text>
          <Text style={[fc.c2, fc.thText]}>Terrain</Text>
          <Text style={[fc.c3, fc.thText]}>État</Text>
        </View>
        {stats.map((st) => (
          <View key={st.key} style={[fc.tr, fc.sep]}>
            <View style={fc.c1}>
              <InfoLabel k={STAT_DEFINITION[st.key]} label={st.label} style={[fc.td, { fontFamily: F.semibold }]} />
            </View>
            <Text style={[fc.c2, fc.td]}>{st.need}</Text>
            <Text style={[fc.c2, fc.td]}>{st.site}</Text>
            <View style={[fc.c3, fc.state]}>
              <View style={[fc.dot, { backgroundColor: STATE[st.state].color }]} />
              <Text style={[fc.td, { color: st.state === 'na' ? HOME.muted : HOME.ink }]}>{STATE[st.state].label}</Text>
            </View>
          </View>
        ))}
      </View>

      {notes.length || infos.length ? (
        <View style={{ gap: 3 }}>
          {notes.map((x) => (
            <Text key={x.key} style={fc.note}>
              {x.label} : {x.message}
            </Text>
          ))}
          {infos.map((x) => (
            <Text key={x.code} style={fc.note}>
              {x.message}
            </Text>
          ))}
        </View>
      ) : null}
      <Text style={fc.method}>
        Méthode : 100 points, moins une pénalité par critère en limite (10 à 30 points) ; une valeur hors plage exclut la plante. Eau : indice de 1 à 5
        calculé d’après les pluies du terrain.
      </Text>
    </View>
  );
}

/** Sans terrain : le score ne peut pas être calculé. */
export function FitLocked() {
  const { bg } = useSection();
  return (
    <View style={fc.box}>
      <Text style={fc.title}>Sur votre terrain</Text>
      <Text style={fc.note}>Score non calculé : aucun terrain n’est enregistré. Il compare les besoins de la plante au sol, au climat, à l’altitude, à l’eau et à la lumière de votre parcelle.</Text>
      <Pressable onPress={() => router.push('/localiser')} accessibilityRole="button" style={{ paddingVertical: 4 }}>
        <Text style={[fc.link, { color: bg }]}>Localiser mon terrain ›</Text>
      </Pressable>
    </View>
  );
}

const fc = StyleSheet.create({
  box: { backgroundColor: HOME.cardBg, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 14, gap: 10 },
  head: { flexDirection: 'row', alignItems: 'flex-end', gap: 12 },
  title: { fontFamily: F.bold, fontSize: 16, color: HOME.ink },
  place: { fontFamily: F.medium, fontSize: 13, color: HOME.muted },
  score: { fontFamily: F.bold, fontSize: 30, lineHeight: 34, color: HOME.ink },
  outOf: { fontFamily: F.medium, fontSize: 14, color: HOME.muted },
  track: { height: 6, borderRadius: 3, backgroundColor: '#E2E4E1', overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3 },
  verdict: { fontFamily: F.bold, fontSize: 14 },
  tr: { flexDirection: 'row', alignItems: 'center', paddingVertical: 7, gap: 6 },
  th: { paddingTop: 2 },
  thText: { fontFamily: F.semibold, fontSize: 11.5, color: HOME.muted },
  sep: { borderTopWidth: 1, borderTopColor: '#E2E4E1' },
  c1: { flex: 1.15 },
  c2: { flex: 1 },
  c3: { flex: 1.1 },
  td: { fontFamily: F.medium, fontSize: 13, lineHeight: 17, color: HOME.ink },
  state: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  note: { fontFamily: F.medium, fontSize: 13.5, lineHeight: 19, color: HOME.ink },
  method: { fontFamily: F.medium, fontSize: 11.5, lineHeight: 16, color: HOME.muted },
  link: { fontFamily: F.bold, fontSize: 14 },
});

/* ------------------------------------------------------------------ Calendrier linéaire */

const MONTHS = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];

export interface SeasonRow {
  label: string;
  months: number[];
  color: string;
}

/** Douze mois en ligne : une bande colorée par activité (plantation, floraison, récolte), le mois en cours repéré. */
export function SeasonStrip({ rows, current, children }: { rows: SeasonRow[]; current: number; children?: ReactNode }) {
  return (
    <View style={cal.box}>
      <View style={cal.row}>
        <View style={cal.label} />
        {MONTHS.map((m, i) => (
          <Text key={i} style={[cal.head, i + 1 === current && cal.headNow]}>
            {m}
          </Text>
        ))}
      </View>
      {rows.map((r) => {
        const on = new Set(r.months);
        return (
          <View key={r.label} style={cal.row} accessibilityLabel={`${r.label} : ${r.months.length} mois`}>
            <Text style={cal.label} numberOfLines={1}>
              {r.label}
            </Text>
            {MONTHS.map((_, i) => {
              const m = i + 1;
              const has = on.has(m);
              const prev = on.has(m === 1 ? 12 : m - 1) && m !== 1;
              const next = on.has(m === 12 ? 1 : m + 1) && m !== 12;
              return (
                <View key={i} style={cal.cell}>
                  <View
                    style={[
                      cal.fill,
                      has && { backgroundColor: r.color },
                      has && prev && { borderTopLeftRadius: 0, borderBottomLeftRadius: 0, marginLeft: -1 },
                      has && next && { borderTopRightRadius: 0, borderBottomRightRadius: 0, marginRight: -1 },
                    ]}
                  />
                </View>
              );
            })}
          </View>
        );
      })}
      {children}
    </View>
  );
}

const cal = StyleSheet.create({
  box: { backgroundColor: HOME.cardBg, borderRadius: 16, padding: 12, gap: 6 },
  row: { flexDirection: 'row', alignItems: 'center' },
  label: { width: 76, fontFamily: F.semibold, fontSize: 12.5, color: HOME.ink },
  head: { flex: 1, textAlign: 'center', fontFamily: F.semibold, fontSize: 11.5, color: HOME.muted },
  headNow: { color: HOME.ink, fontFamily: F.bold, textDecorationLine: 'underline' },
  cell: { flex: 1, height: 18, justifyContent: 'center', paddingHorizontal: 1 },
  fill: { height: 12, borderRadius: 6, backgroundColor: '#E2E4E1' },
});

/* ------------------------------------------------------------------ Blocs d'informations */

export interface Fact {
  label: string;
  /** Définition ouverte en touchant le libellé. */
  def?: DefinitionKey;
  value: string;
  estimated?: boolean;
}

/** Titre de section (hors carte, comme « Calendrier ») puis grille de deux colonnes : libellé discret au-dessus, valeur en gras. */
export function FactBlock({ title, facts }: { title: string; facts: Fact[] }) {
  return (
    <>
      <H>{title}</H>
      <View style={fb.box}>
        <View style={fb.grid}>
          {facts.map((f) => (
            <View key={f.label} style={fb.cell}>
              {f.def ? (
                <InfoLabel k={f.def} label={f.estimated ? `${f.label} · estimé` : f.label} style={fb.label} />
              ) : (
                <Text style={fb.label}>
                  {f.label}
                  {f.estimated ? <Text style={fb.est}> · estimé</Text> : null}
                </Text>
              )}
              <Text style={fb.value}>{f.value}</Text>
            </View>
          ))}
        </View>
      </View>
    </>
  );
}

const fb = StyleSheet.create({
  box: { backgroundColor: HOME.cardBg, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 12, gap: 8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 12 },
  cell: { width: '50%', paddingRight: 10, gap: 2 },
  label: { fontFamily: F.semibold, fontSize: 12.5, color: HOME.muted },
  est: { fontFamily: F.medium, fontStyle: 'italic' },
  value: { fontFamily: F.bold, fontSize: 15, lineHeight: 20, color: HOME.ink },
});

/* ------------------------------------------------------------------ Listes de plantes liées */

/** Bloc de plantes liées (associations, à éviter) : une ligne par plante, vignette, nom, raison. */
export function LinkBlock({
  title,
  count,
  tone,
  items,
  more,
  info,
}: {
  title: string;
  /** Explication ouverte en touchant le titre. */
  info?: Definition;
  count?: number;
  tone?: 'bad';
  items: { plant: Plant; sub: string }[];
  more?: { label: string; onPress: () => void };
}) {
  const { bg } = useSection();
  const ink = tone === 'bad' ? C.bad : HOME.ink;
  return (
    <View style={[lb.box, tone === 'bad' && { borderLeftWidth: 4, borderLeftColor: C.bad }]}>
      {info ? (
        <InfoLabel def={info} label={count != null ? `${title} · ${count.toLocaleString('fr-FR')}` : title} style={[lb.title, { color: ink }]} />
      ) : (
        <Text style={[lb.title, { color: ink }]}>
          {title}
          {count != null ? <Text style={lb.count}> · {count.toLocaleString('fr-FR')}</Text> : null}
        </Text>
      )}
      {items.map(({ plant, sub }, i) => (
        <Pressable
          key={plant.id}
          onPress={() => router.push({ pathname: '/plante/[id]', params: { id: plant.id } })}
          accessibilityRole="link"
          accessibilityLabel={`Fiche : ${plant.common}`}
          style={({ pressed }) => [lb.row, i > 0 && lb.sep, pressed && { opacity: 0.6 }]}
        >
          <PlantThumb plant={plant} size={40} />
          <View style={{ flex: 1 }}>
            <Text style={[lb.name, { color: ink }]} numberOfLines={1}>
              {plant.common}
            </Text>
            <Text style={lb.sub} numberOfLines={2}>
              {sub}
            </Text>
          </View>
          <Text style={[lb.chev, { color: tone === 'bad' ? C.bad : bg }]}>›</Text>
        </Pressable>
      ))}
      {more ? (
        <Pressable onPress={more.onPress} accessibilityRole="button" style={[lb.more, lb.sep]}>
          <Text style={[lb.moreText, { color: tone === 'bad' ? C.bad : bg }]}>{more.label}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const lb = StyleSheet.create({
  box: { backgroundColor: HOME.cardBg, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 10 },
  title: { fontFamily: F.bold, fontSize: 15, marginBottom: 4 },
  count: { fontFamily: F.medium, color: HOME.muted },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  sep: { borderTopWidth: 1, borderTopColor: '#E2E4E1' },
  name: { fontFamily: F.bold, fontSize: 15 },
  sub: { fontFamily: F.medium, fontSize: 13, lineHeight: 18, color: HOME.muted },
  chev: { fontFamily: F.bold, fontSize: 22, paddingHorizontal: 4 },
  more: { paddingVertical: 10 },
  moreText: { fontFamily: F.bold, fontSize: 14 },
});
