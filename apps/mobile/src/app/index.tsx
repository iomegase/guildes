import { router, type Href } from 'expo-router';
import {
  BookOpen,
  CalendarDays,
  ChartPie,
  CloudRain,
  FlaskConical,
  GraduationCap,
  HeartPulse,
  MapPin,
  Mountain,
  Snowflake,
  Sprout,
  Store,
  Thermometer,
  Trees,
  type LucideIcon,
} from 'lucide-react-native';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { formatUsdaZone } from '@guildes/engine';
import { F, HOME, SHADOW } from '@/components/theme';
import { DATA_VERSION, PLANTS, SUPPLIERS } from '@/lib/data';
import { CARE } from '@/lib/care';
import { ARTICLES } from '@/lib/savoir';
import { useApp } from '@/lib/store';

const nf = (n: number) => n.toLocaleString('fr-FR');
const month = () => new Date().toLocaleDateString('fr-FR', { month: 'short' }).replace('.', '');

export default function Home() {
  const { site, soil, guilds } = useApp();
  const insets = useSafeAreaInsets();
  const hero = site ? HOME.ochre : HOME.orange;

  const cards: { title: string; text: string; Icon: LucideIcon; color: string; figure: string; href: Href; label?: string }[] = [
    { title: 'Partir d’une plante', text: 'Composer autour d’un arbre aimé', Icon: Sprout, color: HOME.tabs.moss, figure: '+', href: '/pivot' },
    { title: 'Catalogue', text: 'Fiches, photos, filtres', Icon: BookOpen, color: HOME.tabs.rust, figure: compact(PLANTS.length), href: '/catalogue', label: `${PLANTS.length} plantes` },
    { title: 'Mes guildes', text: 'Reprendre une composition', Icon: Trees, color: HOME.tabs.indigo, figure: String(guilds.length), href: '/mes-guildes', label: `${guilds.length} enregistrées` },
    { title: 'Autonomie', text: 'Ce que vos guildes nourrissent', Icon: ChartPie, color: HOME.tabs.plum, figure: '%', href: '/autonomie' },
    { title: 'Jardin de soins', text: 'Une guilde pour vos besoins de santé', Icon: HeartPulse, color: HOME.tabs.teal, figure: '+', href: '/soins' },
    { title: 'Pharmacopée', text: 'Toutes les plantes médicinales', Icon: FlaskConical, color: HOME.tabs.wine, figure: compact(CARE.size), href: '/pharmacopee', label: `${CARE.size} plantes médicinales` },
    { title: 'Conseils', text: 'Travaux et récoltes du mois', Icon: CalendarDays, color: HOME.tabs.slate, figure: month(), href: '/conseils', label: `mois de ${month()}` },
    { title: 'Savoir', text: 'Le jardin-forêt expliqué, sources à l’appui', Icon: GraduationCap, color: HOME.tabs.bark, figure: String(ARTICLES.length), href: '/savoir', label: `${ARTICLES.length} articles` },
    { title: 'Pépinières', text: 'Où acheter plants et semences', Icon: Store, color: HOME.tabs.taupe, figure: String(SUPPLIERS.length), href: '/fournisseurs', label: `${SUPPLIERS.length} adresses` },
  ];
  const rows = Array.from({ length: Math.ceil(cards.length / 2) }, (_, i) => cards.slice(i * 2, i * 2 + 2));

  const station = site?.climateStations?.[0];
  const cta = !site
    ? { title: 'Analyser mon terrain', href: '/localiser' as Href }
    : soil.ph == null
      ? { title: 'Renseigner le sol', href: '/sol' as Href }
      : { title: 'Voir les plantes adaptées à votre sol', href: '/plantes' as Href };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: '#FFFFFF' }} contentContainerStyle={{ flexGrow: 1 }}>
      {/* Bloc couleur, coin découpé en haut à droite */}
      <View style={[s.hero, { backgroundColor: hero, paddingTop: insets.top + 26 }]}>
        <View style={[s.cutout, { height: insets.top + 84 }]}>
          <Pressable
            onPress={() => router.push('/localiser')}
            accessibilityRole="button"
            accessibilityLabel={site ? 'Changer de terrain' : 'Choisir un terrain'}
            style={({ pressed }) => [s.cutoutBtn, pressed && { opacity: 0.5 }]}
          >
            <MapPin size={26} color={HOME.ink} strokeWidth={1.8} />
          </Pressable>
        </View>
        {/* Le nom de l'app, sauf à la première visite où il est déjà le titre. */}
        {site ? <Text style={s.brand}>Guildes</Text> : <View style={{ height: 19 }} />}
        {site ? (
          <>
            <Text style={s.title} accessibilityRole="header">
              {site.place?.city ?? 'Votre terrain'}
              {site.place?.department ? <Text style={s.titleLight}> {site.place.department}</Text> : null}
            </Text>
            <Text style={s.lead}>
              {station ? `Climat : normales Météo-France, station de ${titleCase(station.name)} à ${nf(station.distanceKm)} km. ` : ''}
              {soil.ph != null ? `Sol : pH ${nf(soil.ph)}.` : 'Sol : pH à renseigner.'}
            </Text>
          </>
        ) : (
          <>
            <Text style={s.title} accessibilityRole="header">
              Guildes<Text style={s.titleLight}> permacoles</Text>
            </Text>
            <Text style={s.lead}>Trouvez les plantes adaptées à votre terrain et composez des associations qui s’entraident.</Text>
          </>
        )}
      </View>

      {/* Tuiles : chiffres du terrain, ou les trois étapes */}
      {site ? (
        <View style={s.tiles}>
          <Tile Icon={Mountain} label="Altitude" value={site.altitude != null ? `${nf(site.altitude)} m` : '—'} />
          <Tile Icon={Thermometer} label="Zone" value={site.usdaZone != null ? formatUsdaZone(site.usdaZone) : '—'} />
          <Tile Icon={CloudRain} label="Pluie mm" value={site.climate ? nf(site.climate.annualRain) : '—'} />
          <Tile Icon={Snowflake} label="Gel" value={site.climate ? `${site.climate.frostDaysPerYear} j` : '—'} />
        </View>
      ) : (
        <View style={s.tiles}>
          <Step n="1" label="Terrain" text="Adresse ou point sur la carte" color={hero} />
          <Step n="2" label="Sol" text="pH et texture" color={hero} />
          <Step n="3" label="Plantes" text="Adaptées, puis en guilde" color={hero} />
        </View>
      )}

      {/* Cartes à onglet */}
      <Text style={s.h2} accessibilityRole="header">
        {site ? 'Que voulez-vous faire ?' : 'Ou explorez directement'}
      </Text>
      <View style={{ paddingHorizontal: 20, gap: 12 }}>
        {rows.map((row, i) => (
          <View key={i} style={{ flexDirection: 'row', gap: 12 }}>
            {row.map((c) => (
              <Pressable
                key={c.title}
                onPress={() => router.push(c.href)}
                accessibilityRole="button"
                accessibilityLabel={`${c.title}${c.label ? `, ${c.label}` : ''}. ${c.text}`}
                style={({ pressed }) => [s.card, pressed && { opacity: 0.75 }]}
              >
                <View style={s.cardBody}>
                  <c.Icon size={24} color={HOME.ink} strokeWidth={1.7} />
                  <Text style={s.cardTitle}>{c.title}</Text>
                  <Text style={s.cardText}>{c.text}</Text>
                </View>
                <View style={[s.tab, { backgroundColor: c.color }]}>
                  <View style={s.tabTop}>
                    <Text style={[s.tabFigure, c.figure.length > 2 && { fontSize: 13 }]} numberOfLines={1}>
                      {c.figure}
                    </Text>
                  </View>
                </View>
              </Pressable>
            ))}
          </View>
        ))}
      </View>
      <Text style={s.meta}>
        Base plantes v{DATA_VERSION} · {PLANTS.length.toLocaleString('fr-FR')} espèces · fonctionne hors-ligne
      </Text>

      {/* Barre d'action : le bouton déborde dans le coin */}
      <View style={s.bar}>
        <View style={[s.barInfo, { paddingBottom: insets.bottom + 20 }]}>
          <Text style={s.barFigure}>{site ? `${guilds.length} guilde${guilds.length > 1 ? 's' : ''}` : `${PLANTS.length.toLocaleString('fr-FR')} plantes`}</Text>
          <Text style={s.barText}>{site ? (guilds.length > 1 ? 'enregistrées' : 'enregistrée') : 'dans la base, hors-ligne'}</Text>
        </View>
        <Pressable
          onPress={() => router.push(cta.href)}
          accessibilityRole="button"
          style={({ pressed }) => [s.cta, { backgroundColor: hero, paddingBottom: insets.bottom }, pressed && { opacity: 0.8 }]}
        >
          <Text style={s.ctaText}>{cta.title}</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

