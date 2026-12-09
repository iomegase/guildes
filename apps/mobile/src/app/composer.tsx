import { useMemo, useRef, useState } from 'react';
import { PanResponder, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Text } from '@/components/AppText';
import Svg, { Circle, Line } from 'react-native-svg';
import { router, useLocalSearchParams } from 'expo-router';
import { STRATUM_LABEL_FR, suggestNext, type Stratum } from '@guildes/engine';
import { FN_LABEL } from '@/components/FilterPanel';
import { PlantThumb } from '@/components/PlantPhoto';
import { BigButton, C, Card, H, Muted, PlantLine, Screen, SmallButton } from '@/components/ui';
import { plantRole, summarizeGuild } from '@/lib/guild-summary';
import { ToxicityNote, ToxicTag } from '@/components/Toxicity';
import { PLANT_BY_ID, PLANTS, RELATIONS } from '@/lib/data';
import { pushGuild } from '@/lib/supabase';
import { useApp, type SavedGuild } from '@/lib/store';

const STRATUM_COLOR: Record<Stratum, string> = {
  CANOPY: '#1E5631',
  SUBCANOPY: '#4C9A2A',
  SHRUB: '#76B947',
  CLIMBER: '#8E44AD',
  HERBACEOUS: '#E1B12C',
  GROUNDCOVER: '#A3CB38',
  RHIZOSPHERE: '#8D6E63',
};

