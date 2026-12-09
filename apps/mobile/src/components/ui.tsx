import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View, type ViewStyle } from 'react-native';
import { STRATUM_LABEL_FR, type MatchResult, type Plant } from '@guildes/engine';
import { PlantThumb } from './PlantPhoto';
import { C } from './theme';

export { C };

export function Screen({ children, scroll = true }: { children: ReactNode; scroll?: boolean }) {
  if (!scroll) return <View style={s.screen}>{children}</View>;
  return (
    <ScrollView style={s.screen} contentContainerStyle={{ padding: 16, paddingBottom: 48, gap: 12 }}>
      {children}
    </ScrollView>
  );
}

export function BigButton({ title, onPress, variant = 'primary', disabled, style }: { title: string; onPress: () => void; variant?: 'primary' | 'secondary'; disabled?: boolean; style?: ViewStyle }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [s.btn, variant === 'secondary' && s.btnSecondary, (pressed || disabled) && { opacity: 0.6 }, style]}
    >
      <Text style={[s.btnText, variant === 'secondary' && { color: C.primary }]}>{title}</Text>
    </Pressable>
  );
}

export function Chip({ label, active, onPress }: { label: string; active?: boolean; onPress?: () => void }) {
  return (
    <Pressable onPress={onPress} style={[s.chip, active && { backgroundColor: C.primary }]}>
      <Text style={[s.chipText, active && { color: C.primaryText }]}>{label}</Text>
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
  return (
    // Toute la ligne est touchable (pas seulement le petit interrupteur) ; l'interrupteur ne reçoit pas le toucher
    // lui-même, sinon le même appui le basculerait deux fois.
    <Pressable style={s.toggle} onPress={() => onChange(!value)} accessibilityRole="switch" accessibilityState={{ checked: value }} accessibilityLabel={label}>
      <Text style={[s.toggleLabel, { flex: 1 }]}>{label}</Text>
      <View pointerEvents="none">
        <Switch value={value} trackColor={{ true: C.primary }} />
      </View>
    </Pressable>
  );
}

export function Pill({ label, value }: { label: string; value: string }) {
  return (
    <View style={s.pill}>
      <Text style={s.pillLabel}>{label}</Text>
      <Text style={s.pillValue}>{value}</Text>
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
  screen: { flex: 1, backgroundColor: C.bg },
  btn: { minHeight: 56, borderRadius: 14, backgroundColor: C.primary, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  btnSecondary: { backgroundColor: 'transparent', borderWidth: 2, borderColor: C.primary },
  btnText: { color: C.primaryText, fontSize: 18, fontWeight: '700' },
  chip: { minHeight: 40, paddingHorizontal: 14, borderRadius: 20, backgroundColor: C.chip, justifyContent: 'center' },
  chipText: { color: C.text, fontSize: 15, fontWeight: '600' },
  card: { backgroundColor: C.card, borderRadius: 16, padding: 14, borderWidth: 1, borderColor: C.border, gap: 8 },
  h: { fontSize: 20, fontWeight: '800', color: C.text },
  muted: { fontSize: 14, color: C.muted },
  toggle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 48 },
  toggleLabel: { fontSize: 16, color: C.text },
  pill: { backgroundColor: C.card, borderRadius: 12, paddingVertical: 8, paddingHorizontal: 12, borderWidth: 1, borderColor: C.border },
  pillLabel: { fontSize: 12, color: C.muted },
  pillValue: { fontSize: 16, fontWeight: '700', color: C.text },
  badge: { minWidth: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  badgeText: { color: '#fff', fontWeight: '800', fontSize: 16 },
  plantLine: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, minHeight: 56 },
  plantName: { fontSize: 17, fontWeight: '700', color: C.text },
  latin: { fontSize: 13, fontStyle: 'italic', color: C.muted },
  sub: { fontSize: 13, color: C.text, marginTop: 2 },
});
