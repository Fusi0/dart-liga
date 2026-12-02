import { supabase } from '../lib/supabase';
import { calculateLeaguePoints } from '../utils/leagueScoring';

function getPlayerId(player) {
  return player?.id || player?.player_id;
}

function getTurns(player) {
  return Array.isArray(player?.turns) ? player.turns : [];
}

function getPlayerTurnData(leg, playerId) {
  const legPlayers = Array.isArray(leg.turns_data) ? leg.turns_data : [];
  const player = legPlayers.find((entry) => getPlayerId(entry) === playerId);
  return getTurns(player);
}

function getLeaguePoints(result) {
  if (result.league_points !== null && result.league_points !== undefined) {
    const points = Number(result.league_points);
    if (Number.isFinite(points)) return points;
  }
  return calculateLeaguePoints(Number(result.placement));
}

function getDateValue(matchday) {
  const value = matchday.played_at || matchday.created_at;
  return value ? new Date(value).getTime() || 0 : 0;
}

function sortMatchdaysNewestFirst(matchdays) {
  return [...matchdays].sort((a, b) => getDateValue(b) - getDateValue(a));
}

function createTotals() {
  return { points: 0, darts: 0 };
}

function addTurnTotals(totals, turns) {
  for (const turn of turns) {
    totals.points += Number(turn.pointsScored) || 0;
    totals.darts += Number(turn.dartsCount) || 0;
  }
}

function getAverage(totals) {
  return totals.darts ? (totals.points / totals.darts) * 3 : 0;
}

function displayName(playerId, playerById) {
  return playerById.get(playerId)?.name ||
    playerById.get(playerId)?.nickname ||
    'Nieznany gracz';
}

function calculateMatchPlayerTotals(match, legs) {
  const player1 = createTotals();
  const player2 = createTotals();
  for (const leg of legs) {
    addTurnTotals(player1, getPlayerTurnData(leg, match.player1_id));
    addTurnTotals(player2, getPlayerTurnData(leg, match.player2_id));
  }
  return { player1, player2 };
}

