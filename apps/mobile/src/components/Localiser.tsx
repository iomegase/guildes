import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { Check, LocateFixed, Pencil, Search } from 'lucide-react-native';
import { aspectLabelFr, formatUsdaZone } from '@guildes/engine';
import { Text } from './AppText';
import { F, HOME, SECTION } from './theme';
import { C } from './ui';
import { climateSourceLabel, withManualAltitude, type GeocodeResult, type SiteProfile } from '@/lib/env';

/** Hauteur dont le panneau recouvre le bas de la carte (coins arrondis). */
export const PANEL_OVERLAP = 18;
/** Boutons de la carte : au-dessus du recouvrement du panneau. */
export const MAP_CONTROLS_BOTTOM = PANEL_OVERLAP + 15;

const nf = (n: number) => n.toLocaleString('fr-FR');

/** Étapes Terrain → Sol → Plantes, dans l'en-tête des écrans du parcours. */
export function StepBar({ current }: { current: 1 | 2 | 3 }) {
  const steps = ['Terrain', 'Sol', 'Plantes'];
  return (
    <View style={s.steps} accessibilityRole="header" accessibilityLabel={`Étape ${current} sur 3 : ${steps[current - 1]}`}>
      {steps.map((label, i) => {
        const n = i + 1;
        const on = n === current;
        return (
          <View key={label} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            {i ? <View style={s.stepLine} /> : null}
            <View style={[s.step, on && s.stepOn]}>
              <View style={[s.stepDot, on ? s.stepDotOn : n < current ? s.stepDotDone : null]}>
                <Text style={[s.stepNum, on && { color: SECTION.ochre.bg }, n < current && { color: '#fff' }]}>{n}</Text>
              </View>
              <Text style={[s.stepLabel, on && { color: HOME.ink, fontFamily: F.bold }]}>{label}</Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}

/** Recherche unique posée sur la carte : adresse, ou parcelle (« B 141 », « 19252 B 141 »). */
export function MapSearch({ onSearch, results, onPick }: { onSearch: (q: string) => void; results: GeocodeResult[]; onPick: (r: GeocodeResult) => void }) {
  const [q, setQ] = useState('');
  return (
    <View style={s.searchWrap}>
      <View style={s.search}>
        <Search size={18} color={HOME.muted} strokeWidth={2} />
        <TextInput
          style={s.searchInput}
          placeholder="Adresse ou n° de parcelle"
          placeholderTextColor={HOME.muted}
          value={q}
          onChangeText={setQ}
          onSubmitEditing={() => onSearch(q)}
          returnKeyType="search"
          accessibilityLabel="Rechercher une adresse ou une parcelle"
        />
      </View>
      {results.length ? (
        <View style={s.results}>
          {results.map((r, i) => (
            <Pressable
              key={`${r.label}-${r.lon}-${r.lat}-${i}`}
              onPress={() => {
                setQ(r.label);
                onPick(r);
              }}
              accessibilityRole="button"
              style={({ pressed }) => [s.result, pressed && { backgroundColor: HOME.cardBg }]}
            >
              <Text style={s.resultText}>{r.label}</Text>
              {r.kind && results.filter((x) => x.label === r.label).length > 1 ? <Text style={s.resultKind}>{r.kind}</Text> : null}
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

/** Pastille « Parcelles » : affiche ou masque le cadastre. */
export function CadastreToggle({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) {
  return (
    <Pressable
      onPress={() => onChange(!on)}
      accessibilityRole="switch"
      accessibilityState={{ checked: on }}
      accessibilityLabel="Afficher les parcelles"
      style={({ pressed }) => [s.pill, { bottom: MAP_CONTROLS_BOTTOM }, pressed && { opacity: 0.7 }]}
    >
      {on ? <Check size={16} color="#C66A12" strokeWidth={2.6} /> : <View style={s.pillOff} />}
      <Text style={s.pillText}>Parcelles</Text>
    </Pressable>
  );
}

/** Panneau sous la carte : consigne avant le premier point, puis relief et climat du point. */
export function SitePanel({
  site,
  hasPoint,
  busy,
  message,
  onLocate,
  onSite,
}: {
  site?: SiteProfile;
  hasPoint: boolean;
  busy: boolean;
  message?: string;
  onLocate: () => void;
  onSite: (s: SiteProfile) => void;
}) {
  const [editAlt, setEditAlt] = useState(false);
  const [alt, setAlt] = useState('');
  const saveAlt = () => {
    const v = Number(alt.replace(',', '.'));
    if (site && Number.isFinite(v) && alt.trim()) onSite(withManualAltitude(site, v));
    setEditAlt(false);
    setAlt('');
  };

  if (!hasPoint || !site) {
    return (
      <View style={{ gap: 14 }}>
        <Text style={s.h1} accessibilityRole="header">
          Où est votre terrain ?
        </Text>
        <Text style={s.lead}>Touchez la carte à l’endroit où vous prélèverez la terre, cherchez une adresse ou un numéro de parcelle, ou utilisez votre position.</Text>
        <Pressable onPress={onLocate} accessibilityRole="button" style={({ pressed }) => [s.outlineBtn, pressed && { opacity: 0.7 }]}>
          <LocateFixed size={20} color={HOME.ink} strokeWidth={2} />
          <Text style={s.outlineText}>Utiliser ma position</Text>
        </Pressable>
        {busy ? <ActivityIndicator color={HOME.ink} /> : null}
        {message ? <Text style={s.error}>{message}</Text> : null}
        <View style={s.info}>
          <Text style={{ fontFamily: F.bold, fontSize: 14 }}>Ce que l’app calculera</Text>
          <Text style={s.infoText}>Altitude, exposition et pente du point, puis le climat : pluie, gel et zone de rusticité.</Text>
        </View>
      </View>
    );
  }

  const parcel = site.parcel?.section && site.parcel.numero ? `parcelle ${site.parcel.section} ${site.parcel.numero}` : undefined;
  const c = site.climate;
  return (
    <View style={{ gap: 10 }}>
      <Text style={s.h1} accessibilityRole="header">
        {site.place?.city ?? 'Votre terrain'}
        {parcel ? <Text style={s.h1Light}> {parcel}</Text> : null}
      </Text>
      {busy ? (
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <ActivityIndicator color={HOME.ink} />
          <Text style={s.infoText}>Calcul du relief et du climat…</Text>
        </View>
      ) : null}
      {message ? <Text style={s.error}>{message}</Text> : null}

      <Text style={s.group}>Relief</Text>
      <View style={s.row}>
        {editAlt ? (
          <View style={[s.tile, { flex: 1 }]}>
            <TextInput
              style={s.altInput}
              autoFocus
              keyboardType="numeric"
              placeholder={site.altitude != null ? String(site.altitude) : 'm'}
              value={alt}
              onChangeText={setAlt}
              onSubmitEditing={saveAlt}
              onBlur={saveAlt}
              accessibilityLabel="Altitude corrigée, en mètres"
            />
            <Text style={s.tileLabel}>Altitude (m)</Text>
          </View>
        ) : (
          <Pressable
            onPress={() => setEditAlt(true)}
            accessibilityRole="button"
            accessibilityLabel={`Altitude ${site.altitude ?? 'inconnue'} mètres, corriger`}
            style={({ pressed }) => [s.tile, { flex: 1 }, pressed && { opacity: 0.7 }]}
          >
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={s.tileValue}>{site.altitude != null ? `${nf(site.altitude)} m` : '—'}</Text>
              <Pencil size={14} color={HOME.muted} strokeWidth={2.2} />
            </View>
            <Text style={s.tileLabel}>{site.altitudeSource === 'manual' ? 'Altitude saisie' : 'Altitude'}</Text>
          </Pressable>
        )}
        <Tile value={aspectLabelFr(site.aspectDeg)} label="Exposition" />
        <Tile value={site.slopeDeg != null ? `${nf(site.slopeDeg)}°` : '—'} label="Pente" />
      </View>

      <Text style={s.group}>Climat</Text>
      <View style={s.row}>
        <Tile small value={c ? nf(c.annualRain) : '—'} label="mm de pluie par an" />
        <Tile small value={c ? nf(c.summerRain) : '—'} label="mm en été" />
        <Tile small value={c ? `${c.frostDaysPerYear} j` : '—'} label="de gel par an" />
        <Tile small value={site.usdaZone != null ? formatUsdaZone(site.usdaZone) : '—'} label="zone de rusticité" />
      </View>
      {climateSourceLabel(site) ? <Text style={s.source}>{stationText(site)}</Text> : null}
    </View>
  );
}

/** « Normales Météo-France 1991-2020, station de Saignes à 1,3 km (533 m) et 2 autres. » */
function stationText(site: SiteProfile): string {
  const st = site.climateStations?.[0];
  if (site.climate?.source !== 'meteo-france' || !st) return `${climateSourceLabel(site)!.replace(/^Climat : /, '').replace(/^./, (c) => c.toUpperCase())}.`;
  const others = site.climateStations!.length - 1;
  const name = st.name.toLowerCase().replace(/(^|[\s'-])\p{L}/gu, (m) => m.toUpperCase());
  return `Normales Météo-France 1991-2020, station de ${name} à ${nf(st.distanceKm)} km (${nf(st.altitude)} m)${others ? ` et ${others} autre${others > 1 ? 's' : ''}` : ''}.`;
}

function Tile({ value, label, small }: { value: string; label: string; small?: boolean }) {
  return (
    <View style={[s.tile, { flex: 1 }, small && { paddingHorizontal: 8 }]}>
      <Text style={[s.tileValue, small && { fontSize: 17 }]} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text style={s.tileLabel}>{label}</Text>
    </View>
  );
}

/** Action principale, fixée en bas : grisée tant que le terrain n'est pas placé. */
export function StickyCta({ ready, bottomInset }: { ready: boolean; bottomInset: number }) {
  return (
    <View style={[s.cta, { paddingBottom: bottomInset + 14 }]}>
      <Pressable
        onPress={() => router.push('/sol')}
        disabled={!ready}
        accessibilityRole="button"
        accessibilityState={{ disabled: !ready }}
        style={({ pressed }) => [s.ctaBtn, !ready && { backgroundColor: '#E4E5E8' }, pressed && { opacity: 0.8 }]}
      >
        <Text style={[s.ctaText, !ready && { color: HOME.muted }]}>{ready ? 'Continuer : le sol' : 'Placez d’abord votre terrain'}</Text>
      </Pressable>
    </View>
  );
}

const shadow = { boxShadow: '0px 6px 18px 0px rgba(40,44,52,0.18)' };
const s = StyleSheet.create({
  steps: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  step: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingVertical: 5, paddingHorizontal: 2, borderRadius: 999 },
  stepOn: { backgroundColor: SECTION.ochre.bg, paddingLeft: 5, paddingRight: 10 },
  stepDot: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: '#C9CBD0', alignItems: 'center', justifyContent: 'center' },
  stepDotOn: { backgroundColor: HOME.ink, borderColor: HOME.ink },
  stepDotDone: { backgroundColor: SECTION.moss.bg, borderColor: SECTION.moss.bg },
  stepNum: { fontFamily: F.bold, fontSize: 11, color: HOME.muted },
  stepLabel: { fontFamily: F.semibold, fontSize: 13, color: HOME.muted },
  stepLine: { width: 8, height: 2, backgroundColor: '#C9CBD0' },
  searchWrap: { position: 'absolute', top: 12, left: 12, right: 12, gap: 6 },
  search: { height: 48, borderRadius: 14, backgroundColor: '#FFFFFF', flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, ...shadow },
  searchInput: { flex: 1, minWidth: 0, height: 48, fontFamily: F.semibold, fontSize: 16, color: HOME.ink },
  results: { backgroundColor: '#FFFFFF', borderRadius: 14, overflow: 'hidden', ...shadow },
  result: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 14, paddingVertical: 8, borderTopWidth: 1, borderTopColor: '#EEF0F2' },
  resultText: { fontFamily: F.medium, fontSize: 15, color: HOME.ink },
  resultKind: { fontFamily: F.medium, fontSize: 13, color: HOME.muted },
  pill: { position: 'absolute', left: 12, height: 36, borderRadius: 18, backgroundColor: '#FFFFFF', flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 10, paddingRight: 14, boxShadow: '0px 4px 12px 0px rgba(40,44,52,0.18)' },
  pillOff: { width: 14, height: 14, borderRadius: 4, borderWidth: 2, borderColor: HOME.muted },
  pillText: { fontFamily: F.bold, fontSize: 14, color: HOME.ink },
  h1: { fontFamily: F.bold, fontSize: 22, color: HOME.ink, letterSpacing: -0.3 },
  h1Light: { fontFamily: F.semibold, color: HOME.muted },
  lead: { fontFamily: F.medium, fontSize: 15, lineHeight: 22, color: HOME.inkSoft },
  outlineBtn: { height: 52, borderRadius: 16, borderWidth: 2, borderColor: HOME.ink, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  outlineText: { fontFamily: F.bold, fontSize: 16, color: HOME.ink },
  info: { backgroundColor: HOME.cardBg, borderRadius: 16, padding: 14, gap: 6 },
  infoText: { fontFamily: F.medium, fontSize: 14, lineHeight: 20, color: HOME.inkSoft },
  error: { color: C.bad, fontFamily: F.semibold, fontSize: 14 },
  group: { fontFamily: F.bold, fontSize: 13, color: HOME.muted, marginTop: 2 },
  row: { flexDirection: 'row', gap: 8 },
  tile: { backgroundColor: HOME.cardBg, borderRadius: 14, paddingHorizontal: 10, paddingTop: 10, paddingBottom: 8, gap: 1 },
  tileValue: { fontFamily: F.bold, fontSize: 19, color: HOME.ink },
  tileLabel: { fontFamily: F.semibold, fontSize: 12, lineHeight: 15, color: HOME.muted },
  altInput: { fontFamily: F.bold, fontSize: 19, color: HOME.ink, padding: 0, height: 24, minWidth: 0 },
  source: { fontFamily: F.medium, fontSize: 13, lineHeight: 18, color: HOME.muted },
  cta: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 20, paddingTop: 12, backgroundColor: '#FFFFFF', borderTopWidth: 1, borderTopColor: '#E4E5E8' },
  ctaBtn: { height: 56, borderRadius: 18, backgroundColor: SECTION.ochre.bg, alignItems: 'center', justifyContent: 'center' },
  ctaText: { fontFamily: F.bold, fontSize: 17, color: HOME.ink },
});
