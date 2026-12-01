export function summarizeTurns(turns = []) {
  const totals = turns.reduce(
    (result, turn) => ({
      points: result.points + (Number(turn.pointsScored) || 0),
      darts: result.darts + (Number(turn.dartsCount) || 0),
    }),
    { points: 0, darts: 0 },
  );
  return {
    ...totals,
    average3DA: totals.darts ? (totals.points / totals.darts) * 3 : 0,
  };
}

export function playerTurnsFromLegs(legs, playerId) {
  return legs.flatMap((leg) => {
    const players = Array.isArray(leg.turns_data) ? leg.turns_data : [];
    const player = players.find((entry) => entry.id === playerId);
    return player?.turns || [];
  });
}

export function calculatePlayerAverages({
  playerId,
  matchId,
  matchdayId,
  legs,
  currentPlayers = [],
}) {
  const currentPlayer = currentPlayers.find((player) => player.id === playerId);
  const currentTurns = currentPlayer?.turns || [];
  const matchLegs = legs.filter((leg) => leg.match_id === matchId);
  const todayLegs = legs.filter((leg) => leg.matchday_id === matchdayId);
  return {
    match: summarizeTurns([
      ...playerTurnsFromLegs(matchLegs, playerId),
      ...currentTurns,
    ]).average3DA,
    today: summarizeTurns([
      ...playerTurnsFromLegs(todayLegs, playerId),
      ...currentTurns,
    ]).average3DA,
    overall: summarizeTurns([
      ...playerTurnsFromLegs(legs, playerId),
      ...currentTurns,
    ]).average3DA,
  };
}

export function calculateLeaguePoints(placement, totalPlayers) {
  void placement;
  void totalPlayers;
  return null;
}