function getRecords({ matches, legs, playerById, matchdayById }) {
  const totalsByPlayer = new Map();
  const oneEightyByPlayer = new Map();
  const matchById = new Map(matches.map((match) => [match.id, match]));
  const legsByMatch = new Map();

  for (const leg of legs) {
    if (!legsByMatch.has(leg.match_id)) legsByMatch.set(leg.match_id, []);
    legsByMatch.get(leg.match_id).push(leg);

    const legPlayers = Array.isArray(leg.turns_data) ? leg.turns_data : [];
    for (const player of legPlayers) {
      const playerId = getPlayerId(player);
      if (!playerId) continue;
      if (!totalsByPlayer.has(playerId)) {
        totalsByPlayer.set(playerId, createTotals());
      }
      if (!oneEightyByPlayer.has(playerId)) oneEightyByPlayer.set(playerId, 0);
      addTurnTotals(totalsByPlayer.get(playerId), getTurns(player));
      const oneEighties = getTurns(player).filter(
        (turn) => Number(turn.pointsScored) === 180 && !turn.isBust,
      ).length;
      oneEightyByPlayer.set(
        playerId,
        oneEightyByPlayer.get(playerId) + oneEighties,
      );
    }
  }

  const highFinishCandidates = legs
    .filter((leg) => Number(leg.checkout_score) > 0 && leg.winner_id)
    .map((leg) => ({
      score: Number(leg.checkout_score),
      playerId: leg.winner_id,
      playerName: displayName(leg.winner_id, playerById),
      matchdayName: matchdayById.get(matchById.get(leg.match_id)?.matchday_id)?.name,
    }))
    .sort((a, b) => b.score - a.score || a.playerName.localeCompare(b.playerName, 'pl'));

  const oneEightyLeader = [...oneEightyByPlayer.entries()]
    .map(([playerId, count]) => ({
      playerId,
      playerName: displayName(playerId, playerById),
      count,
    }))
    .filter((entry) => entry.count > 0)
    .sort((a, b) => b.count - a.count || a.playerName.localeCompare(b.playerName, 'pl'))[0] || null;

  const bestMatch = matches
    .filter((match) => match.status === 'FINISHED')
    .flatMap((match) => {
      const matchLegs = legsByMatch.get(match.id) || [];
      const { player1, player2 } = calculateMatchPlayerTotals(match, matchLegs);
      return [
        {
          match,
          playerId: match.player1_id,
          totals: player1,
        },
        {
          match,
          playerId: match.player2_id,
          totals: player2,
        },
      ];
    })
    .filter(({ playerId, totals }) => playerId && totals.darts > 0)
    .map(({ match, playerId, totals }) => ({
      playerId,
      playerName: displayName(playerId, playerById),
      average3DA: getAverage(totals),
      matchId: match.id,
      matchdayName: matchdayById.get(match.matchday_id)?.name,
      matchScore: `${Number(match.player1_legs) || 0}–${Number(match.player2_legs) || 0}`,
    }))
    .sort((a, b) => b.average3DA - a.average3DA || a.playerName.localeCompare(b.playerName, 'pl'))[0] || null;

  const fastestLeg = legs
    .filter((leg) => Number(leg.darts_thrown_winner) > 0 && leg.winner_id)
    .map((leg) => {
      const match = matchById.get(leg.match_id);
      return {
        darts: Number(leg.darts_thrown_winner),
        playerId: leg.winner_id,
        playerName: displayName(leg.winner_id, playerById),
        startingScore: Number(match?.starting_score) || null,
        matchdayName: matchdayById.get(match?.matchday_id)?.name,
      };
    })
    .sort((a, b) => a.darts - b.darts || a.playerName.localeCompare(b.playerName, 'pl'))[0] || null;

  return {
    highFinish: highFinishCandidates[0] || null,
    most180s: oneEightyLeader,
    bestMatch3DA: bestMatch,
    fastestLeg,
  };
}

