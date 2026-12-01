import { supabase } from '../lib/supabase';

export async function fetchLegStats() {
  const { data, error } = await supabase
    .from('legs')
    .select('match_id, turns_data, match:matches!inner(matchday_id)');
  if (error) throw error;

  return (data || []).map((leg) => ({
    match_id: leg.match_id,
    matchday_id: Array.isArray(leg.match)
      ? leg.match[0]?.matchday_id
      : leg.match?.matchday_id,
    turns_data: leg.turns_data,
  }));
}
