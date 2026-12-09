import { useMemo, useState } from 'react';
import { Linking, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Text } from '@/components/AppText';
import { useLocalSearchParams } from 'expo-router';
import {
  ACCESS_LABEL_FR,
  BIO_LABEL_FR,
  COUNTRY_FR,
  findSuppliers,
  KIND_LABEL_FR,
  postalCodeToCoords,
  shoppingList,
  type Plant,
  type Supplier,
  type SupplierMatch,
} from '@guildes/engine';
import { C, Card, Chip, H, Muted, Screen } from '@/components/ui';
import { PLANT_BY_ID, SUPPLIERS } from '@/lib/data';
import { useApp } from '@/lib/store';
import { geocode } from '@/lib/env';

type Zone = 'ALL' | 'FR' | 'EU';
const EU = ['BE', 'DE', 'CH', 'AT', 'NL', 'IT', 'ES', 'GB'];
const FORM_FR = { SEED: 'graines', PLANT: 'plants', EITHER: 'graines ou plants' } as const;

export default function Fournisseurs() {
  const { guild: guildId, plant: plantId } = useLocalSearchParams<{ guild?: string; plant?: string }>();
  const { guilds, site, postalCode, postalCoords, setPostal } = useApp();
  const [cpText, setCpText] = useState(postalCode ?? '');
  const [sortBy, setSortBy] = useState<'distance' | 'bio'>('distance');
  const [bioOnly, setBioOnly] = useState(false);
  const [openPol, setOpenPol] = useState(false);
  const [zone, setZone] = useState<Zone>('ALL');
  const near = postalCoords ?? (site ? { lat: site.lat, lon: site.lon } : undefined);
  const countries = zone === 'FR' ? ['FR'] : zone === 'EU' ? EU : undefined;
  const q = { near, bioOnly, openPollinatedOnly: openPol, countries, sortBy };

  async function onPostal(t: string) {
    setCpText(t);
    const cp = t.replace(/\s/g, '');
    if (cp.length !== 5) return;
    const approx = postalCodeToCoords(cp);
    if (!approx) return;
    setPostal(cp, { lat: approx.lat, lon: approx.lon, precise: false });
    // Affinage à la commune via le géocodage IGN (si réseau).
    try {
      const r = (await geocode(cp)).find((x) => x.label.includes(cp));
      if (r) setPostal(cp, { lat: r.lat, lon: r.lon, precise: true });
    } catch {
      /* hors-ligne : on garde le département */
    }
  }

  const guild = guildId ? guilds.find((g) => g.id === guildId) : undefined;
  const plant = plantId ? PLANT_BY_ID.get(plantId) : undefined;
  const list = useMemo(() => {
    if (guild) {
      const plants = guild.members.map((m) => PLANT_BY_ID.get(m.plantId)).filter((p): p is Plant => !!p);
      return shoppingList(plants, SUPPLIERS, q);
    }
    return undefined;
  }, [guild, bioOnly, openPol, zone, site, postalCoords, sortBy]);
  const flat: SupplierMatch[] = useMemo(() => findSuppliers(SUPPLIERS, { ...q, plant }), [plant, bioOnly, openPol, zone, site, postalCoords, sortBy]);

  return (
    <Screen
      hero={
        guild
          ? { title: 'Liste', light: 'd’achats', lead: guild.name }
          : plant
            ? { title: 'Où acheter', light: plant.common, lead: 'Pépinières et semenciers qui la proposent, au plus près.' }
            : undefined
      }
    >
      <TextInput style={styles.input} placeholder="Votre code postal (ex. 15270)" keyboardType="number-pad" maxLength={5} value={cpText} onChangeText={onPostal} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <Chip label="Plus proches d’abord" active={sortBy === 'distance'} onPress={() => setSortBy('distance')} />
        <Chip label="Bio d’abord" active={sortBy === 'bio'} onPress={() => setSortBy('bio')} />
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <Chip label="Bio uniquement" active={bioOnly} onPress={() => setBioOnly(!bioOnly)} />
        <Chip label="Semences reproductibles" active={openPol} onPress={() => setOpenPol(!openPol)} />
        <Chip label="Tous pays" active={zone === 'ALL'} onPress={() => setZone('ALL')} />
        <Chip label="France" active={zone === 'FR'} onPress={() => setZone('FR')} />
        <Chip label="Europe" active={zone === 'EU'} onPress={() => setZone('EU')} />
      </View>
      {!near ? (
        <Muted>Indiquez votre code postal pour trier par distance.</Muted>
      ) : postalCoords && !postalCoords.precise ? (
        <Muted>Distances calculées depuis le chef-lieu du département (affinées dès que le réseau est disponible).</Muted>
      ) : null}
      {list || plant ? <Muted>Fournisseurs spécialisés dans cette catégorie de plantes : la disponibilité de chaque plante est à vérifier sur leur catalogue.</Muted> : null}

      {list
        ? list.map(({ plant: p, form, suppliers }) => (
            <Card key={p.id}>
              <Text style={{ fontWeight: '800', fontSize: 16 }}>
                {p.common} <Text style={{ fontWeight: '400', color: C.muted }}>· {FORM_FR[form]}</Text>
              </Text>
              {suppliers.length ? suppliers.map((m) => <SupplierRow key={m.supplier.id} m={m} compact />) : <Muted>Aucun fournisseur de l’annuaire avec ces filtres.</Muted>}
            </Card>
          ))
        : flat.map((m) => (
            <Card key={m.supplier.id}>
              <SupplierRow m={m} />
            </Card>
          ))}
      <Muted>Annuaire de décembre 2026 (92 références). « Bio annoncé » = déclaré par le fournisseur : vérifier le certificat sur l’annuaire de l’Agence Bio. Les fournisseurs non livrables en France sont masqués. Aucun lien affilié.</Muted>
    </Screen>
  );
}

