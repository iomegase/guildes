import { useState } from 'react';
import { Platform } from 'react-native';
import * as Location from 'expo-location';
import { computeSiteProfile, fetchParcel, geocode, parcelAt, type GeocodeResult, type ParcelResult } from '@/lib/env';
import { useApp } from '@/lib/store';
import { parseParcelQuery } from '@/lib/parcel-query';

/**
 * Logique de l'écran Localiser, commune au web et au mobile : analyse d'un point, parcelle surlignée,
 * recherche unique (adresse ou parcelle), position GPS. center : recentre la carte.
 */
export function useLocaliser(center: (lon: number, lat: number) => void) {
  const { site, setSite } = useApp();
  const [point, setPoint] = useState<[number, number] | undefined>(site ? [site.lon, site.lat] : undefined);
  const [parcel, setParcel] = useState<ParcelResult>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string>();
  const [results, setResults] = useState<GeocodeResult[]>([]);
  /** Commune de la dernière adresse choisie : permet ensuite « section numéro » seul. */
  const [citycode, setCitycode] = useState<string>();

  async function analyse(lon: number, lat: number, known?: ParcelResult) {
    setPoint([lon, lat]);
    center(lon, lat);
    setBusy(true);
    setMessage(undefined);
    const found = known ?? (await parcelAt(lon, lat).catch(() => undefined));
    setParcel(found);
    const p = await computeSiteProfile(lon, lat, found ?? null);
    setSite(p);
    setBusy(false);
    if (p.errors.length) setMessage(p.errors.join('\n'));
  }

  async function locate() {
    setMessage(undefined);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') return setMessage('Autorisation de localisation refusée : touchez la carte ou cherchez une adresse.');
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      analyse(pos.coords.longitude, pos.coords.latitude);
    } catch {
      setMessage(
        Platform.OS === 'web'
          ? 'Position indisponible : le navigateur ne donne la position que sur une page sécurisée (https). Touchez la carte ou cherchez une adresse.'
          : 'Position indisponible : vérifiez que la localisation est activée, ou cherchez une adresse.',
      );
    }
  }

  async function search(q: string) {
    setMessage(undefined);
    setResults([]);
    if (!q.trim()) return;
    const parcelQ = parseParcelQuery(q);
    if (parcelQ) {
      const insee = parcelQ.insee ?? citycode ?? site?.parcel?.insee ?? site?.place?.citycode;
      if (!insee) return setMessage('Pour une parcelle, ajoutez le code INSEE de la commune (ex. 19252 B 141), ou cherchez d’abord l’adresse.');
      try {
        setBusy(true);
        const p = await fetchParcel(insee, parcelQ.section, parcelQ.numero);
        setBusy(false);
        if (!p) return setMessage(`Parcelle ${parcelQ.section} ${parcelQ.numero} introuvable dans cette commune.`);
        analyse(p.centroid[0], p.centroid[1], p);
      } catch (e) {
        setBusy(false);
        setMessage(`Cadastre indisponible : ${(e as Error).message}`);
      }
      return;
    }
    try {
      const found = await geocode(q);
      setResults(found);
      if (!found.length) setMessage('Aucune adresse trouvée : essayez avec la commune ou le code postal.');
    } catch (e) {
      setMessage(`Recherche d’adresse impossible : ${(e as Error).message}`);
    }
  }

  function pick(r: GeocodeResult) {
    setResults([]);
    setCitycode(r.citycode);
    analyse(r.lon, r.lat);
  }

  return { site, setSite, point, parcel, busy, message, results, analyse, locate, search, pick, clearResults: () => setResults([]) };
}