export default function Composer() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { guilds, saveGuild, filters, categories } = useApp();
  const guild = guilds.find((g) => g.id === id);
  const { width } = useWindowDimensions();
  const [selected, setSelected] = useState<string>();
  const [syncMsg, setSyncMsg] = useState<string>();

  // Largeur utile de l'écran (marges de 20 px), plafonnée sur grand écran.
  const size = Math.min(width - 40, 520);
  const radiusM = guild ? Math.sqrt(guild.areaM2 / Math.PI) : 5;
  const scale = size / 2 / (radiusM + 1);
  const ids = guild?.members.map((m) => m.plantId) ?? [];

  const suggestions = useMemo(
    () => (guild ? suggestNext({ plants: PLANTS, index: RELATIONS, site: guild.site, filters, categories, areaM2: guild.areaM2 }, ids, 8) : []),
    [guild, filters, categories],
  );
  const conflicts = useMemo(() => {
    const out: string[] = [];
    for (let i = 0; i < ids.length; i++)
      for (let j = i + 1; j < ids.length; j++) {
        const e = RELATIONS.get(ids[i], ids[j]);
        if (e?.type === 'ANTAGONIST') out.push(`${PLANT_BY_ID.get(ids[i])?.common} ✕ ${PLANT_BY_ID.get(ids[j])?.common} : ${e.mechanism}`);
      }
    return out;
  }, [guild]);

  const sum = useMemo(() => summarizeGuild(ids, guild?.areaM2), [guild]);
  // Plantes rangées par strate, de la canopée aux racines (ordre du résumé).
  const byStratum = useMemo(() => {
    const out: { stratum: Stratum; plants: typeof sum.proposal.members }[] = [];
    for (const m of sum.proposal.members) {
      const s0 = m.plant.strata[0];
      const last = out[out.length - 1];
      if (last?.stratum === s0) last.plants.push(m);
      else out.push({ stratum: s0, plants: [m] });
    }
    return out;
  }, [sum]);

  if (!guild) return <Screen><Muted>Guilde introuvable.</Muted></Screen>;

  const update = (patch: Partial<SavedGuild>) => saveGuild({ ...guild, ...patch, updatedAt: new Date().toISOString() });
  const move = (plantId: string, x: number, y: number) =>
    update({ members: guild.members.map((m) => (m.plantId === plantId ? { ...m, x: round(x), y: round(y) } : m)) });
  const add = (plantId: string) => update({ members: [...guild.members, { plantId, x: round((Math.random() - 0.5) * radiusM), y: round((Math.random() - 0.5) * radiusM) }] });
  const remove = (plantId: string) => {
    update({ members: guild.members.filter((m) => m.plantId !== plantId) });
    setSelected(undefined);
  };

  return (
    <Screen hero={{ title: guild.name, lead: `${guild.members.length} plantes sur environ ${Math.round(guild.areaM2)} m².` }}>
      <Card>
        <View style={styles.stats}>
          <Stat value={`${sum.strata}/7`} label="strates" />
          <Stat value={String(sum.positives)} label="associations positives" />
          <Stat value={sum.kg ? `${sum.kg} kg` : '–'} label="par an à 10 ans" />
        </View>
        {sum.estimatedKg ? <Muted>Dont {sum.estimatedKg} kg de rendements estimés.</Muted> : null}
        {sum.proposal.warnings
          .filter((w) => w.startsWith('Plante'))
          .map((w) => (
            <Text key={w} style={styles.toxic}>
              ⚠ {w}
            </Text>
          ))}
        {sum.proposal.missingFunctions.length ? (
          <Text style={styles.missing}>Fonctions absentes : {sum.proposal.missingFunctions.map((f) => FN_LABEL[f]).join(', ')}</Text>
        ) : (
          <Muted>Toutes les fonctions clés sont présentes.</Muted>
        )}
      </Card>

      <H>Plan</H>
      <Muted>Glissez les plantes pour les placer ; touchez-en une pour la retrouver dans la liste. Cercle = emprise adulte.</Muted>

      <View style={{ width: size, height: size, alignSelf: 'center', marginBottom: 28 }}>
        <Svg width={size} height={size}>
          <Circle cx={size / 2} cy={size / 2} r={radiusM * scale} fill="#EDE6D3" stroke={C.border} />
          <Line x1={size / 2} y1={0} x2={size / 2} y2={size} stroke={C.border} strokeDasharray="4 4" />
          <Line x1={0} y1={size / 2} x2={size} y2={size / 2} stroke={C.border} strokeDasharray="4 4" />
          {guild.members.map((m) => {
            const p = PLANT_BY_ID.get(m.plantId);
            if (!p) return null;
            return (
              <Circle
                key={m.plantId}
                cx={size / 2 + m.x * scale}
                cy={size / 2 - m.y * scale}
                r={Math.max(6, (p.width / 2) * scale)}
                fill={STRATUM_COLOR[p.strata[0]]}
                fillOpacity={p.strata[0] === 'CANOPY' ? 0.25 : 0.4}
                stroke={selected === m.plantId ? C.bad : STRATUM_COLOR[p.strata[0]]}
                strokeWidth={selected === m.plantId ? 3 : 1}
              />
            );
          })}
        </Svg>
        {guild.members.map((m) => (
          <DraggableDot
            key={m.plantId}
            label={PLANT_BY_ID.get(m.plantId)?.common ?? m.plantId}
            x={size / 2 + m.x * scale}
            y={size / 2 - m.y * scale}
            color={STRATUM_COLOR[PLANT_BY_ID.get(m.plantId)?.strata[0] ?? 'SHRUB']}
            selected={selected === m.plantId}
            onTap={() => setSelected(selected === m.plantId ? undefined : m.plantId)}
            onDrop={(px, py) => move(m.plantId, (px - size / 2) / scale, (size / 2 - py) / scale)}
          />
        ))}
      </View>

      <H>Plantes de la guilde</H>
      {byStratum.map(({ stratum, plants }) => (
        <View key={stratum} style={{ gap: 2 }}>
          <View style={styles.stratumHead}>
            <View style={[styles.stratumDot, { backgroundColor: STRATUM_COLOR[stratum] }]} />
            <Text style={styles.stratumLabel}>{STRATUM_LABEL_FR[stratum]}</Text>
          </View>
          {plants.map((m) => {
            const on = selected === m.plant.id;
            const pos = m.partners.filter((p) => p.positive);
            return (
              <View key={m.plant.id} style={[styles.member, on && styles.memberOn]}>
                <Pressable
                  onPress={() => setSelected(on ? undefined : m.plant.id)}
                  style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={`${m.plant.common}, ${on ? 'sélectionnée' : 'toucher pour la montrer sur le plan'}`}
                >
                  <PlantThumb plant={m.plant} size={48} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.memberName}>
                      {m.plant.common}
                      <ToxicTag plant={m.plant} />
                    </Text>
                    <Text style={styles.role}>{plantRole(m.plant) || m.plant.latin}</Text>
                    {pos.length ? (
                      <Text style={styles.role} numberOfLines={on ? undefined : 1}>
                        ↔ {pos.map((p) => p.common).join(', ')}
                      </Text>
                    ) : null}
                  </View>
                </Pressable>
                {on ? (
                  <View style={{ marginTop: 6, marginLeft: 60 }}>
                    <ToxicityNote plant={m.plant} />
                  </View>
                ) : null}
                {on ? (
                  <View style={{ flexDirection: 'row', gap: 8, marginTop: 8, marginLeft: 60 }}>
                    <SmallButton title="Voir la fiche" onPress={() => router.push({ pathname: '/plante/[id]', params: { id: m.plant.id } })} />
                    <Pressable onPress={() => remove(m.plant.id)} style={styles.removeBtn} accessibilityRole="button">
                      <Text style={styles.removeText}>Retirer de la guilde</Text>
                    </Pressable>
                  </View>
                ) : null}
              </View>
            );
          })}
        </View>
      ))}

      {conflicts.length ? (
        <Card style={{ borderColor: C.warn }}>
          <Text style={{ fontWeight: '800', color: C.warn }}>Incompatibilités</Text>
          {conflicts.map((c) => (
            <Text key={c} style={{ color: C.text }}>
              {c}
            </Text>
          ))}
        </Card>
      ) : null}

      <H>Meilleurs compléments</H>
      <Muted>Les plantes qui renforceraient le plus cette guilde.</Muted>
      {suggestions.map((s) => (
        <PlantLine
          key={s.plant.id}
          plant={s.plant}
          sub={s.partners.filter((p) => p.positive).slice(0, 2).map((p) => `↔ ${p.common} : ${p.mechanism}`).join(' · ')}
          right={<SmallButton title="Ajouter" onPress={() => add(s.plant.id)} />}
        />
      ))}

      <BigButton title="Liste d’achats" variant="secondary" onPress={() => router.push({ pathname: '/fournisseurs', params: { guild: guild.id } })} />
      <BigButton title="Conseils pour cette guilde" onPress={() => router.push({ pathname: '/conseils', params: { id: guild.id } })} />
      <BigButton
        title="Synchroniser"
        variant="secondary"
        onPress={async () => {
          const r = await pushGuild(guild);
          setSyncMsg(r.ok ? 'Guilde synchronisée' : r.error);
        }}
      />
      {syncMsg ? <Muted>{syncMsg}</Muted> : null}
    </Screen>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={{ flex: 1, alignItems: 'center' }}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function DraggableDot({ label, x, y, color, selected, onTap, onDrop }: { label: string; x: number; y: number; color: string; selected?: boolean; onTap: () => void; onDrop: (x: number, y: number) => void }) {
  const [offset, setOffset] = useState({ dx: 0, dy: 0 });
  const pos = useRef({ x, y });
  pos.current = { x, y };
  const responder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderMove: (_, g) => setOffset({ dx: g.dx, dy: g.dy }),
      onPanResponderRelease: (_, g) => {
        setOffset({ dx: 0, dy: 0 });
        if (Math.abs(g.dx) + Math.abs(g.dy) < 6) onTap();
        else onDrop(pos.current.x + g.dx, pos.current.y + g.dy);
      },
    }),
  ).current;
  return (
    <View {...responder.panHandlers} style={[styles.dot, { left: x + offset.dx - 22, top: y + offset.dy - 22 }]}>
      <View style={[styles.dotInner, { backgroundColor: color }, selected && styles.dotOn]} />
      <Text style={[styles.dotLabel, selected && { color: C.bad }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const round = (v: number) => Math.round(v * 10) / 10;

const styles = StyleSheet.create({
  dot: { position: 'absolute', width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  dotInner: { width: 16, height: 16, borderRadius: 8, borderWidth: 2, borderColor: '#fff' },
  dotOn: { width: 24, height: 24, borderRadius: 12, borderWidth: 3, borderColor: C.bad },
  stats: { flexDirection: 'row', gap: 8 },
  statValue: { fontSize: 22, fontWeight: '800', color: C.text },
  statLabel: { fontSize: 12, color: C.muted, textAlign: 'center' },
  missing: { color: C.warn, fontWeight: '700' },
  toxic: { color: C.bad, fontWeight: '700' },
  stratumHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10, marginBottom: 2 },
  stratumDot: { width: 12, height: 12, borderRadius: 6 },
  stratumLabel: { fontSize: 15, fontWeight: '800', color: C.text },
  member: { paddingVertical: 8, paddingHorizontal: 8, borderRadius: 14 },
  memberOn: { backgroundColor: C.chip },
  memberName: { fontSize: 16, fontWeight: '700', color: C.text },
  role: { fontSize: 13, color: C.muted },
  removeBtn: { minHeight: 40, borderRadius: 20, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: C.bad },
  removeText: { color: '#fff', fontWeight: '700' },
  dotLabel: { position: 'absolute', top: 38, width: 90, textAlign: 'center', fontSize: 10, fontWeight: '700', color: C.text },
});
