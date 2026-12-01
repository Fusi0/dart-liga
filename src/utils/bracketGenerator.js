export function rankPlayers(players, results) {
  const pointsByPlayer = new Map();
  for (const result of results) {
    if (!result.player_id) continue;
    const points = Number(result.league_points);
    pointsByPlayer.set(
      result.player_id,
      (pointsByPlayer.get(result.player_id) || 0) +
        (Number.isFinite(points) ? points : 0),
    );
  }

  return [...players].sort((a, b) => {
    const pointsDifference =
      (pointsByPlayer.get(b.id) || 0) - (pointsByPlayer.get(a.id) || 0);
    if (pointsDifference) return pointsDifference;
    const createdDifference = (a.created_at || '').localeCompare(
      b.created_at || '',
    );
    if (createdDifference) return createdDifference;
    return (a.name || '').localeCompare(b.name || '', 'pl');
  });
}

export function createBracket(orderedPlayers, playThirdPlace = true) {
  if (orderedPlayers.length < 4 || orderedPlayers.length > 8) {
    throw new RangeError('Turniej musi obejmować od 4 do 8 graczy.');
  }

  const ids = orderedPlayers.map((player) => player.id);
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
  const winnerTo = (source, target, slot) => {
    source.next_match_key = target.key;
    source.next_match_slot = slot;
  };
  const loserTo = (source, target, slot) => {
    source.loser_next_match_key = target.key;
    source.loser_next_match_slot = slot;
  };

  let semifinals;
  if (ids.length === 4) {
    semifinals = [
      add('SF1', 'Półfinał 1', 'SEMIFINAL', ids[0], ids[3]),
      add('SF2', 'Półfinał 2', 'SEMIFINAL', ids[1], ids[2]),
    ];
  } else if (ids.length === 5) {
    const qf1 = add('QF1', 'Ćwierćfinał 1', 'QUARTERFINAL', ids[1], ids[4]);
    const qf2 = add('QF2', 'Ćwierćfinał 2', 'QUARTERFINAL', ids[2], ids[3]);
    const luckyLoser = add('LL', 'Baraż Lucky Losera', 'LUCKY_LOSER');
    semifinals = [
      add('SF1', 'Półfinał 1', 'SEMIFINAL', ids[0]),
      add('SF2', 'Półfinał 2', 'SEMIFINAL'),
    ];
    winnerTo(qf1, semifinals[1], 1);
    winnerTo(qf2, semifinals[1], 2);
    loserTo(qf1, luckyLoser, 1);
    loserTo(qf2, luckyLoser, 2);
    winnerTo(luckyLoser, semifinals[0], 2);
  } else if (ids.length === 6) {
    const qf1 = add('QF1', 'Ćwierćfinał 1', 'QUARTERFINAL', ids[2], ids[5]);
    const qf2 = add('QF2', 'Ćwierćfinał 2', 'QUARTERFINAL', ids[3], ids[4]);
    semifinals = [
      add('SF1', 'Półfinał 1', 'SEMIFINAL', ids[0]),
      add('SF2', 'Półfinał 2', 'SEMIFINAL', ids[1]),
    ];
    winnerTo(qf2, semifinals[0], 2);
    winnerTo(qf1, semifinals[1], 2);
  } else if (ids.length === 7) {
    const qf1 = add('QF1', 'Ćwierćfinał 1', 'QUARTERFINAL', ids[1], ids[6]);
    const qf2 = add('QF2', 'Ćwierćfinał 2', 'QUARTERFINAL', ids[2], ids[5]);
    const qf3 = add('QF3', 'Ćwierćfinał 3', 'QUARTERFINAL', ids[3], ids[4]);
    semifinals = [
      add('SF1', 'Półfinał 1', 'SEMIFINAL', ids[0]),
      add('SF2', 'Półfinał 2', 'SEMIFINAL'),
    ];
    winnerTo(qf3, semifinals[0], 2);
    winnerTo(qf1, semifinals[1], 1);
    winnerTo(qf2, semifinals[1], 2);
  } else {
    const qf1 = add('QF1', 'Ćwierćfinał 1', 'QUARTERFINAL', ids[0], ids[7]);
    const qf2 = add('QF2', 'Ćwierćfinał 2', 'QUARTERFINAL', ids[3], ids[4]);
    const qf3 = add('QF3', 'Ćwierćfinał 3', 'QUARTERFINAL', ids[1], ids[6]);
    const qf4 = add('QF4', 'Ćwierćfinał 4', 'QUARTERFINAL', ids[2], ids[5]);
    semifinals = [
      add('SF1', 'Półfinał 1', 'SEMIFINAL'),
      add('SF2', 'Półfinał 2', 'SEMIFINAL'),
    ];
    winnerTo(qf1, semifinals[0], 1);
    winnerTo(qf2, semifinals[0], 2);
    winnerTo(qf3, semifinals[1], 1);
    winnerTo(qf4, semifinals[1], 2);
  }

  const final = add('F', 'Finał', 'FINAL');
  const thirdPlace = playThirdPlace
    ? add('P3', 'Mecz o 3. miejsce', 'THIRD_PLACE')
    : null;
  semifinals.forEach((semifinal, index) => {
    winnerTo(semifinal, final, index + 1);
    if (thirdPlace) loserTo(semifinal, thirdPlace, index + 1);
  });

  return matches;
}

function getLoser(match) {
  if (!match?.winner_id) return null;
  if (match.player1_id === match.winner_id) return match.player2_id;
  if (match.player2_id === match.winner_id) return match.player1_id;
  return null;
}

export function calculatePlacements(matches, playThirdPlace, totalPlayers) {
  const matchByKey = new Map(matches.map((match) => [match.key, match]));
  const placements = [];
  const place = (playerId, placement) => {
    if (playerId) placements.push({ player_id: playerId, placement });
  };
  const final = matchByKey.get('F');
  place(final?.winner_id, 1);
  place(getLoser(final), 2);

  if (playThirdPlace) {
    const third = matchByKey.get('P3');
    place(third?.winner_id, 3);
    place(getLoser(third), 4);
  } else {
    place(getLoser(matchByKey.get('SF1')), 3);
    place(getLoser(matchByKey.get('SF2')), 3);
  }

  if (totalPlayers === 5) {
    place(getLoser(matchByKey.get('LL')), 5);
  } else if (totalPlayers >= 6) {
    matches
      .filter((match) => match.phase === 'QUARTERFINAL')
      .forEach((match) => place(getLoser(match), 5));
  }
  return placements;
}
