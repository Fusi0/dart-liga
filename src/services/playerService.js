import { supabase } from '../lib/supabase';

export async function fetchPlayers() {
  const { data, error } = await supabase
    .from('players')
    .select('*')
    .eq('is_active', true)
    .order('name');
  if (error) throw error;
  return data || [];
}
