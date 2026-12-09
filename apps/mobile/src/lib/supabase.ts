/**
 * Client Supabase (synchronisation cloud). L'app fonctionne entièrement en local sans configuration :
 * renseigner EXPO_PUBLIC_SUPABASE_URL et EXPO_PUBLIC_SUPABASE_ANON_KEY dans apps/mobile/.env pour activer la sync.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { SavedGuild } from './store';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

export const supabase: SupabaseClient | null =
  url && key ? createClient(url, key, { auth: { storage: AsyncStorage, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } }) : null;

/** Envoie une guilde locale vers Supabase (dernier écrit gagne — MVP). */
export async function pushGuild(g: SavedGuild): Promise<{ ok: boolean; error?: string }> {
  if (!supabase) return { ok: false, error: 'Synchronisation non configurée' };
  const { data: user } = await supabase.auth.getUser();
  if (!user.user) return { ok: false, error: 'Non connecté' };
  const { data, error } = await supabase
    .from('guild')
    .upsert({ name: g.name, profile: g.profile, pivot_plant_id: g.pivotId, area_m2: g.areaM2, owner_id: user.user.id })
    .select('id')
    .single();
  if (error || !data) return { ok: false, error: error?.message };
  await supabase.from('guild_plant').delete().eq('guild_id', data.id);
  const { error: e2 } = await supabase
    .from('guild_plant')
    .insert(g.members.map((m) => ({ guild_id: data.id, plant_id: m.plantId, x_m: m.x, y_m: m.y })));
  return e2 ? { ok: false, error: e2.message } : { ok: true };
}
