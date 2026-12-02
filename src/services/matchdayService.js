import { supabase } from '../lib/supabase';
import { calculateLeaguePoints } from '../utils/leagueScoring';

export async function fetchMatchdayResults() {
  const { data, error } = await supabase
    .from('matchday_results')
    .select('*');
  if (error) throw error;
  return data || [];
}

export async function fetchActiveMatchday() {
  const { data, error } = await supabase
    .from('matchdays')
    .select('*')
    .eq('status', 'IN_PROGRESS')
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function fetchLatestMatchday() {
  const { data, error } = await supabase
    .from('matchdays')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function createMatchday({
  startingScore,
  checkoutMode,
  bestOf,
  config,
}) {
  const id = crypto.randomUUID();
  const { data, error } = await supabase
    .from('matchdays')
    .insert({
      id,
      name: `Kolejka ${new Intl.DateTimeFormat('pl-PL').format(new Date())}`,
      status: 'IN_PROGRESS',
      default_starting_score: startingScore,
      default_checkout_mode: checkoutMode,
      default_best_of: bestOf.final,
      config,
    })
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

export async function deleteEmptyMatchday(matchdayId) {
  const { error } = await supabase
    .from('matchdays')
    .delete()
    .eq('id', matchdayId);
  if (error) throw error;
}

export async function saveFinalPlacements(matchdayId, placements) {
  for (const result of placements) {
    const { data: existing, error: lookupError } = await supabase
      .from('matchday_results')
      .select('player_id')
      .eq('matchday_id', matchdayId)
      .eq('player_id', result.player_id)
      .maybeSingle();
    if (lookupError) throw lookupError;

    const write = existing
      ? supabase
          .from('matchday_results')
          .update({
            placement: result.placement,
            league_points: calculateLeaguePoints(result.placement),
            bonus_points: 0,
          })
          .eq('matchday_id', matchdayId)
          .eq('player_id', result.player_id)
          .select('player_id')
          .maybeSingle()
      : supabase
          .from('matchday_results')
          .insert({
            matchday_id: matchdayId,
            player_id: result.player_id,
            placement: result.placement,
            league_points: calculateLeaguePoints(result.placement),
            bonus_points: 0,
          })
          .select('player_id')
          .maybeSingle();
    const { data: savedResult, error: saveError } = await write;
    if (saveError) throw saveError;
    if (!savedResult) throw new Error('Nie udało się zapisać końcowego miejsca.');
  }

  const { data, error } = await supabase
    .from('matchdays')
    .update({ status: 'FINISHED' })
    .eq('id', matchdayId)
    .select('*')
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error('Nie udało się zakończyć kolejki.');
  return data;
}