function Tile({ Icon, label, value }: { Icon: LucideIcon; label: string; value: string }) {
  return (
    <View style={s.tile} accessible accessibilityLabel={`${label} : ${value}`}>
      <Icon size={20} color={HOME.ink} strokeWidth={1.7} />
      <Text style={s.tileValue} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text style={s.tileLabel}>{label}</Text>
    </View>
  );
}

function Step({ n, label, text, color }: { n: string; label: string; text: string; color: string }) {
  return (
    <View style={[s.tile, { alignItems: 'flex-start', paddingHorizontal: 10 }]}>
      <View style={[s.stepBadge, { backgroundColor: color }]}>
        <Text style={s.stepN}>{n}</Text>
      </View>
      <Text style={[s.tileValue, { fontSize: 15 }]}>{label}</Text>
      <Text style={[s.tileLabel, { lineHeight: 15 }]}>{text}</Text>
    </View>
  );
}

/** « AURILLAC » → « Aurillac », « BREST-GUIPAVAS » → « Brest-Guipavas ». */
function titleCase(s: string): string {
  return s.toLowerCase().replace(/(^|[\s'-])(\p{L})/gu, (_, sep: string, c: string) => sep + c.toUpperCase());
}


const s = StyleSheet.create({
  hero: { borderBottomLeftRadius: 40, paddingHorizontal: 24, paddingBottom: 26, gap: 12 },
  cutout: { position: 'absolute', top: 0, right: 0, width: 84, backgroundColor: '#FFFFFF', borderBottomLeftRadius: 32, justifyContent: 'flex-end', alignItems: 'center', paddingBottom: 18 },
  cutoutBtn: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 16 },
  brand: { fontFamily: F.semibold, fontSize: 16, color: HOME.ink },
  title: { fontFamily: F.bold, fontSize: 38, lineHeight: 42, color: HOME.ink, marginTop: 18, marginRight: 60, letterSpacing: -0.5 },
  titleLight: { fontFamily: F.regular },
  lead: { fontFamily: F.medium, fontSize: 15, lineHeight: 22, color: HOME.inkSoft, maxWidth: 320 },
  tiles: { flexDirection: 'row', gap: 10, paddingHorizontal: 20, paddingTop: 22 },
  tile: { flex: 1, backgroundColor: '#FFFFFF', borderRadius: 18, paddingVertical: 12, paddingHorizontal: 4, alignItems: 'center', gap: 4, ...SHADOW.tile },
  tileValue: { fontFamily: F.bold, fontSize: 17, color: HOME.ink },
  tileLabel: { fontFamily: F.medium, fontSize: 12, color: HOME.muted },
  stepBadge: { width: 30, height: 30, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  stepN: { fontFamily: F.bold, fontSize: 16, color: HOME.ink },
  h2: { fontFamily: F.bold, fontSize: 20, color: HOME.ink, marginTop: 28, marginBottom: 12, marginHorizontal: 20 },
  card: { flex: 1, flexDirection: 'row', minHeight: 136, backgroundColor: HOME.cardBg, borderRadius: 20, overflow: 'hidden', ...SHADOW.card },
  cardBody: { flex: 1, padding: 14, paddingRight: 10, gap: 6 },
  cardTitle: { fontFamily: F.bold, fontSize: 16, lineHeight: 19, color: HOME.ink, marginTop: 4 },
  cardText: { fontFamily: F.medium, fontSize: 13, lineHeight: 17, color: HOME.muted },
  tab: { width: 32 },
  tabTop: { height: 44, backgroundColor: 'rgba(0,0,0,0.22)', alignItems: 'center', justifyContent: 'center' },
  tabFigure: { fontFamily: F.bold, fontSize: 16, color: '#FFFFFF' },
  meta: { fontFamily: F.medium, fontSize: 12, color: HOME.muted, textAlign: 'center', marginTop: 18 },
  bar: { marginTop: 'auto', paddingTop: 24, flexDirection: 'row', alignItems: 'stretch' },
  barInfo: { flex: 1, paddingLeft: 24, paddingTop: 18, justifyContent: 'center' },
  barFigure: { fontFamily: F.bold, fontSize: 24, color: HOME.ink },
  barText: { fontFamily: F.medium, fontSize: 13, color: HOME.muted, marginTop: 2 },
  cta: { width: 200, minHeight: 84, borderTopLeftRadius: 34, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  ctaText: { fontFamily: F.bold, fontSize: 16, lineHeight: 20, color: HOME.ink, textAlign: 'center' },
});

/** Nombre court pour l'onglet d'une carte (3 caractères au plus) : 5864 → « 5,9k ». */
function compact(n: number): string {
  return n < 1000 ? String(n) : `${(n / 1000).toFixed(n < 10000 ? 1 : 0).replace('.', ',')}k`;
}
