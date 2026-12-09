import { useMemo, useRef, useState } from 'react';
import { PanResponder, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Text } from '@/components/AppText';
import Svg, { Circle, Line } from 'react-native-svg';
import { router, useLocalSearchParams } from 'expo-router';
import { suggestNext, type Stratum } from '@guildes/engine';
import { BigButton, C, Card, H, Muted, PlantLine, Screen } from '@/components/ui';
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

  const size = width - 32;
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

  if (!guild) return <Screen><Muted>Guilde introuvable.</Muted></Screen>;

  const update = (patch: Partial<SavedGuild>) => saveGuild({ ...guild, ...patch, updatedAt: new Date().toISOString() });
  const move = (plantId: string, x: number, y: number) =>
    update({ members: guild.members.map((m) => (m.plantId === plantId ? { ...m, x: round(x), y: round(y) } : m)) });
  const add = (plantId: string) => update({ members: [...guild.members, { plantId, x: round((Math.random() - 0.5) * radiusM), y: round((Math.random() - 0.5) * radiusM) }] });
  const remove = (plantId: string) => {
    update({ members: guild.members.filter((m) => m.plantId !== plantId) });
    setSelected(undefined);
  };
  const sel = selected ? PLANT_BY_ID.get(selected) : undefined;

  return (
    <Screen hero={{ title: guild.name, lead: `Glissez les plantes pour les placer. Cercle = emprise adulte, environ ${Math.round(guild.areaM2)} m².` }}>

      <View style={{ width: size, height: size, alignSelf: 'center' }}>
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
            onTap={() => setSelected(m.plantId)}
            onDrop={(px, py) => move(m.plantId, (px - size / 2) / scale, (size / 2 - py) / scale)}
          />
        ))}
      </View>

      {sel ? (
        <Card>
          <H>{sel.common}</H>
          <Muted>
            {sel.height} m × {sel.width} m à maturité · {sel.yearsToMaturity} ans
          </Muted>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <BigButton title="Fiche" variant="secondary" style={{ flex: 1 }} onPress={() => router.push({ pathname: '/plante/[id]', params: { id: sel.id } })} />
            <BigButton title="Retirer" style={{ flex: 1, backgroundColor: C.bad }} onPress={() => remove(sel.id)} />
          </View>
        </Card>
      ) : null}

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
      {suggestions.map((s) => (
        <PlantLine
          key={s.plant.id}
          plant={s.plant}
          sub={s.partners.filter((p) => p.positive).slice(0, 2).map((p) => `↔ ${p.common} : ${p.mechanism}`).join(' · ')}
          right={<BigButton title={`+ ${s.gain}`} variant="secondary" onPress={() => add(s.plant.id)} />}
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

function DraggableDot({ label, x, y, color, onTap, onDrop }: { label: string; x: number; y: number; color: string; onTap: () => void; onDrop: (x: number, y: number) => void }) {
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
      <View style={[styles.dotInner, { backgroundColor: color }]} />
      <Text style={styles.dotLabel} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const round = (v: number) => Math.round(v * 10) / 10;

const styles = StyleSheet.create({
  dot: { position: 'absolute', width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  dotInner: { width: 16, height: 16, borderRadius: 8, borderWidth: 2, borderColor: '#fff' },
  dotLabel: { position: 'absolute', top: 38, width: 90, textAlign: 'center', fontSize: 10, fontWeight: '700', color: C.text },
});
