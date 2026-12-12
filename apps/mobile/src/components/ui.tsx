import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, View, type ViewStyle } from 'react-native';
import { STRATUM_LABEL_FR, type MatchResult, type Plant } from '@guildes/engine';
import { Text } from './AppText';
import { PlantThumb } from './PlantPhoto';
import { useSection, type SectionInfo } from './section';
import { C, F, HOME, SHADOW } from './theme';

export { C };

type Hero = NonNullable<SectionInfo['hero']>;

/**
 * Écran standard : bloc couleur de la section (titre en deux graisses, introduction), puis le contenu.
 * hero : remplace celui de la section (titre dynamique : nom de la plante, de la guilde…) ; null : pas de bloc.
 */
export function Screen({ children, scroll = true, hero }: { children: ReactNode; scroll?: boolean; hero?: Hero | null }) {
  const section = useSection();
  const h = hero === undefined ? section.hero : hero;
  if (!scroll) return <View style={s.screen}>{children}</View>;
  return (
    <ScrollView style={s.screen} contentContainerStyle={{ paddingBottom: 48 }}>
      {h ? <PageHero {...h} /> : null}
      <View style={{ padding: 20, paddingTop: h ? 22 : 16, gap: 12 }}>{children}</View>
    </ScrollView>
  );
}

/** Bloc couleur sous l'en-tête, coin bas-gauche arrondi comme l'accueil. */
export function PageHero({ title, light, lead, children }: Hero & { children?: ReactNode }) {
  const { bg, text } = useSection();
  return (
    <View style={[s.hero, { backgroundColor: bg }]}>
      <Text style={[s.heroTitle, { color: text }]} accessibilityRole="header">
        {title}
        {light ? <Text style={{ fontFamily: F.regular }}> {light}</Text> : null}
      </Text>
      {lead ? <Text style={[s.heroLead, { color: text, opacity: 0.88 }]}>{lead}</Text> : null}
      {children}
    </View>
  );
}

export function BigButton({ title, onPress, variant = 'primary', disabled, style }: { title: string; onPress: () => void; variant?: 'primary' | 'secondary'; disabled?: boolean; style?: ViewStyle }) {
  const { bg, text } = useSection();
  const primary = variant === 'primary';
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [s.btn, primary ? { backgroundColor: bg } : s.btnSecondary, (pressed || disabled) && { opacity: 0.6 }, style]}
    >
      <Text style={[s.btnText, { color: primary ? text : HOME.ink }]}>{title}</Text>
    </Pressable>
  );
}

/** Bouton compact d'action dans une liste : contour et texte à la couleur de la section, lisible sur une carte grise. */
export function SmallButton({ title, onPress }: { title: string; onPress: () => void }) {
  const { bg } = useSection();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [s.smallBtn, { borderColor: bg }, pressed && { backgroundColor: bg + '22' }]}
    >
      <Text style={[s.smallBtnText, { color: bg }]}>{title}</Text>
    </Pressable>
  );
}

/** onCard : posé sur une carte grise, le bouton passe en blanc pour rester visible. */
export function Chip({ label, active, onPress, onCard }: { label: string; active?: boolean; onPress?: () => void; onCard?: boolean }) {
  const { bg, text } = useSection();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: !!active }}
      // Puce plus compacte : la zone touchable reste d'au moins 44 px de haut.
      hitSlop={6}
      style={[s.chip, onCard && { backgroundColor: '#FFFFFF' }, active && { backgroundColor: bg }]}
    >
      <Text style={[s.chipText, active && { color: text }]}>{label}</Text>
    </Pressable>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[s.card, style]}>{children}</View>;
}

export function H({ children }: { children: ReactNode }) {
  return <Text style={s.h}>{children}</Text>;
}

export function Muted({ children }: { children: ReactNode }) {
  return <Text style={s.muted}>{children}</Text>;
}

