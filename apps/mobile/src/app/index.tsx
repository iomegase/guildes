import { router } from 'expo-router';
import { Text } from 'react-native';
import { formatUsdaZone } from '@guildes/engine';
import { BigButton, C, Card, H, Muted, Screen } from '@/components/ui';
import { DATA_VERSION, PLANTS } from '@/lib/data';
import { useApp } from '@/lib/store';

export default function Home() {
  const { site, soil, guilds } = useApp();
  return (
    <Screen>
      <Text style={{ fontSize: 28, fontWeight: '900', color: C.text }}>Concevoir une guilde</Text>
      <Muted>Trouvez les plantes adaptées à votre terrain et composez des associations maximales.</Muted>

      <BigButton title="Analyser mon terrain" onPress={() => router.push('/localiser')} />
      <BigButton title="Partir d’une plante" variant="secondary" onPress={() => router.push('/pivot')} />
      <BigButton title="Catalogue des plantes" variant="secondary" onPress={() => router.push('/catalogue')} />
      <BigButton title={`Mes guildes (${guilds.length})`} variant="secondary" onPress={() => router.push('/guildes')} />
      <BigButton title="Autonomie alimentaire" variant="secondary" onPress={() => router.push('/autonomie')} />
      <BigButton title="Conseils et calendrier" variant="secondary" onPress={() => router.push('/conseils')} />
      <BigButton title="Pépinières et semenciers" variant="secondary" onPress={() => router.push('/fournisseurs')} />

      {site ? (
        <Card>
          <H>Terrain en cours</H>
          <Muted>
            {site.altitude != null ? `${site.altitude} m · ` : ''}
            {site.usdaZone != null ? `zone ${formatUsdaZone(site.usdaZone)} · ` : ''}
            {site.climate ? `${site.climate.annualRain} mm/an · ` : ''}
            {soil.ph != null ? `pH ${soil.ph}` : 'pH à saisir'}
          </Muted>
          <BigButton title="Voir les plantes adaptées" onPress={() => router.push(soil.ph != null ? '/plantes' : '/sol')} />
        </Card>
      ) : null}

      <Muted>
        Base plantes v{DATA_VERSION} · {PLANTS.length} espèces · fonctionne hors-ligne
      </Muted>
    </Screen>
  );
}