function SupplierRow({ m, compact }: { m: SupplierMatch; compact?: boolean }) {
  const s: Supplier = m.supplier;
  const bioColor = s.bio === 'CERTIFIE' || s.bio === 'ANNONCE' ? C.ok : s.bio === 'PARTIEL' || s.bio === 'CONVERSION' ? C.primary : s.bio === 'PRATIQUES' ? C.warn : C.muted;
  return (
    <Pressable onPress={() => s.url && Linking.openURL(s.url)} style={{ gap: 2, paddingVertical: compact ? 4 : 0 }}>
      <Text style={{ fontWeight: '700', color: C.text, fontSize: 15 }}>
        {s.name}
        {s.url ? ' ↗' : ''}
      </Text>
      <Text style={{ color: C.muted, fontSize: 13 }}>
        {KIND_LABEL_FR[s.kind]} · {s.postalCode ? `${s.postalCode} ` : ''}
        {s.place ?? ''}
        {s.place ? ', ' : ''}
        {COUNTRY_FR[s.country] ?? s.country}
        {m.distanceKm != null ? ` · ${m.distanceKm} km` : ''}
        {s.access ? ` · ${ACCESS_LABEL_FR[s.access]}` : s.online ? ' · vente en ligne' : ' · vente directe'}
      </Text>
      <Text style={{ color: bioColor, fontWeight: '700', fontSize: 13 }}>
        {BIO_LABEL_FR[s.bio]}
        {s.openPollinated ? ' · semences reproductibles' : ''}
        {s.vegetalLocal ? ' · Végétal local' : ''}
      </Text>
      {!compact ? <Text style={{ color: C.text, fontSize: 14 }}>{s.note}</Text> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  input: { minHeight: 52, borderRadius: 12, borderWidth: 1, borderColor: C.border, backgroundColor: '#fff', paddingHorizontal: 14, fontSize: 16 },
});
