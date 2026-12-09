import { useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { Text } from '@/components/AppText';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import { Camera, Map, Marker, type CameraRef } from '@maplibre/maplibre-react-native';
import { aspectLabelFr, formatUsdaZone } from '@guildes/engine';
import { BigButton, C, Chip, Muted, Pill } from '@/components/ui';
import { computeSiteProfile, fetchParcel, geocode, IGN_ATTRIBUTION, IGN_STYLE, withManualAltitude, climateSourceLabel, type GeocodeResult } from '@/lib/env';
import { useApp } from '@/lib/store';

type Mode = 'map' | 'address' | 'cadastre';

export default function Localiser() {
  const { site, setSite } = useApp();
  const camera = useRef<CameraRef>(null);
  const [point, setPoint] = useState<[number, number] | undefined>(site ? [site.lon, site.lat] : undefined);
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<Mode>('map');
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<GeocodeResult[]>([]);
  /** Adresse choisie : « Rechercher » sans changer le texte recentre la carte dessus. */
  const [chosen, setChosen] = useState<GeocodeResult>();
  const [insee, setInsee] = useState('');
  const [section, setSection] = useState('');
  const [numero, setNumero] = useState('');
  const [message, setMessage] = useState<string>();
  const [altEdit, setAltEdit] = useState('');

  async function analyse(lon: number, lat: number) {
    setPoint([lon, lat]);
    camera.current?.flyTo({ center: [lon, lat], zoom: 17, duration: 800 });
    setBusy(true);
    setMessage(undefined);
    const p = await computeSiteProfile(lon, lat);
    setSite(p);
    setBusy(false);
    if (p.errors.length) setMessage(p.errors.join('\n'));
  }

  async function useMyPosition() {
    setMessage(undefined);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') return setMessage('Autorisation de localisation refusée');
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      analyse(pos.coords.longitude, pos.coords.latitude);
    } catch {
      setMessage(
        Platform.OS === 'web'
          ? 'Position indisponible : le navigateur n’autorise le GPS que sur une page sécurisée (https). Utilisez l’adresse ou le cadastre.'
          : 'Position indisponible : vérifiez que la localisation est activée, ou utilisez l’adresse.',
      );
    }
  }

  async function searchAddress() {
    setMessage(undefined);
    if (chosen && query.trim() === chosen.label) {
      camera.current?.flyTo({ center: [chosen.lon, chosen.lat], zoom: 17, duration: 800 });
      return;
    }
    try {
      const found = await geocode(query);
      setResults(found);
      if (!found.length) setMessage('Aucune adresse trouvée : essayez avec la commune ou le code postal');
    } catch (e) {
      setMessage(`Recherche d’adresse impossible : ${(e as Error).message}`);
    }
  }

  async function searchParcel() {
    try {
      setBusy(true);
      const p = await fetchParcel(insee, section, numero);
      setBusy(false);
      if (!p) return setMessage('Parcelle introuvable');
      analyse(p.centroid[0], p.centroid[1]);
    } catch (e) {
      setBusy(false);
      setMessage(`Cadastre indisponible : ${(e as Error).message}`);
    }
  }

  function applyManualAltitude() {
    const alt = Number(altEdit.replace(',', '.'));
    if (!site || !Number.isFinite(alt)) return;
    setSite(withManualAltitude(site, alt));
    setAltEdit('');
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={{ flex: 1 }}>
        <Map style={{ flex: 1 }} mapStyle={IGN_STYLE} onPress={(e) => analyse(...e.nativeEvent.lngLat)}>
          <Camera ref={camera} initialViewState={{ center: point ?? [1.6, 42.9], zoom: point ? 16 : 6 }} />
          {point ? (
            <Marker lngLat={point}>
              <View style={styles.pin} />
            </Marker>
          ) : null}
        </Map>
        <Text style={styles.attrib}>{IGN_ATTRIBUTION}</Text>
      </View>

      <ScrollView style={styles.panel} contentContainerStyle={{ gap: 10, padding: 16 }} keyboardShouldPersistTaps="handled">
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Chip label="Carte / GPS" active={mode === 'map'} onPress={() => setMode('map')} />
          <Chip label="Adresse" active={mode === 'address'} onPress={() => setMode('address')} />
          <Chip label="Cadastre" active={mode === 'cadastre'} onPress={() => setMode('cadastre')} />
        </View>

        {mode === 'map' ? (
          <>
            <Muted>Touchez la carte à l’endroit du prélèvement de sol, ou :</Muted>
            <BigButton title="📍 Ma position" onPress={useMyPosition} />
          </>
        ) : null}

        {mode === 'address' ? (
          <>
            <TextInput style={styles.input} placeholder="Adresse de la ferme" value={query} onChangeText={setQuery} onSubmitEditing={searchAddress} returnKeyType="search" />
            <BigButton title="Rechercher" onPress={searchAddress} />
            {results.map((r) => (
              <Chip key={r.label} label={r.label} onPress={() => { setInsee(r.citycode ?? ''); setQuery(r.label); setChosen(r); setResults([]); analyse(r.lon, r.lat); }} />
            ))}
          </>
        ) : null}

        {mode === 'cadastre' ? (
          <>
            <TextInput style={styles.input} placeholder="Code INSEE de la commune (ex. 09130)" keyboardType="number-pad" value={insee} onChangeText={setInsee} />
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TextInput style={[styles.input, { flex: 1 }]} placeholder="Section (ex. F)" autoCapitalize="characters" value={section} onChangeText={setSection} />
              <TextInput style={[styles.input, { flex: 1 }]} placeholder="Numéro (ex. 114)" keyboardType="number-pad" value={numero} onChangeText={setNumero} />
            </View>
            <BigButton title="Trouver la parcelle" onPress={searchParcel} disabled={!insee || !section || !numero} />
            <Muted>Astuce : la recherche par adresse renseigne le code INSEE.</Muted>
          </>
        ) : null}

        {busy ? <ActivityIndicator color={C.primary} size="large" /> : null}
        {message ? <Text style={{ color: C.bad }}>{message}</Text> : null}

        {site && !busy ? (
          <>
            <View style={styles.pills}>
              <Pill label={`Altitude${site.altitudeSource === 'manual' ? ' (saisie)' : ''}`} value={site.altitude != null ? `${site.altitude} m` : '—'} />
              <Pill label="Exposition" value={aspectLabelFr(site.aspectDeg)} />
              <Pill label="Pente" value={site.slopeDeg != null ? `${site.slopeDeg}°` : '—'} />
              <Pill label="Pluie" value={site.climate ? `${site.climate.annualRain} mm` : '—'} />
              <Pill label="Été (juin-août)" value={site.climate ? `${site.climate.summerRain} mm` : '—'} />
              <Pill label="Jours de gel" value={site.climate ? `${site.climate.frostDaysPerYear}` : '—'} />
              <Pill label="Zone USDA" value={site.usdaZone != null ? formatUsdaZone(site.usdaZone) : '—'} />
            </View>
            {climateSourceLabel(site) ? <Muted>{climateSourceLabel(site)}</Muted> : null}
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TextInput style={[styles.input, { flex: 1 }]} placeholder="Corriger l’altitude (m)" keyboardType="numeric" value={altEdit} onChangeText={setAltEdit} />
              <BigButton title="OK" variant="secondary" onPress={applyManualAltitude} />
            </View>
            <BigButton title="Continuer → Sol" onPress={() => router.push('/sol')} />
          </>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  panel: { maxHeight: '55%', backgroundColor: '#FFFFFF', borderTopLeftRadius: 20, borderTopRightRadius: 20 },
  pin: { width: 22, height: 22, borderRadius: 11, backgroundColor: C.bad, borderWidth: 3, borderColor: '#fff' },
  attrib: { position: 'absolute', bottom: 4, right: 6, fontSize: 10, color: '#fff', textShadowColor: '#000', textShadowRadius: 2 },
  input: { minHeight: 52, borderRadius: 12, borderWidth: 1, borderColor: C.border, backgroundColor: '#fff', paddingHorizontal: 14, fontSize: 16 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
