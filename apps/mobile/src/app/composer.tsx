import { lazy, Suspense, useMemo, useRef, useState } from 'react';
import { PanResponder, Pressable, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { Text } from '@/components/AppText';
import Svg, { Circle, Line } from 'react-native-svg';
import { router, useLocalSearchParams } from 'expo-router';
import { evaluatePlant, gardenProduction, isBedCrop, STRATUM_LABEL_FR, suggestCrops, suggestNext, type Stratum } from '@guildes/engine';
import { FN_LABEL } from '@/components/FilterPanel';
import { PlantThumb } from '@/components/PlantPhoto';
import { StratumCard, StratumLabel } from '@/components/StratumCard';
import { STRATUM_STYLE } from '@/components/theme';
import { BigButton, C, Card, Chip, H, Muted, PlantLine, Screen, SmallButton } from '@/components/ui';
import { plantRole, summarizeGuild } from '@/lib/guild-summary';
import { ToxicityNote, ToxicTag } from '@/components/Toxicity';
import { FOOD_BY_ID, PLANT_BY_ID, PLANTS, RELATIONS, searchPlants } from '@/lib/data';
import { MATURITY_YEAR } from '@/lib/autonomy';
import { guildBodies } from '@/lib/guild3d';
import { pushGuild } from '@/lib/supabase';
import { useApp, type SavedGuild } from '@/lib/store';

// three.js n'est chargé que si l'on ouvre la vue 3D.
const Guild3D = lazy(() => import('@/components/Guild3D'));

const STRATUM_COLOR = Object.fromEntries(Object.entries(STRATUM_STYLE).map(([k, v]) => [k, v.bg])) as Record<Stratum, string>;

export default function Composer() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { guilds, saveGuild, filters, categories, addGuildBed, updateGuildBed, removeGuildBed } = useApp();
  const [cropQuery, setCropQuery] = useState('');
  // Listes de partenaires dépliées (potager, suggestions).
  const [open, setOpen] = useState<Set<string>>(new Set());
  const toggle = (k: string) => setOpen((o) => { const n = new Set(o); if (n.has(k)) n.delete(k); else n.add(k); return n; });
  const guild = guilds.find((g) => g.id === id);
  const { width } = useWindowDimensions();
  const [selected, setSelected] = useState<string>();
  const [syncMsg, setSyncMsg] = useState<string>();
  const [show3d, setShow3d] = useState(false);

  // Largeur utile de l'écran (marges de 20 px), plafonnée sur grand écran.
  const size = Math.min(width - 40, 520);
  const radiusM = guild ? Math.sqrt(guild.areaM2 / Math.PI) : 5;
  const scale = size / 2 / (radiusM + 1);
  const ids = guild?.members.map((m) => m.plantId) ?? [];
  const beds = guild?.beds ?? [];
  const bedIds = beds.map((b) => b.plantId);

  const suggestions = useMemo(
    () => (guild ? suggestNext({ plants: PLANTS, index: RELATIONS, site: guild.site, filters, categories, areaM2: guild.areaM2 }, ids, 8) : []),
    [guild, filters, categories],
  );
  const conflicts = useMemo(() => {
    const all = [...new Set([...ids, ...bedIds])];
    const out: string[] = [];
    for (let i = 0; i < all.length; i++)
      for (let j = i + 1; j < all.length; j++) {
        const e = RELATIONS.get(all[i], all[j]);
        if (e?.type === 'ANTAGONIST') out.push(`${PLANT_BY_ID.get(all[i])?.common} ✕ ${PLANT_BY_ID.get(all[j])?.common} : ${e.mechanism}`);
      }
    return out;
  }, [guild]);

  const sum = useMemo(() => summarizeGuild(ids, guild?.areaM2, beds), [guild]);
  const partnersOf = useMemo(() => new Map(sum.proposal.members.map((m) => [m.plant.id, m.partners])), [sum]);
  // Cultures qui profitent de la guilde : associées à ses plantes, sans incompatibilité, adaptées au terrain.
  const cropIdeas = useMemo(
    () =>
      guild
        ? suggestCrops(RELATIONS, PLANTS, FOOD_BY_ID, ids, {
            exclude: new Set(bedIds),
            allowed: guild.site ? (p) => evaluatePlant(p, guild.site!, filters).status !== 'excluded' : undefined,
          })
        : [],
    [guild, filters],
  );
  const cropResults = useMemo(
    () => (cropQuery.length >= 2 ? searchPlants(cropQuery, 60).filter((p) => isBedCrop(p, FOOD_BY_ID.get(p.id))).slice(0, 8) : []),
    [cropQuery],
  );
  // Plantes rangées par strate, de la canopée aux racines (ordre du résumé).
  const byStratum = useMemo(() => {
    const out: { stratum: Stratum; plants: typeof sum.proposal.members }[] = [];
    for (const m of sum.proposal.members) {
      if (!ids.includes(m.plant.id)) continue; // les cultures du potager ont leur propre partie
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
    <Screen hero={{ title: guild.name, lead: `${guild.members.length} plantes sur environ ${Math.round(guild.areaM2)} m²${beds.length ? `, et ${beds.reduce((a, b) => a + b.areaM2, 0)} m² de potager` : ''}.` }}>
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

      <H>Vue 3D</H>
      {show3d ? (
        <Suspense fallback={<Muted>Chargement de la vue 3D…</Muted>}>
          <Muted>Les plantes à maturité, à l’échelle. Glissez pour tourner autour ; touchez une plante de la liste pour la faire ressortir.</Muted>
          <Guild3D bodies={guildBodies(guild.members, (id) => PLANT_BY_ID.get(id))} />
          <SmallButton title="Masquer la vue 3D" onPress={() => setShow3d(false)} />
        </Suspense>
      ) : (
        <SmallButton title="Voir les strates en 3D" onPress={() => setShow3d(true)} />
      )}

      <H>Plantes de la guilde</H>
      <Muted>Touchez une plante pour la retrouver sur le plan.</Muted>
      {byStratum.map(({ stratum, plants }) => (
        <View key={stratum} style={{ gap: 10 }}>
          <View style={styles.stratumHead}>
            <View style={[styles.stratumBadge, { backgroundColor: STRATUM_STYLE[stratum].bg }]}>
              <Text style={[styles.stratumN, { color: STRATUM_STYLE[stratum].ink }]}>{STRATUM_STYLE[stratum].n}</Text>
            </View>
            <Text style={styles.stratumLabel}>{STRATUM_LABEL_FR[stratum]}</Text>
          </View>
          {plants.map((m) => {
            const on = selected === m.plant.id;
            const pos = m.partners.filter((p) => p.positive);
            return (
              <StratumCard
                key={m.plant.id}
                stratum={stratum}
                selected={on}
                onPress={() => setSelected(on ? undefined : m.plant.id)}
                accessibilityLabel={`${m.plant.common}, ${on ? 'sélectionnée' : 'toucher pour la montrer sur le plan'}`}
                footer={
                  on ? (
                    <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
                      <SmallButton title="Voir la fiche" onPress={() => router.push({ pathname: '/plante/[id]', params: { id: m.plant.id } })} />
                      <Pressable onPress={() => remove(m.plant.id)} style={styles.removeBtn} accessibilityRole="button">
                        <Text style={styles.removeText}>Retirer de la guilde</Text>
                      </Pressable>
                    </View>
                  ) : null
                }
              >
                <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                  <PlantThumb plant={m.plant} size={48} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.memberName}>
                      {m.plant.common}
                      <ToxicTag plant={m.plant} />
                    </Text>
                    <Text style={styles.role}>{plantRole(m.plant) || m.plant.latin}</Text>
                  </View>
                </View>
                {pos.length ? (
                  <Text style={styles.role} numberOfLines={on ? undefined : 2}>
                    ↔ {pos.map((p) => p.common).join(', ')}
                  </Text>
                ) : null}
                {on ? <ToxicityNote plant={m.plant} /> : null}
              </StratumCard>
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

      <H>Potager de la guilde</H>
      <Muted>Cultures annuelles en lisière ou dans les clairières : elles profitent des plantes de la guilde et comptent dans ses associations.</Muted>
      {beds.length ? (
        <Card>
          {beds.map((b) => {
            const p = PLANT_BY_ID.get(b.plantId);
            if (!p) return null;
            const parts = partnersOf.get(b.plantId) ?? [];
            const pos = parts.filter((x) => x.positive);
            const neg = parts.filter((x) => !x.positive);
            return (
              <View key={b.id} style={styles.bedRow}>
                <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
                  <PlantThumb plant={p} size={40} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.memberName}>
                      {p.common}
                      <ToxicTag plant={p} />
                    </Text>
                    <Text style={styles.role}>≈ {fmtKg(bedKg(p.id, b.areaM2))}/an</Text>
                  </View>
                </View>
                {pos.length ? (
                  <Partners k={`bed:${b.id}`} open={open} toggle={toggle} list={pos.map((x) => ({ name: x.common, mechanism: x.mechanism }))} />
                ) : (
                  <Text style={styles.role}>Pas d’association connue avec la guilde.</Text>
                )}
                {neg.length ? <Text style={styles.neg}>✕ {neg.map((x) => `${x.common} (${x.mechanism})`).join(' · ')}</Text> : null}
                <View style={styles.bedCtl}>
                  <Pressable style={styles.step} onPress={() => (b.areaM2 <= 5 ? removeGuildBed(guild.id, b.id) : updateGuildBed(guild.id, b.id, b.areaM2 - 5))} accessibilityLabel={`Retirer 5 m² de ${p.common}`}>
                    <Text style={styles.stepText}>−</Text>
                  </Pressable>
                  <Text style={{ width: 50, textAlign: 'center', fontWeight: '700' }}>{b.areaM2} m²</Text>
                  <Pressable style={styles.step} onPress={() => updateGuildBed(guild.id, b.id, b.areaM2 + 5)} accessibilityLabel={`Ajouter 5 m² de ${p.common}`}>
                    <Text style={styles.stepText}>+</Text>
                  </Pressable>
                  <View style={{ flex: 1 }} />
                  <SmallButton title="Retirer" onPress={() => removeGuildBed(guild.id, b.id)} />
                </View>
              </View>
            );
          })}
        </Card>
      ) : null}
      <TextInput style={styles.input} placeholder="Ajouter une culture (haricot, courge, pomme de terre…)" value={cropQuery} onChangeText={setCropQuery} />
      {cropResults.length ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {cropResults.map((p) => (
            <Chip key={p.id} label={`+ ${p.common}`} onPress={() => { addGuildBed(guild.id, p.id, 10); setCropQuery(''); }} />
          ))}
        </View>
      ) : null}
      {cropIdeas.length ? (
        <Card>
          <Text style={styles.memberName}>Cultures qui profitent de cette guilde</Text>
          {cropIdeas.map((c) => (
            <View key={c.plant.id} style={styles.idea}>
              <PlantThumb plant={c.plant} size={40} />
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={styles.memberName}>{c.plant.common}</Text>
                <Partners
                  k={`idea:${c.plant.id}`}
                  open={open}
                  toggle={toggle}
                  list={c.partners.filter((x) => x.positive).map((x) => ({ name: PLANT_BY_ID.get(x.id)?.common ?? x.id, mechanism: x.mechanism }))}
                />
                <View style={{ alignSelf: 'flex-start' }}>
                  <SmallButton title="Ajouter 10 m²" onPress={() => addGuildBed(guild.id, c.plant.id, 10)} />
                </View>
              </View>
            </View>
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

/** Récolte d'une culture du potager (kg/an). */
function bedKg(plantId: string, areaM2: number): number {
  const p = gardenProduction({ plants: [], beds: [{ plantId, areaM2 }] }, PLANT_BY_ID, FOOD_BY_ID, MATURITY_YEAR);
  return Object.values(p.byGroup).reduce((a, b) => a + b, 0);
}
/** Partenaires d'une culture : les 3 premiers, puis « Voir les N autres associations » pour tout déplier. */
function Partners({ k, list, open, toggle, max = 3 }: { k: string; list: { name: string; mechanism: string }[]; open: Set<string>; toggle: (k: string) => void; max?: number }) {
  const all = open.has(k);
  return (
    <View style={{ gap: 2 }}>
      {list.slice(0, all ? list.length : max).map((x) => (
        <Text key={x.name} style={styles.role}>
          ↔ <Text style={{ fontWeight: '700', color: C.text }}>{x.name}</Text> : {x.mechanism}
        </Text>
      ))}
      {list.length > max ? (
        <Pressable onPress={() => toggle(k)} accessibilityRole="button" style={{ minHeight: 32, justifyContent: 'center' }}>
          <Text style={{ fontSize: 13, fontWeight: '700', color: C.text, textDecorationLine: 'underline' }}>
            {all ? 'Réduire' : `Voir les ${list.length - max} autres associations`}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}
const fmtKg = (kg: number) => `${kg >= 10 ? Math.round(kg) : Math.round(kg * 10) / 10} kg`;

const styles = StyleSheet.create({
  dot: { position: 'absolute', width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  dotInner: { width: 16, height: 16, borderRadius: 8, borderWidth: 2, borderColor: '#fff' },
  dotOn: { width: 24, height: 24, borderRadius: 12, borderWidth: 3, borderColor: C.bad },
  stats: { flexDirection: 'row', gap: 8 },
  statValue: { fontSize: 22, fontWeight: '800', color: C.text },
  statLabel: { fontSize: 12, color: C.muted, textAlign: 'center' },
  missing: { color: C.warn, fontWeight: '700' },
  toxic: { color: C.bad, fontWeight: '700' },
  stratumHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 },
  stratumBadge: { width: 26, height: 26, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  stratumN: { fontWeight: '800', fontSize: 14 },
  stratumLabel: { fontSize: 15, fontWeight: '800', color: C.text },
  member: { paddingVertical: 8, paddingHorizontal: 8, borderRadius: 14 },
  memberOn: { backgroundColor: C.chip },
  memberName: { fontSize: 16, fontWeight: '700', color: C.text },
  role: { fontSize: 13, color: C.muted },
  removeBtn: { minHeight: 40, borderRadius: 20, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: C.bad },
  removeText: { color: '#fff', fontWeight: '700' },
  bedRow: { gap: 6, paddingVertical: 10, borderTopWidth: 1, borderTopColor: C.border },
  bedCtl: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  step: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#fff', borderWidth: 1, borderColor: C.border, alignItems: 'center', justifyContent: 'center' },
  stepText: { fontSize: 22, fontWeight: '800', color: C.text },
  neg: { fontSize: 13, color: C.bad },
  input: { minHeight: 52, borderRadius: 12, borderWidth: 1, borderColor: C.border, backgroundColor: '#fff', paddingHorizontal: 14, fontSize: 16 },
  idea: { flexDirection: 'row', gap: 10, paddingVertical: 8, borderTopWidth: 1, borderTopColor: C.border },
  dotLabel: { position: 'absolute', top: 38, width: 90, textAlign: 'center', fontSize: 10, fontWeight: '700', color: C.text },
});
