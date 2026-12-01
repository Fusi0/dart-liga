export const CHECKOUT_MODES = {
  DOUBLE_OUT: 'DOUBLE_OUT',
  STRAIGHT_OUT: 'STRAIGHT_OUT',
};

export function calculateLeaguePoints(placement, totalPlayers) {
  void placement;
  void totalPlayers;
  return null;
}

export function rankPlayers(players, results) {
  const historyByPlayer = new Map();

  for (const result of results) {
    if (!result.player_id) continue;
    const points = Number(result.league_points);
    const total = historyByPlayer.get(result.player_id) || 0;
    historyByPlayer.set(
      result.player_id,
      total + (Number.isFinite(points) ? points : 0),
    );
  }

  return [...players].sort((a, b) => {
    const pointsA = historyByPlayer.get(a.id) || 0;
    const pointsB = historyByPlayer.get(b.id) || 0;
    if (pointsA !== pointsB) return pointsB - pointsA;

    const createdA = a.created_at || '';
    const createdB = b.created_at || '';
    if (createdA !== createdB) return createdA.localeCompare(createdB);
    return (a.name || '').localeCompare(b.name || '', 'pl');
  });
}

export function createBracket(orderedPlayers, playThirdPlace = true) {
  const playerIds = orderedPlayers.map((player) => player.id);
  const matches = [];
  const add = (key, label, phase, player1Id = null, player2Id = null) => {
    const match = {
      key,
      label,
      phase,
      player1_id: player1Id,
      player2_id: player2Id,
      next_match_key: null,
      next_match_slot: null,
      loser_next_match_key: null,
      loser_next_match_slot: null,
    };
    matches.push(match);
    return match;
  };
  const linkWinner = (source, target, slot) => {
    source.next_match_key = target.key;
    source.next_match_slot = slot;
  };
  const linkLoser = (source, target, slot) => {
    source.loser_next_match_key = target.key;
    source.loser_next_match_slot = slot;
  };

  let semifinals;
  if (playerIds.length === 4) {
    semifinals = [
      add('SF1', 'Półfinał 1', 'SEMIFINAL', playerIds[0], playerIds[3]),
      add('SF2', 'Półfinał 2', 'SEMIFINAL', playerIds[1], playerIds[2]),
    ];
  } else if (playerIds.length === 5) {
    const qf1 = add('QF1', 'Ćwierćfinał 1', 'QUARTERFINAL', playerIds[1], playerIds[4]);
    const qf2 = add('QF2', 'Ćwierćfinał 2', 'QUARTERFINAL', playerIds[2], playerIds[3]);
    const luckyLoser = add('LL', 'Baraż Lucky Losera', 'LUCKY_LOSER');
    semifinals = [
      add('SF1', 'Półfinał 1', 'SEMIFINAL', playerIds[0]),
      add('SF2', 'Półfinał 2', 'SEMIFINAL'),
    ];
    linkWinner(qf1, semifinals[1], 1);
    linkWinner(qf2, semifinals[1], 2);
    linkLoser(qf1, luckyLoser, 1);
    linkLoser(qf2, luckyLoser, 2);
    linkWinner(luckyLoser, semifinals[0], 2);
  } else if (playerIds.length === 6) {
    const qf1 = add('QF1', 'Ćwierćfinał 1', 'QUARTERFINAL', playerIds[2], playerIds[5]);
    const qf2 = add('QF2', 'Ćwierćfinał 2', 'QUARTERFINAL', playerIds[3], playerIds[4]);
    semifinals = [
      add('SF1', 'Półfinał 1', 'SEMIFINAL', playerIds[0]),
      add('SF2', 'Półfinał 2', 'SEMIFINAL', playerIds[1]),
    ];
    linkWinner(qf2, semifinals[0], 2);
    linkWinner(qf1, semifinals[1], 2);
  } else if (playerIds.length === 7) {
    const qf1 = add('QF1', 'Ćwierćfinał 1', 'QUARTERFINAL', playerIds[1], playerIds[6]);
    const qf2 = add('QF2', 'Ćwierćfinał 2', 'QUARTERFINAL', playerIds[2], playerIds[5]);
    const qf3 = add('QF3', 'Ćwierćfinał 3', 'QUARTERFINAL', playerIds[3], playerIds[4]);
    semifinals = [
      add('SF1', 'Półfinał 1', 'SEMIFINAL', playerIds[0]),
      add('SF2', 'Półfinał 2', 'SEMIFINAL'),
    ];
    linkWinner(qf3, semifinals[0], 2);
    linkWinner(qf1, semifinals[1], 1);
    linkWinner(qf2, semifinals[1], 2);
  } else if (playerIds.length === 8) {
    const qf1 = add('QF1', 'Ćwierćfinał 1', 'QUARTERFINAL', playerIds[0], playerIds[7]);
    const qf2 = add('QF2', 'Ćwierćfinał 2', 'QUARTERFINAL', playerIds[3], playerIds[4]);
    const qf3 = add('QF3', 'Ćwierćfinał 3', 'QUARTERFINAL', playerIds[1], playerIds[6]);
    const qf4 = add('QF4', 'Ćwierćfinał 4', 'QUARTERFINAL', playerIds[2], playerIds[5]);
    semifinals = [
      add('SF1', 'Półfinał 1', 'SEMIFINAL'),
      add('SF2', 'Półfinał 2', 'SEMIFINAL'),
    ];
    linkWinner(qf1, semifinals[0], 1);
    linkWinner(qf2, semifinals[0], 2);
    linkWinner(qf3, semifinals[1], 1);
    linkWinner(qf4, semifinals[1], 2);
  } else {
    throw new RangeError('Turniej musi obejmować od 4 do 8 graczy.');
  }

  const final = add('F', 'Finał', 'FINAL');
  const thirdPlace = playThirdPlace
    ? add('P3', 'Mecz o 3. miejsce', 'THIRD_PLACE')
    : null;

  semifinals.forEach((semifinal, index) => {
    linkWinner(semifinal, final, index + 1);
    if (thirdPlace) linkLoser(semifinal, thirdPlace, index + 1);
  });

  return matches;
}

function getLoser(match) {
  if (!match.winner_id) return null;
  if (match.player1_id === match.winner_id) return match.player2_id;
  if (match.player2_id === match.winner_id) return match.player1_id;
  return null;
}

export function calculatePlacements(matches, playThirdPlace, totalPlayers) {
  const matchByKey = new Map(matches.map((match) => [match.key, match]));
  const placements = [];
  const addPlacement = (playerId, placement) => {
    if (playerId) placements.push({ player_id: playerId, placement });
  };

  const final = matchByKey.get('F');
  addPlacement(final?.winner_id, 1);
  addPlacement(final ? getLoser(final) : null, 2);

  if (playThirdPlace) {
    const thirdPlace = matchByKey.get('P3');
    addPlacement(thirdPlace?.winner_id, 3);
    addPlacement(thirdPlace ? getLoser(thirdPlace) : null, 4);
  } else {
    addPlacement(getLoser(matchByKey.get('SF1')), 3);
    addPlacement(getLoser(matchByKey.get('SF2')), 3);
  }

  if (totalPlayers === 5) {
    addPlacement(getLoser(matchByKey.get('LL')), 5);
  } else if (totalPlayers >= 6) {
    for (const match of matches.filter((item) => item.phase === 'QUARTERFINAL')) {
      addPlacement(getLoser(match), 5);
    }
  }

  return placements;
}
