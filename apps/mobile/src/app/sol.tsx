import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Text } from '@/components/AppText';
import { router } from 'expo-router';
import { BigButton, C, Card, Chip, H, Muted, Screen } from '@/components/ui';
import { fetchSoilEstimate } from '@/lib/env';
import { useApp, type Soil } from '@/lib/store';

export default function SolScreen() {
  const { soil, setSoil, site } = useApp();
  const [details, setDetails] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string>();
  const ph = soil.ph ?? 6.5;

  // Premier appui sans valeur : on part de 6,5 (point de départ affiché) au lieu de sauter à 6,4 / 6,6.
  const step = (d: number) =>
    setSoil({
      ph: soil.ph == null ? 6.5 : Math.round(Math.min(9, Math.max(3.5, ph + d)) * 10) / 10,
      origin: soil.origin === 'estimated' ? 'field_kit' : soil.origin ?? 'field_kit',
    });

  async function estimate() {
    if (!site) return;
    setBusy(true);
    setMsg(undefined);
    try {
      const r = await fetchSoilEstimate(site.lon, site.lat);
      if (r.ph != null) setSoil({ ph: r.ph, origin: 'estimated' });
      else setMsg('Pas d’estimation disponible ici');
    } catch {
      setMsg('Service SoilGrids indisponible : saisissez votre mesure');
    }
    setBusy(false);
  }

  const num = (k: keyof Soil) => (t: string) => setSoil({ [k]: t === '' ? undefined : Number(t.replace(',', '.')) } as Partial<Soil>);

  return (
    <Screen>
      <H>pH du sol (obligatoire)</H>
      <View style={styles.phRow}>
        <Pressable style={styles.stepBtn} onPress={() => step(-0.1)}>
          <Text style={styles.stepText}>−</Text>
        </Pressable>
        <View style={{ alignItems: 'center' }}>
          <Text style={styles.phValue}>{soil.ph != null ? ph.toFixed(1) : '—'}</Text>
          <Text style={{ color: C.muted }}>{soil.ph == null ? 'à saisir' : ph < 5.5 ? 'acide' : ph < 6.5 ? 'légèrement acide' : ph <= 7.5 ? 'neutre' : 'basique'}</Text>
        </View>
        <Pressable style={styles.stepBtn} onPress={() => step(0.1)}>
          <Text style={styles.stepText}>+</Text>
        </Pressable>
      </View>
      {soil.origin === 'estimated' ? (
        <Card style={{ borderColor: C.warn }}>
          <Text style={{ color: C.warn, fontWeight: '700' }}>Valeur estimée (SoilGrids, maille 250 m)</Text>
          <Muted>Peu fiable à l’échelle d’une parcelle : confirmez par une mesure (kit ou laboratoire).</Muted>
        </Card>
      ) : null}

      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        <Chip label="Kit de terrain" active={soil.origin === 'field_kit'} onPress={() => setSoil({ origin: 'field_kit' })} />
        <Chip label="Laboratoire" active={soil.origin === 'lab'} onPress={() => setSoil({ origin: 'lab' })} />
        {site ? <Chip label="Estimer (pré-remplir)" active={soil.origin === 'estimated'} onPress={estimate} /> : null}
      </View>
      {busy ? <ActivityIndicator color={C.primary} /> : null}
      {msg ? <Text style={{ color: C.bad }}>{msg}</Text> : null}

      <H>Hydromorphie (sol engorgé)</H>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {(['Aucune', 'Temporaire', 'Permanente'] as const).map((l, i) => (
          <Chip key={l} label={l} active={(soil.hydromorphy ?? 0) === i} onPress={() => setSoil({ hydromorphy: i as 0 | 1 | 2 })} />
        ))}
      </View>

      <Pressable onPress={() => setDetails(!details)}>
        <Text style={{ color: C.primary, fontWeight: '700', fontSize: 16 }}>{details ? '▾' : '▸'} Détails d’analyse (optionnel)</Text>
      </Pressable>
      {details ? (
        <Card>
          <TextInput style={styles.input} placeholder="Texture (ex. limono-argileuse)" value={soil.texture ?? ''} onChangeText={(t) => setSoil({ texture: t })} />
          {([
            ['organicMatter', 'Matière organique (%)'],
            ['n', 'Azote N'],
            ['p', 'Phosphore P'],
            ['k', 'Potassium K'],
            ['cec', 'CEC (méq/100 g)'],
            ['limestone', 'Calcaire total (%)'],
          ] as const).map(([k, label]) => (
            <TextInput key={k} style={styles.input} placeholder={label} keyboardType="numeric" value={soil[k] != null ? String(soil[k]) : ''} onChangeText={num(k)} />
          ))}
        </Card>
      ) : null}

      <BigButton title="Voir les plantes adaptées →" disabled={soil.ph == null} onPress={() => router.push('/plantes')} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  phRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 8 },
  stepBtn: { width: 72, height: 72, borderRadius: 36, backgroundColor: C.primary, alignItems: 'center', justifyContent: 'center' },
  stepText: { color: '#fff', fontSize: 36, fontWeight: '800' },
  phValue: { fontSize: 56, fontWeight: '900', color: C.text },
  input: { minHeight: 52, borderRadius: 12, borderWidth: 1, borderColor: C.border, backgroundColor: '#fff', paddingHorizontal: 14, fontSize: 16 },
});
