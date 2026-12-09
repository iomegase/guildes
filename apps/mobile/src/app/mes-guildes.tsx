import { router } from 'expo-router';
import { View } from 'react-native';
import { BigButton, C, Card, H, Muted, Screen } from '@/components/ui';
import { PLANT_BY_ID } from '@/lib/data';
import { useApp } from '@/lib/store';

export default function Guildes() {
  const { guilds, deleteGuild } = useApp();
  return (
    <Screen>
      {guilds.length === 0 ? <Muted>Aucune guilde enregistrée pour l’instant.</Muted> : null}
      {guilds.map((g) => (
        <Card key={g.id}>
          <H>{g.name}</H>
          <Muted>
            {g.members.length} plantes · {g.members.slice(0, 5).map((m) => PLANT_BY_ID.get(m.plantId)?.common).join(', ')}
            {g.members.length > 5 ? '…' : ''}
          </Muted>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <BigButton title="Ouvrir" style={{ flex: 1 }} onPress={() => router.push({ pathname: '/composer', params: { id: g.id } })} />
            <BigButton title="Supprimer" variant="secondary" style={{ flex: 1, borderColor: C.bad }} onPress={() => deleteGuild(g.id)} />
          </View>
        </Card>
      ))}
    </Screen>
  );
}