export function ToggleRow({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  const { bg } = useSection();
  return (
    // Toute la ligne est touchable (pas seulement le petit interrupteur) ; l'interrupteur ne reçoit pas le toucher
    // lui-même, sinon le même appui le basculerait deux fois.
    <Pressable style={s.toggle} onPress={() => onChange(!value)} accessibilityRole="switch" accessibilityState={{ checked: value }} accessibilityLabel={label}>
      <Text style={[s.toggleLabel, { flex: 1 }]}>{label}</Text>
      <View pointerEvents="none">
        <Switch value={value} trackColor={{ true: bg }} />
      </View>
    </Pressable>
  );
}

/** Tuile de chiffre, comme celles de l'accueil (altitude, zone…). */
export function Pill({ label, value }: { label: string; value: string }) {
  return (
    <View style={s.pill}>
      <Text style={s.pillValue}>{value}</Text>
      <Text style={s.pillLabel}>{label}</Text>
    </View>
  );
}

export function ScoreBadge({ r }: { r: Pick<MatchResult, 'status' | 'score'> }) {
  const color = r.status === 'ok' ? C.ok : r.status === 'warning' ? C.warn : C.bad;
  return (
    <View style={[s.badge, { backgroundColor: color }]}>
      <Text style={s.badgeText}>{r.status === 'excluded' ? '✕' : r.score}</Text>
    </View>
  );
}

export function PlantLine({ plant, right, sub, onPress }: { plant: Plant; right?: ReactNode; sub?: string; onPress?: () => void }) {
  return (
    <Pressable onPress={onPress} style={s.plantLine}>
      <PlantThumb plant={plant} />
      <View style={{ flex: 1 }}>
        <Text style={s.plantName}>{plant.common}</Text>
        <Text style={s.latin}>
          {plant.latin} · {STRATUM_LABEL_FR[plant.strata[0]]}
        </Text>
        {sub ? <Text style={s.sub}>{sub}</Text> : null}
      </View>
      {right}
    </Pressable>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#FFFFFF' },
  hero: { borderBottomLeftRadius: 40, paddingHorizontal: 24, paddingTop: 8, paddingBottom: 26, gap: 10 },
  heroTitle: { fontFamily: F.bold, fontSize: 34, lineHeight: 38, letterSpacing: -0.5 },
  heroLead: { fontFamily: F.medium, fontSize: 15, lineHeight: 22, maxWidth: 520 },
  btn: { minHeight: 56, borderRadius: 18, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  btnSecondary: { backgroundColor: HOME.cardBg },
  smallBtn: { minHeight: 40, borderRadius: 20, borderWidth: 2, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff' },
  smallBtnText: { fontFamily: F.bold, fontSize: 14 },
  btnText: { fontFamily: F.bold, fontSize: 17 },
  chip: { minHeight: 32, paddingHorizontal: 11, borderRadius: 10, backgroundColor: HOME.cardBg, justifyContent: 'center' },
  chipText: { fontFamily: F.semibold, fontSize: 13.5, color: HOME.ink },
  card: { backgroundColor: HOME.cardBg, borderRadius: 20, padding: 16, gap: 8, ...SHADOW.card },
  h: { fontFamily: F.bold, fontSize: 20, color: HOME.ink },
  muted: { fontFamily: F.medium, fontSize: 14, lineHeight: 20, color: HOME.muted },
  toggle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 48 },
  toggleLabel: { fontFamily: F.medium, fontSize: 16, color: HOME.ink },
  pill: { backgroundColor: '#FFFFFF', borderRadius: 18, paddingVertical: 10, paddingHorizontal: 14, alignItems: 'center', gap: 2, ...SHADOW.tile },
  pillLabel: { fontFamily: F.medium, fontSize: 12, color: HOME.muted },
  pillValue: { fontFamily: F.bold, fontSize: 17, color: HOME.ink },
  badge: { minWidth: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  badgeText: { color: '#fff', fontFamily: F.bold, fontSize: 16 },
  plantLine: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, minHeight: 56 },
  plantName: { fontFamily: F.bold, fontSize: 17, color: HOME.ink },
  latin: { fontFamily: F.regular, fontSize: 13, fontStyle: 'italic', color: HOME.muted },
  sub: { fontFamily: F.medium, fontSize: 13, color: HOME.ink, marginTop: 2 },
});
