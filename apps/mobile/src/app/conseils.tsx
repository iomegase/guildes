import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { Text } from '@/components/AppText';
import { router, useLocalSearchParams } from 'expo-router';
import {
  actionPlan,
  compostPlan,
  COVER_LABEL_FR,
  groundPrep,
  monthNameFr,
  mulchFor,
  phAdvice,
  plantingWindow,
  targetPhRange,
  TEXTURE_LABEL_FR,
  type InitialCover,
  type Plant,
  type Texture,
} from '@guildes/engine';
import { ToxicityNote } from '@/components/Toxicity';
import { C, Card, Chip, H, Muted, Screen, SmallButton } from '@/components/ui';
import { PLANT_BY_ID } from '@/lib/data';
import { useApp } from '@/lib/store';

const fmt = (r: [number, number]) => (r[0] === r[1] ? `${r[0]}` : `${r[0]} à ${r[1]}`);

export default function Conseils() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { guilds, beds, soil, site } = useApp();
  const [texture, setTexture] = useState<Texture>('LIMONEUX');
  const [cover, setCover] = useState<InitialCover>('PRAIRIE');
  const [section, setSection] = useState<'sol' | 'prep' | 'plantation' | 'plan'>('sol');

  const scope = id ? guilds.filter((g) => g.id === id) : guilds;
  const plants: Plant[] = useMemo(() => {
    const ids = new Set([...scope.flatMap((g) => g.members.map((m) => m.plantId)), ...(id ? [] : beds.map((b) => b.plantId))]);
    return [...ids].map((x) => PLANT_BY_ID.get(x)).filter((p): p is Plant => !!p);
  }, [scope, beds, id]);
  const area = scope.reduce((a, g) => a + g.areaM2, 0) + (id ? 0 : beds.reduce((a, b) => a + b.areaM2, 0));
  const siteInfo = { altitude: site?.altitude, usdaZone: site?.usdaZone };
  const target = targetPhRange(plants);
  const ph = soil.ph != null ? phAdvice({ currentPh: soil.ph, target, texture, areaM2: area || undefined, limestone: (soil.limestone ?? 0) > 5 }) : undefined;
  const trees = plants.filter((p) => p.strata[0] === 'CANOPY' || p.strata[0] === 'SUBCANOPY').length;
  const shrubs = plants.filter((p) => p.strata[0] === 'SHRUB').length;

  if (!plants.length)
    return (
      <Screen>
        <Muted>Composez d’abord une guilde ou ajoutez des planches : les conseils s’adaptent aux plantes choisies.</Muted>
      </Screen>
    );

  return (
    <Screen>
      <Muted>{id ? scope[0]?.name : `Tout le jardin · ${plants.length} plantes`}</Muted>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <Chip label="Sol et pH" active={section === 'sol'} onPress={() => setSection('sol')} />
        <Chip label="Préparer" active={section === 'prep'} onPress={() => setSection('prep')} />
        <Chip label="Planter" active={section === 'plantation'} onPress={() => setSection('plantation')} />
        <Chip label="Plan 3 ans" active={section === 'plan'} onPress={() => setSection('plan')} />
      </View>

      {section === 'sol' ? (
        <>
          <H>pH visé : {target.min} – {target.max}</H>
          {target.outliers.length ? (
            <Text style={{ color: C.warn }}>Hors plage : {target.outliers.map((p) => `${p.common} (${p.phMin}–${p.phMax})`).join(', ')} → zone dédiée ou poche de plantation.</Text>
          ) : null}
          <Muted>Texture du sol</Muted>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {(Object.keys(TEXTURE_LABEL_FR) as Texture[]).map((t) => (
              <Chip key={t} label={TEXTURE_LABEL_FR[t]} active={texture === t} onPress={() => setTexture(t)} />
            ))}
          </View>
          {!ph ? (
            <Muted>Saisissez le pH de votre sol (écran Sol) pour obtenir les corrections.</Muted>
          ) : (
            <Card>
              <H>
                {ph.direction === 'NONE' ? `pH ${soil.ph} : adapté` : `pH ${soil.ph} : ${ph.direction === 'UP' ? 'remonter' : 'baisser'} de ${ph.delta}`}
              </H>
              {ph.products.map((pr) => (
                <View key={pr.name} style={{ borderTopWidth: 1, borderTopColor: C.border, paddingTop: 6 }}>
                  <Text style={{ fontWeight: '700', color: C.text }}>{pr.name}</Text>
                  {pr.per100m2[1] > 0 ? (
                    <Text style={{ color: C.text }}>
                      {fmt(pr.per100m2)} kg / 100 m²{pr.total ? ` · soit ${fmt(pr.total)} kg pour ~${Math.round(area)} m²` : ''}
                      {ph.years > 1 && pr === ph.products[0] ? ' (par an)' : ''}
                    </Text>
                  ) : null}
                  <Muted>
                    {pr.when} — {pr.note}
                  </Muted>
                </View>
              ))}
              {ph.warnings.map((w) => (
                <Text key={w} style={{ color: C.warn }}>
                  ⚠ {w}
                </Text>
              ))}
              {ph.alternatives.map((a) => (
                <Muted key={a}>→ {a}</Muted>
              ))}
            </Card>
          )}
          <H>Compost et apports</H>
          {compostPlan({ bedsM2: id ? 0 : beds.reduce((a, b) => a + b.areaM2, 0), trees, shrubs }).map((s) => (
            <Card key={s.title}>
              <Text style={{ fontWeight: '700' }}>{s.title}</Text>
              <Text>{s.detail}</Text>
              {s.when ? <Muted>{s.when}</Muted> : null}
            </Card>
          ))}
        </>
      ) : null}

      {section === 'prep' ? (
        <>
          <Muted>Que trouve-t-on aujourd’hui sur le terrain ?</Muted>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {(Object.keys(COVER_LABEL_FR) as InitialCover[]).map((c) => (
              <Chip key={c} label={COVER_LABEL_FR[c]} active={cover === c} onPress={() => setCover(c)} />
            ))}
          </View>
          {groundPrep(cover).map((s, i) => (
            <Card key={s.title}>
              <Text style={{ fontWeight: '800' }}>
                {i + 1}. {s.title}
              </Text>
              <Text>{s.detail}</Text>
              {s.when ? <Muted>{s.when}</Muted> : null}
            </Card>
          ))}
        </>
      ) : null}

      {section === 'plantation' ? (
        <>
          {plants.map((p) => {
            const w = plantingWindow(p, siteInfo);
            const m = mulchFor(p);
            return (
              <Card key={p.id}>
                <Text style={{ fontWeight: '800', fontSize: 16 }}>{p.common}</Text>
                <Text>
                  🗓 {w.months.map(monthNameFr).join(', ')} — {w.method}
                </Text>
                {w.note ? <Muted>{w.note}</Muted> : null}
                <Text>
                  Paillage : {m.material}, {m.thicknessCm[0]}–{m.thicknessCm[1]} cm{m.radiusM ? ` sur ${m.radiusM.toFixed(1)} m de rayon` : ''}
                </Text>
                <Muted>{m.renewal}</Muted>
                <ToxicityNote plant={p} />
              </Card>
            );
          })}
        </>
      ) : null}

      {section === 'plan' ? (
        <>
          {([1, 2, 3] as const).map((y) => (
            <View key={y} style={{ gap: 8 }}>
              <H>Année {y}</H>
              {actionPlan({ plants, site: siteInfo })
                .filter((t) => t.year === y)
                .map((t, i) => (
                  <Card key={`${y}-${i}`}>
                    <Text style={{ fontWeight: '800' }}>
                      {monthNameFr(t.month)} · {t.title}
                    </Text>
                    <Text>{t.detail}</Text>
                  </Card>
                ))}
            </View>
          ))}
        </>
      ) : null}
      <SmallButton title="Comprendre le pourquoi : articles Savoir (compost, paillage…)" onPress={() => router.push('/savoir')} />
      <Muted>Conseils indicatifs, à adapter à votre terrain. Une analyse de sol reste recommandée avant tout amendement important.</Muted>
    </Screen>
  );
}