export function buildLeaderboardData({
  players = [],
  matchdays = [],
  results = [],
  matches = [],
  legs = [],
}) {
  const playerById = new Map(players.map((player) => [player.id, player]));
  const matchdayById = new Map(matchdays.map((matchday) => [matchday.id, matchday]));
  const finishedMatchdays = sortMatchdaysNewestFirst(
    matchdays.filter((matchday) => matchday.status === 'FINISHED'),
  );
  const finishedMatchdayIds = new Set(finishedMatchdays.map((matchday) => matchday.id));
  const resultRows = results.filter((result) =>
    finishedMatchdayIds.has(result.matchday_id),
  );

  const standingsByPlayer = new Map(
    players
      .filter((player) => player.is_active)
      .map((player) => [
        player.id,
        {
          id: player.id,
          name: player.name,
          nickname: player.nickname,
          leaguePoints: 0,
          playedMatchdays: 0,
          wins: 0,
          podiums: 0,
          legsWon: 0,
          legsLost: 0,
          legsDiff: 0,
          overall3DA: 0,
        },
      ]),
  );
  const playedMatchdaysByPlayer = new Map();

  for (const result of resultRows) {
    const standing = standingsByPlayer.get(result.player_id);
    if (!standing) continue;
    standing.leaguePoints += getLeaguePoints(result);
    const placement = Number(result.placement);
    if (placement === 1) standing.wins += 1;
    if (placement > 0 && placement <= 3) standing.podiums += 1;
    if (!playedMatchdaysByPlayer.has(result.player_id)) {
      playedMatchdaysByPlayer.set(result.player_id, new Set());
    }
    playedMatchdaysByPlayer.get(result.player_id).add(result.matchday_id);
  }
  for (const [playerId, matchdayIds] of playedMatchdaysByPlayer) {
    standingsByPlayer.get(playerId).playedMatchdays = matchdayIds.size;
  }

  for (const match of matches) {
    const player1 = standingsByPlayer.get(match.player1_id);
    const player2 = standingsByPlayer.get(match.player2_id);
    const player1Legs = Number(match.player1_legs) || 0;
    const player2Legs = Number(match.player2_legs) || 0;
    if (player1) {
      player1.legsWon += player1Legs;
      player1.legsLost += player2Legs;
    }
    if (player2) {
      player2.legsWon += player2Legs;
      player2.legsLost += player1Legs;
    }
  }

  const seasonTotalsByPlayer = new Map();
  for (const leg of legs) {
    const legPlayers = Array.isArray(leg.turns_data) ? leg.turns_data : [];
    for (const legPlayer of legPlayers) {
      const playerId = getPlayerId(legPlayer);
      if (!playerId) continue;
      if (!seasonTotalsByPlayer.has(playerId)) {
        seasonTotalsByPlayer.set(playerId, createTotals());
      }
      addTurnTotals(seasonTotalsByPlayer.get(playerId), getTurns(legPlayer));
    }
  }
  for (const [playerId, totals] of seasonTotalsByPlayer) {
    const standing = standingsByPlayer.get(playerId);
    if (standing) standing.overall3DA = getAverage(totals);
  }

  const standings = [...standingsByPlayer.values()]
    .map((standing) => ({
      ...standing,
      legsDiff: standing.legsWon - standing.legsLost,
    }))
    .sort((a, b) =>
      b.leaguePoints - a.leaguePoints ||
      b.wins - a.wins ||
      b.overall3DA - a.overall3DA ||
      b.legsDiff - a.legsDiff ||
      a.name.localeCompare(b.name, 'pl'),
    )
    .map((standing, index) => ({ ...standing, rank: index + 1 }));

  const history = finishedMatchdays.map((matchday) => {
    const matchdayResults = resultRows
      .filter((result) => result.matchday_id === matchday.id)
      .map((result) => ({
        ...result,
        playerName: displayName(result.player_id, playerById),
        leaguePoints: getLeaguePoints(result),
      }))
      .sort((a, b) =>
        Number(a.placement) - Number(b.placement) ||
        a.playerName.localeCompare(b.playerName, 'pl'),
      );
    const matchdayMatches = matches
      .filter((match) => match.matchday_id === matchday.id)
      .sort((a, b) => (Number(a.match_order) || 0) - (Number(b.match_order) || 0))
      .map((match) => {
        const { player1, player2 } = calculateMatchPlayerTotals(
          match,
          legs.filter((leg) => leg.match_id === match.id),
        );
        return {
          ...match,
          player1Name: displayName(match.player1_id, playerById),
          player2Name: displayName(match.player2_id, playerById),
          player1Average3DA: getAverage(player1),
          player2Average3DA: getAverage(player2),
        };
      });
    return {
      ...matchday,
      results: matchdayResults,
      matches: matchdayMatches,
      participantCount: matchdayResults.length,
    };
  });

  return {
    players: players.filter((player) => player.is_active),
    standings,
    records: getRecords({ matches, legs, playerById, matchdayById }),
    history,
    results: resultRows,
    matchdays,
  };
}

export async function fetchLeaderboardData() {
  const [playersResponse, matchdaysResponse, resultsResponse, matchesResponse, legsResponse] =
    await Promise.all([
      supabase.from('players').select('*'),
      supabase.from('matchdays').select('*'),
      supabase.from('matchday_results').select('*'),
      supabase.from('matches').select('*'),
      supabase.from('legs').select('*'),
    ]);

  const queryError = [
    playersResponse.error,
    matchdaysResponse.error,
    resultsResponse.error,
    matchesResponse.error,
    legsResponse.error,
  ].find(Boolean);
  if (queryError) throw queryError;

  return buildLeaderboardData({
    players: playersResponse.data || [],
    matchdays: matchdaysResponse.data || [],
    results: resultsResponse.data || [],
    matches: matchesResponse.data || [],
    legs: legsResponse.data || [],
  });
}
