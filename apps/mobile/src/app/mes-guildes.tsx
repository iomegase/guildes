import { useMemo, useState } from 'react';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { PlantThumb } from '@/components/PlantPhoto';
import { BigButton, C, Card, H, Muted, Screen, SmallButton } from '@/components/ui';
import { summarizeGuild } from '@/lib/guild-summary';
import { useApp, type SavedGuild } from '@/lib/store';

const THUMBS = 6;

export default function Guildes() {
  const { guilds, beds } = useApp();
  const potager = beds.reduce((a, b) => a + b.areaM2, 0);
  return (
    <Screen>
      {guilds.length === 0 ? (
        <Card>
          <H>Aucune guilde pour l’instant</H>
          <Muted>Choisissez une plante que vous aimez : l’app propose des guildes complètes autour d’elle.</Muted>
          <BigButton title="Partir d’une plante" onPress={() => router.push('/pivot')} />
          {potager ? (
            <Pressable onPress={() => router.push('/autonomie')} accessibilityRole="link">
              <Text style={styles.potager}>
                Votre potager ({potager} m², {beds.length} culture{beds.length > 1 ? 's' : ''}) reste compté dans l’autonomie. <Text style={{ textDecorationLine: 'underline' }}>Le voir</Text>
              </Text>
            </Pressable>
          ) : null}
        </Card>
      ) : null}
      {guilds.map((g) => (
        <GuildCard key={g.id} guild={g} />
      ))}
    </Screen>
  );
}

function GuildCard({ guild }: { guild: SavedGuild }) {
  const { deleteGuild, beds, clearBeds } = useApp();
  const potager = beds.reduce((a, b) => a + b.areaM2, 0);
  const [confirm, setConfirm] = useState(false);
  const sum = useMemo(() => summarizeGuild(guild.members.map((m) => m.plantId), guild.areaM2), [guild]);
  const members = sum.proposal.members;
  const open = () => router.push({ pathname: '/composer', params: { id: guild.id } });
  return (
    <Card>
      <Pressable onPress={open} accessibilityRole="link" accessibilityLabel={`Ouvrir ${guild.name}`} style={({ pressed }) => ({ gap: 10, opacity: pressed ? 0.6 : 1 })}>
        <H>{guild.name}</H>
        <View style={styles.thumbs}>
          {members.slice(0, THUMBS).map((m) => (
            <PlantThumb key={m.plant.id} plant={m.plant} size={40} />
          ))}
          {members.length > THUMBS ? (
            <View style={styles.more}>
              <Text style={styles.moreText}>+{members.length - THUMBS}</Text>
            </View>
          ) : null}
        </View>
        <Text style={styles.stats}>
          {members.length} plantes sur {sum.strata} strates · {sum.positives} associations positives
        </Text>
        <Muted>
          {sum.kg ? `≈ ${sum.kg} kg/an de récoltes à 10 ans${sum.estimatedKg ? ` (dont ${sum.estimatedKg} kg estimés)` : ''}` : 'Pas de récolte alimentaire notable'} · environ {Math.round(guild.areaM2)} m²
        </Muted>
      </Pressable>
      {confirm ? (
        <View style={{ gap: 8 }}>
          <Text style={styles.stats}>Supprimer cette guilde ?</Text>
          <Pressable onPress={() => deleteGuild(guild.id)} style={styles.delete} accessibilityRole="button">
            <Text style={styles.deleteText}>Supprimer la guilde</Text>
          </Pressable>
          {potager ? (
            <Pressable
              onPress={() => {
                clearBeds();
                deleteGuild(guild.id);
              }}
              style={styles.delete}
              accessibilityRole="button"
            >
              <Text style={styles.deleteText}>Supprimer la guilde et le potager ({potager} m²)</Text>
            </Pressable>
          ) : null}
          <SmallButton title="Annuler" onPress={() => setConfirm(false)} />
        </View>
      ) : (
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <BigButton title="Ouvrir" style={{ flex: 1 }} onPress={open} />
          <SmallButton title="Supprimer…" onPress={() => setConfirm(true)} />
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  thumbs: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  more: { width: 40, height: 40, borderRadius: 8, backgroundColor: C.chip, alignItems: 'center', justifyContent: 'center' },
  moreText: { fontWeight: '700', color: C.text },
  stats: { fontSize: 15, fontWeight: '700', color: C.text },
  potager: { fontSize: 14, color: C.muted },
  delete: { minHeight: 44, borderRadius: 22, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: C.bad },
  deleteText: { color: '#fff', fontWeight: '700' },
});
