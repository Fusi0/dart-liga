export function rankPlayers(players, results, standings = []) {
  const statisticsByPlayer = new Map();
  for (const result of results) {
    if (!result.player_id) continue;
    const points = Number(result.league_points);
    if (!statisticsByPlayer.has(result.player_id)) {
      statisticsByPlayer.set(result.player_id, { points: 0, wins: 0 });
    }
    const stats = statisticsByPlayer.get(result.player_id);
    stats.points += Number.isFinite(points) ? points : 0;
    if (Number(result.placement) === 1) stats.wins += 1;
  }

  const standingsByPlayer = new Map(
    standings.map((standing) => [standing.id || standing.player_id, standing]),
  );
  return [...players].sort((a, b) => {
    const aStanding = standingsByPlayer.get(a.id);
    const bStanding = standingsByPlayer.get(b.id);
    const aStats = statisticsByPlayer.get(a.id) || { points: 0, wins: 0 };
    const bStats = statisticsByPlayer.get(b.id) || { points: 0, wins: 0 };
    const pointsDifference =
      Number(bStanding?.leaguePoints ?? bStats.points) -
      Number(aStanding?.leaguePoints ?? aStats.points);
    if (pointsDifference) return pointsDifference;
    const winsDifference =
      Number(bStanding?.wins ?? bStats.wins) -
      Number(aStanding?.wins ?? aStats.wins);
    if (winsDifference) return winsDifference;
    const averageDifference =
      Number(bStanding?.overall3DA || 0) - Number(aStanding?.overall3DA || 0);
    if (averageDifference) return averageDifference;
    const legsDifference =
      Number(bStanding?.legsDiff || 0) - Number(aStanding?.legsDiff || 0);
    if (legsDifference) return legsDifference;
    return (a.name || '').localeCompare(b.name || '', 'pl');
  });
}

export function createBracket(orderedPlayers, playThirdPlace = true) {
  if (orderedPlayers.length < 4 || orderedPlayers.length > 16) {
    throw new RangeError('Turniej musi obejmować od 4 do 16 graczy.');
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
  } else if (ids.length === 8) {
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
  } else {
    const quarterfinals = [
      add('QF1', 'Ćwierćfinał 1', 'QUARTERFINAL'),
      add('QF2', 'Ćwierćfinał 2', 'QUARTERFINAL'),
      add('QF3', 'Ćwierćfinał 3', 'QUARTERFINAL'),
      add('QF4', 'Ćwierćfinał 4', 'QUARTERFINAL'),
    ];
    const entrySlots = [
      [1, 16, 0, 1],
      [8, 9, 0, 2],
      [4, 13, 1, 1],
      [5, 12, 1, 2],
      [2, 15, 2, 1],
      [7, 10, 2, 2],
      [3, 14, 3, 1],
      [6, 11, 3, 2],
    ];
    let prelimIndex = 0;
    for (const [firstSeed, secondSeed, quarterfinalIndex, slot] of entrySlots) {
      const quarterfinal = quarterfinals[quarterfinalIndex];
      if (secondSeed > ids.length) {
        quarterfinal[`player${slot}_id`] = ids[firstSeed - 1];
        continue;
      }

      prelimIndex += 1;
      const prelim = add(
        `PRE${prelimIndex}`,
        `Runda wstępna ${prelimIndex}`,
        'PRELIM',
        ids[firstSeed - 1],
        ids[secondSeed - 1],
      );
      winnerTo(prelim, quarterfinal, slot);
    }

    semifinals = [
      add('SF1', 'Półfinał 1', 'SEMIFINAL'),
      add('SF2', 'Półfinał 2', 'SEMIFINAL'),
    ];
    winnerTo(quarterfinals[0], semifinals[0], 1);
    winnerTo(quarterfinals[1], semifinals[0], 2);
    winnerTo(quarterfinals[2], semifinals[1], 1);
    winnerTo(quarterfinals[3], semifinals[1], 2);
  }

  const final = add('F', 'Finał', 'FINAL');
  const thirdPlace = playThirdPlace
    ? add('P3', 'Mecz o 3. miejsce', 'THIRD_PLACE')
    : null;
  semifinals.forEach((semifinal, index) => {
    winnerTo(semifinal, final, index + 1);
    if (thirdPlace) loserTo(semifinal, thirdPlace, index + 1);
  });

  if (ids.length >= 9) {
    return [
      ...matches.filter((match) => match.phase === 'PRELIM'),
      ...matches.filter((match) => match.phase !== 'PRELIM'),
    ];
  }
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
      .filter((match) => (match.phase || match.stage) === 'QUARTERFINAL')
      .forEach((match) => place(getLoser(match), 5));
  }
  matches
    .filter((match) => (match.phase || match.stage) === 'PRELIM')
    .forEach((match) => place(getLoser(match), 9));
  return placements;
}
