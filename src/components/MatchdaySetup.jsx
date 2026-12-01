import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabase';
import {
  calculatePlacements,
  createBracket,
  rankPlayers,
} from '../utils/tournament';
import {
  createLegState,
  throwDart,
  undoLastDart,
} from '../utils/dartsEngine';

const STARTING_SCORES = [301, 401, 501];
const BEST_OF_OPTIONS = [1, 3, 5];

function getErrorMessage(error) {
  return error?.message || 'Wystąpił nieoczekiwany błąd.';
}

function getBestOf(phase, bestOf) {
  if (phase === 'QUARTERFINAL' || phase === 'LUCKY_LOSER') {
    return bestOf.quarterfinal;
  }
  if (phase === 'SEMIFINAL') return bestOf.semifinal;
  return bestOf.final;
}

function playerLabel(playerId, playerById) {
  return playerId ? playerById.get(playerId)?.name || 'Nieznany gracz' : 'Oczekuje na awans';
}

function MatchdaySetup() {
  const [players, setPlayers] = useState([]);
  const [results, setResults] = useState([]);
  const [activeMatchday, setActiveMatchday] = useState(null);
  const [activeMatches, setActiveMatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [selectedIds, setSelectedIds] = useState([]);
  const [startingScore, setStartingScore] = useState(501);
  const [checkoutMode, setCheckoutMode] = useState('DOUBLE_OUT');
  const [bestOf, setBestOf] = useState({
    quarterfinal: 1,
    semifinal: 3,
    final: 5,
  });
  const [playThirdPlace, setPlayThirdPlace] = useState(true);
  const [slotOverrides, setSlotOverrides] = useState({});
  const [selectedSlot, setSelectedSlot] = useState('');
  const [legMatchId, setLegMatchId] = useState(null);
  const [legState, setLegState] = useState(null);
  const [legPendingSave, setLegPendingSave] = useState(null);
  const [dartScore, setDartScore] = useState('');
  const [dartIsDouble, setDartIsDouble] = useState(false);

  const fetchData = useCallback(async () => {
    const [playersResponse, resultsResponse, matchdayResponse] =
      await Promise.all([
        supabase
          .from('players')
          .select('*')
          .eq('is_active', true)
          .order('name'),
        supabase.from('matchday_results').select('*'),
        supabase
          .from('matchdays')
          .select('*')
          .eq('status', 'IN_PROGRESS')
          .limit(1)
          .maybeSingle(),
      ]);
    if (playersResponse.error) throw playersResponse.error;
    if (resultsResponse.error) throw resultsResponse.error;
    if (matchdayResponse.error) throw matchdayResponse.error;

    const matchday = matchdayResponse.data;
    let activeMatches = [];
    if (matchday) {
      const { data, error: matchesError } = await supabase
        .from('matches')
        .select('*')
        .eq('matchday_id', matchday.id);
      if (matchesError) throw matchesError;
      activeMatches = (matchday.config?.bracket || []).map((descriptor) => ({
        ...descriptor,
        ...(data || []).find((match) => match.id === descriptor.id),
      }));
    }

    return {
      players: playersResponse.data || [],
      results: resultsResponse.data || [],
      matchday,
      activeMatches,
    };
  }, []);

  useEffect(() => {
    let isCurrent = true;
    fetchData()
      .then((data) => {
        if (!isCurrent) return;
        setPlayers(data.players);
        setResults(data.results);
        setActiveMatchday(data.matchday);
        setActiveMatches(data.activeMatches);
      })
      .catch((loadError) => {
        if (isCurrent) {
          setError(`Nie udało się wczytać danych: ${getErrorMessage(loadError)}`);
        }
      })
      .finally(() => {
        if (isCurrent) setLoading(false);
      });

    return () => {
      isCurrent = false;
    };
  }, [fetchData]);

  async function refreshData() {
    setLoading(true);
    setError('');
    try {
      const data = await fetchData();
      setPlayers(data.players);
      setResults(data.results);
      setActiveMatchday(data.matchday);
      setActiveMatches(data.activeMatches);
    } catch (loadError) {
      setError(`Nie udało się wczytać danych: ${getErrorMessage(loadError)}`);
    } finally {
      setLoading(false);
    }
  }

  const rankedPlayers = useMemo(
    () => rankPlayers(players, results),
    [players, results],
  );
  const selectedPlayers = useMemo(
    () => rankedPlayers.filter((player) => selectedIds.includes(player.id)),
    [rankedPlayers, selectedIds],
  );
  const baseBracket = useMemo(
    () =>
      selectedPlayers.length >= 4
        ? createBracket(selectedPlayers, playThirdPlace)
        : [],
    [selectedPlayers, playThirdPlace],
  );
  const previewBracket = useMemo(
    () =>
      baseBracket.map((match) => ({
        ...match,
        player1_id: slotOverrides[`${match.key}:1`] ?? match.player1_id,
        player2_id: slotOverrides[`${match.key}:2`] ?? match.player2_id,
      })),
    [baseBracket, slotOverrides],
  );
  const playerById = useMemo(
    () => new Map(players.map((player) => [player.id, player])),
    [players],
  );

  function togglePlayer(playerId) {
    setError('');
    setNotice('');
    setSelectedSlot('');
    setSlotOverrides({});
    if (!selectedIds.includes(playerId) && selectedIds.length >= 8) {
      setError('W turnieju może wystąpić maksymalnie 8 graczy.');
      return;
    }
    setSelectedIds((current) => {
      if (current.includes(playerId)) {
        return current.filter((id) => id !== playerId);
      }
      return [...current, playerId];
    });
  }

  function selectBracketSlot(slotKey, playerId) {
    if (!playerId) return;
    if (!selectedSlot) {
      setSelectedSlot(slotKey);
      return;
    }
    if (selectedSlot === slotKey) {
      setSelectedSlot('');
      return;
    }

    const [firstMatch, firstSlot] = selectedSlot.split(':');
    const [secondMatch, secondSlot] = slotKey.split(':');
    const first = previewBracket.find((match) => match.key === firstMatch);
    const second = previewBracket.find((match) => match.key === secondMatch);
    const firstPlayer = first?.[`player${firstSlot}_id`];
    const secondPlayer = second?.[`player${secondSlot}_id`];

    setSlotOverrides((current) => ({
      ...current,
      [selectedSlot]: secondPlayer,
      [slotKey]: firstPlayer,
    }));
    setSelectedSlot('');
  }

  async function startTournament() {
    setError('');
    setNotice('');
    if (selectedPlayers.length < 4 || selectedPlayers.length > 8) {
      setError('Wybierz od 4 do 8 obecnych graczy.');
      return;
    }

    setSaving(true);
    const matchdayId = crypto.randomUUID();
    const matchIds = new Map(
      previewBracket.map((match) => [match.key, crypto.randomUUID()]),
    );
    const bestOfValues = { ...bestOf };
    const bracketConfig = previewBracket.map((match) => ({
      ...match,
      id: matchIds.get(match.key),
      next_match_id: match.next_match_key
        ? matchIds.get(match.next_match_key)
        : null,
      loser_next_match_id: match.loser_next_match_key
        ? matchIds.get(match.loser_next_match_key)
        : null,
    }));
    const config = {
      checkoutMode,
      bestOf: bestOfValues,
      playThirdPlace,
      playerIds: selectedPlayers.map((player) => player.id),
      bracket: bracketConfig,
    };
    const matchRows = bracketConfig.map((match, index) => ({
      id: match.id,
      matchday_id: matchdayId,
      stage: match.phase,
      match_order: index + 1,
      player1_id: match.player1_id,
      player2_id: match.player2_id,
      player1_legs: 0,
      player2_legs: 0,
      status: 'SCHEDULED',
      starting_score: startingScore,
      checkout_mode: checkoutMode,
      best_of: getBestOf(match.phase, bestOfValues),
      next_match_id: match.next_match_id,
      next_match_slot: match.next_match_slot,
      loser_next_match_id: match.loser_next_match_id,
      loser_next_match_slot: match.loser_next_match_slot,
    }));

    try {
      const { error: matchdayError } = await supabase.from('matchdays').insert({
        id: matchdayId,
        name: `Kolejka ${new Intl.DateTimeFormat('pl-PL').format(new Date())}`,
        status: 'IN_PROGRESS',
        default_starting_score: startingScore,
        default_checkout_mode: checkoutMode,
        default_best_of: bestOfValues.final,
        config,
      });
      if (matchdayError) throw matchdayError;

      const { error: insertMatchesError } = await supabase
        .from('matches')
        .insert(matchRows);
      if (insertMatchesError) {
        const { error: cleanupError } = await supabase
          .from('matchdays')
          .delete()
          .eq('id', matchdayId);
        if (cleanupError) {
          throw new Error(
            `Zapis meczów nie powiódł się (${insertMatchesError.message}), a usunięcie pustej kolejki również się nie powiodło (${cleanupError.message}).`,
          );
        }
        throw insertMatchesError;
      }

      const matchday = { id: matchdayId, status: 'IN_PROGRESS', config };
      setActiveMatchday(matchday);
      setActiveMatches(
        bracketConfig.map((match, index) => ({
          ...match,
          ...matchRows[index],
        })),
      );
      setNotice('Turniej rozpoczęty. Rozegraj mecze, aby zapisywać wyniki legów.');
    } catch (startError) {
      setError(`Nie udało się rozpocząć turnieju: ${getErrorMessage(startError)}`);
    } finally {
      setSaving(false);
    }
  }

  async function finalizeMatchday(updatedMatches) {
    const placements = calculatePlacements(
      updatedMatches,
      activeMatchday.config.playThirdPlace,
      activeMatchday.config.playerIds.length,
    );
    if (placements.length !== activeMatchday.config.playerIds.length) {
      throw new Error('Nie udało się wyznaczyć miejsca każdego gracza.');
    }

    for (const result of placements) {
      const { data: existing, error: lookupError } = await supabase
        .from('matchday_results')
        .select('player_id')
        .eq('matchday_id', activeMatchday.id)
        .eq('player_id', result.player_id)
        .maybeSingle();
      if (lookupError) throw lookupError;

      const query = existing
        ? supabase
            .from('matchday_results')
            .update({ placement: result.placement })
            .eq('matchday_id', activeMatchday.id)
            .eq('player_id', result.player_id)
            .select('player_id')
            .maybeSingle()
        : supabase.from('matchday_results').insert({
            matchday_id: activeMatchday.id,
            player_id: result.player_id,
            placement: result.placement,
          }).select('player_id').maybeSingle();
      const { data: savedResult, error: resultError } = await query;
      if (resultError) throw resultError;
      if (!savedResult) throw new Error('Wynik gracza nie został zapisany.');
    }

    const { data: finishedMatchday, error: finishError } = await supabase
      .from('matchdays')
      .update({ status: 'FINISHED' })
      .eq('id', activeMatchday.id)
      .select('id')
      .maybeSingle();
    if (finishError) throw finishError;
    if (!finishedMatchday) throw new Error('Kolejka nie została oznaczona jako zakończona.');

    setActiveMatchday(null);
    setActiveMatches([]);
    setResults((current) => [
      ...current.filter((result) => result.matchday_id !== activeMatchday.id),
      ...placements.map((result) => ({
        ...result,
        matchday_id: activeMatchday.id,
      })),
    ]);
    setNotice('Kolejka zakończona. Końcowe miejsca zapisano w wynikach.');
  }

  async function startLeg(match) {
    if (legMatchId || match.status === 'FINISHED') return;
    setSaving(true);
    setError('');
    try {
      if (match.status !== 'IN_PROGRESS') {
        const { data: updatedMatch, error: updateError } = await supabase
          .from('matches')
          .update({ status: 'IN_PROGRESS' })
          .eq('id', match.id)
          .select('id')
          .maybeSingle();
        if (updateError) throw updateError;
        if (!updatedMatch) {
          throw new Error('Nie udało się rozpocząć meczu.');
        }
        setActiveMatches((current) =>
          current.map((item) =>
            item.id === match.id ? { ...item, status: 'IN_PROGRESS' } : item,
          ),
        );
      }

      const playersForLeg = [
        {
          id: match.player1_id,
          name: playerById.get(match.player1_id)?.name,
          legsWon: match.player1_legs || 0,
        },
        {
          id: match.player2_id,
          name: playerById.get(match.player2_id)?.name,
          legsWon: match.player2_legs || 0,
        },
      ];
      const completedLegs =
        (match.player1_legs || 0) + (match.player2_legs || 0);
      setLegMatchId(match.id);
      setLegPendingSave(null);
      setLegState(
        createLegState(
          match.starting_score,
          match.checkout_mode,
          playersForLeg,
          completedLegs % 2,
        ),
      );
      setDartScore('');
      setDartIsDouble(false);
      setNotice('');
    } catch (startError) {
      setError(`Nie udało się rozpocząć lega: ${getErrorMessage(startError)}`);
    } finally {
      setSaving(false);
    }
  }

  async function advanceFinishedMatch(match, winnerId) {
    const loserId =
      match.player1_id === winnerId ? match.player2_id : match.player1_id;
    const advances = [];
    if (match.next_match_id && match.next_match_slot) {
      advances.push({
        matchId: match.next_match_id,
        slot: match.next_match_slot,
        playerId: winnerId,
      });
    }
    if (match.loser_next_match_id && match.loser_next_match_slot) {
      advances.push({
        matchId: match.loser_next_match_id,
        slot: match.loser_next_match_slot,
        playerId: loserId,
      });
    }

    for (const advance of advances) {
      const target = activeMatches.find((item) => item.id === advance.matchId);
      if (!target) throw new Error('Nie znaleziono meczu docelowego awansu.');
      const slotColumn =
        advance.slot === 1 ? 'player1_id' : 'player2_id';
      const { data: advancedMatch, error: advanceError } = await supabase
        .from('matches')
        .update({ [slotColumn]: advance.playerId })
        .eq('id', advance.matchId)
        .select('id')
        .maybeSingle();
      if (advanceError) throw advanceError;
      if (!advancedMatch) {
        throw new Error('Gracz nie został awansowany do kolejnego meczu.');
      }
    }

    const data = await fetchData();
    setActiveMatchday(data.matchday);
    setActiveMatches(data.activeMatches);
    if (data.activeMatches.every((item) => item.status === 'FINISHED')) {
      await finalizeMatchday(data.activeMatches);
    } else {
      setNotice('Mecz zakończony. Zwycięzca awansował do kolejnej rundy.');
    }
  }

  async function persistCompletedLeg(pendingLeg) {
    setSaving(true);
    setError('');
    const match = activeMatches.find((item) => item.id === pendingLeg.matchId);
    if (!match) {
      setError('Nie znaleziono meczu dla zapisywanego lega.');
      setSaving(false);
      return;
    }

    const state = pendingLeg.state;
    if (!state.isFinished || state.winnerIndex == null) {
      setError('Zapis lega wymaga zakończonego lega ze zwycięzcą.');
      setSaving(false);
      return;
    }
    const winningPlayer = state.players[state.winnerIndex];
    const player1Legs = (match.player1_legs || 0) + (match.player1_id === winningPlayer.id ? 1 : 0);
    const player2Legs = (match.player2_legs || 0) + (match.player2_id === winningPlayer.id ? 1 : 0);
    const legsToWin = Math.floor(match.best_of / 2) + 1;
    const matchFinished =
      player1Legs >= legsToWin || player2Legs >= legsToWin;
    const winningId = matchFinished ? winningPlayer.id : null;
    const legNumber = (match.player1_legs || 0) + (match.player2_legs || 0) + 1;

    try {
      const { data: existingLeg, error: legLookupError } = await supabase
        .from('legs')
        .select('id')
        .eq('id', pendingLeg.id)
        .maybeSingle();
      if (legLookupError) throw legLookupError;

      if (!existingLeg) {
        const { data: savedLeg, error: legInsertError } = await supabase
          .from('legs')
          .insert({
            id: pendingLeg.id,
            match_id: match.id,
            leg_number: legNumber,
            starting_player_id: state.players[state.startingPlayerIndex].id,
            winner_id: winningPlayer.id,
            checkout_score: state.lastEvent?.checkoutPoints ?? null,
            darts_thrown_winner: winningPlayer.dartsThrown,
            dart_log: state.dartLog,
            turns_data: state.players,
          })
          .select('id')
          .maybeSingle();
        if (legInsertError) throw legInsertError;
        if (!savedLeg) throw new Error('Zapis lega nie został potwierdzony.');
      }

      const { data: currentMatch, error: matchLookupError } = await supabase
        .from('matches')
        .select('player1_legs, player2_legs, winner_id, status')
        .eq('id', match.id)
        .maybeSingle();
      if (matchLookupError) throw matchLookupError;
      if (!currentMatch) throw new Error('Nie znaleziono meczu w bazie danych.');

      const alreadyUpdated =
        currentMatch.player1_legs === player1Legs &&
        currentMatch.player2_legs === player2Legs &&
        (matchFinished
          ? currentMatch.winner_id === winningId &&
            currentMatch.status === 'FINISHED'
          : currentMatch.status === 'IN_PROGRESS');
      if (!alreadyUpdated) {
        const wasUnchanged =
          currentMatch.player1_legs === (match.player1_legs || 0) &&
          currentMatch.player2_legs === (match.player2_legs || 0);
        if (!wasUnchanged) {
          throw new Error('Wynik meczu zmienił się równolegle. Odśwież drabinkę.');
        }

        const { data: updatedMatch, error: updateError } = await supabase
          .from('matches')
          .update({
            player1_legs: player1Legs,
            player2_legs: player2Legs,
            winner_id: winningId,
            status: matchFinished ? 'FINISHED' : 'IN_PROGRESS',
          })
          .eq('id', match.id)
          .select('id')
          .maybeSingle();
        if (updateError) throw updateError;
        if (!updatedMatch) {
          throw new Error('Nie udało się zaktualizować wyniku meczu.');
        }
      }

      const refreshed = await fetchData();
      setActiveMatchday(refreshed.matchday);
      setActiveMatches(refreshed.activeMatches);
      setLegPendingSave(null);
      setLegState(null);
      setLegMatchId(null);
      setDartScore('');
      setDartIsDouble(false);

      if (matchFinished) {
        try {
          const updatedMatch = refreshed.activeMatches.find(
            (item) => item.id === match.id,
          );
          await advanceFinishedMatch(updatedMatch, winningId);
        } catch (advanceError) {
          setError(
            `Leg i wynik meczu zapisano, ale awans nie powiódł się: ${getErrorMessage(advanceError)}. Użyj „Ponów awans”.`,
          );
        }
      } else {
        setNotice(
          `Leg ${legNumber} zapisany. Wynik: ${player1Legs}–${player2Legs}.`,
        );
      }
    } catch (saveError) {
      setLegPendingSave(pendingLeg);
      setError(
        `Nie udało się zapisać lega lub wyniku meczu: ${getErrorMessage(saveError)}. Możesz ponowić zapis.`,
      );
      try {
        const refreshed = await fetchData();
        setActiveMatchday(refreshed.matchday);
        setActiveMatches(refreshed.activeMatches);
      } catch (refreshError) {
        setError(
          `Błąd zapisu: ${getErrorMessage(saveError)}. Odświeżenie również nie powiodło się: ${getErrorMessage(refreshError)}`,
        );
      }
    } finally {
      setSaving(false);
    }
  }

  async function addDart(event) {
    event.preventDefault();
    if (!legState || dartScore.trim() === '') return;
    try {
      const nextState = throwDart(legState, {
        score: Number(dartScore),
        isDouble: dartIsDouble,
      });
      setLegState(nextState);
      setDartScore('');
      setDartIsDouble(false);
      if (nextState.isFinished) {
        const pendingLeg = {
          id: crypto.randomUUID(),
          matchId: legMatchId,
          state: nextState,
        };
        setLegPendingSave(pendingLeg);
        await persistCompletedLeg(pendingLeg);
      }
    } catch (throwError) {
      setError(getErrorMessage(throwError));
    }
  }

  function undoDart() {
    if (legState && !legState.isFinished) {
      setLegState(undoLastDart(legState));
      setError('');
    }
  }

  async function retryAdvance(match) {
    setSaving(true);
    setError('');
    try {
      await advanceFinishedMatch(match, match.winner_id);
    } catch (advanceError) {
      setError(
        `Nie udało się ponowić awansu: ${getErrorMessage(advanceError)}`,
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <p className="mx-auto max-w-5xl py-16 text-center text-slate-400">Ładowanie kolejki ligowej…</p>;
  }

  if (activeMatchday) {
    const finishedCount = activeMatches.filter(
      (match) => match.status === 'FINISHED',
    ).length;
    return (
      <section className="mx-auto max-w-5xl space-y-6 py-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-emerald-400">Wieczór turniejowy</p>
            <h1 className="mt-2 text-3xl font-bold text-white">Trwająca kolejka</h1>
          </div>
          <div className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-sm text-slate-300">
            {finishedCount} / {activeMatches.length} meczów zakończonych
          </div>
        </div>
        {(error || notice) && (
          <p className={`rounded-xl border px-4 py-3 text-sm ${error ? 'border-red-900 bg-red-950/60 text-red-300' : 'border-emerald-900 bg-emerald-950/50 text-emerald-300'}`}>
            {error || notice}
          </p>
        )}
        {activeMatches.length > 0 &&
          activeMatches.every((match) => match.status === 'FINISHED') && (
            <button
              type="button"
              disabled={saving}
              onClick={async () => {
                setSaving(true);
                setError('');
                try {
                  await finalizeMatchday(activeMatches);
                } catch (finalizeError) {
                  setError(
                    `Nie udało się zapisać końcowych miejsc: ${getErrorMessage(finalizeError)}`,
                  );
                } finally {
                  setSaving(false);
                }
              }}
              className="rounded-lg border border-amber-700 px-4 py-2 text-sm font-medium text-amber-300 hover:bg-amber-950/50 disabled:opacity-50"
            >
              Ponów zapis końcowych miejsc
            </button>
          )}
        <div className="grid gap-3 md:grid-cols-2">
          {activeMatches.map((match) => {
            const ready = Boolean(match.player1_id && match.player2_id);
            const isFinished = match.status === 'FINISHED';
            const isInProgress = match.status === 'IN_PROGRESS' || legMatchId === match.id;
            const needsRetry =
              isFinished && (match.next_match_id || match.loser_next_match_id);
            const isLegOpen = legMatchId === match.id && legState;
            const activePlayer = isLegOpen
              ? legState.players[legState.currentPlayerIndex]
              : null;
            return (
              <article key={match.id} className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-widest text-emerald-400">{match.label}</p>
                    <h2 className="mt-1 text-lg font-semibold text-white">
                      {playerLabel(match.player1_id, playerById)}
                      <span className="mx-2 text-slate-600">vs</span>
                      {playerLabel(match.player2_id, playerById)}
                    </h2>
                  </div>
                  <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${isFinished ? 'bg-emerald-950 text-emerald-300' : isInProgress ? 'bg-amber-950 text-amber-300' : ready ? 'bg-blue-950 text-blue-300' : 'bg-slate-800 text-slate-400'}`}>
                    {isFinished ? 'Zakończony' : isInProgress ? 'W trakcie' : ready ? 'Gotowy' : 'Oczekuje'}
                  </span>
                </div>
                <p className="mt-2 text-xs text-slate-500">
                  BO{match.best_of} · {match.starting_score} pkt ·{' '}
                  {activeMatchday.config.checkoutMode === 'STRAIGHT_OUT'
                    ? 'Straight Out'
                    : 'Double Out'}
                </p>
                {ready && (
                  <p className="mt-2 text-sm font-medium text-slate-300">
                    Legi: {match.player1_legs || 0}–{match.player2_legs || 0}
                  </p>
                )}
                {ready && !isFinished && !legMatchId && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => startLeg(match)}
                    className="mt-4 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-50"
                  >
                    Rozpocznij leg {(match.player1_legs || 0) + (match.player2_legs || 0) + 1}
                  </button>
                )}
                {ready && !isFinished && legMatchId && !isLegOpen && (
                  <p className="mt-4 text-sm text-slate-500">Inny mecz jest aktualnie rozgrywany.</p>
                )}
                {isLegOpen && (
                  <div className="mt-4 rounded-xl border border-emerald-900/70 bg-slate-950/70 p-4">
                    <p className="text-sm font-semibold text-emerald-300">
                      Rzuca: {activePlayer.name}
                    </p>
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      {legState.players.map((legPlayer, index) => (
                        <div
                          key={legPlayer.id}
                          className={`rounded-lg border p-3 ${index === legState.currentPlayerIndex ? 'border-emerald-700 bg-emerald-950/40' : 'border-slate-800 bg-slate-900'}`}
                        >
                          <p className="truncate text-sm text-slate-300">{legPlayer.name}</p>
                          <p className="mt-1 text-2xl font-bold text-white">{legPlayer.remainingScore}</p>
                        </div>
                      ))}
                    </div>
                    {legState.isBust && (
                      <p className="mt-3 text-sm font-semibold text-amber-300">Fura — kolejka przechodzi na rywala.</p>
                    )}
                    {legPendingSave && (
                      <p className="mt-3 text-sm text-amber-300">Leg czeka na zapis.</p>
                    )}
                    {!legState.isFinished && (
                      <form onSubmit={addDart} className="mt-4 space-y-3">
                        <label className="block text-sm text-slate-300">
                          Wynik lotki (0–60)
                          <input
                            type="number"
                            min="0"
                            max="60"
                            step="1"
                            required
                            value={dartScore}
                            onChange={(event) => setDartScore(event.target.value)}
                            className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
                          />
                        </label>
                        <label className="flex items-center gap-2 text-sm text-slate-300">
                          <input
                            type="checkbox"
                            checked={dartIsDouble}
                            onChange={(event) => setDartIsDouble(event.target.checked)}
                            className="size-4 accent-emerald-500"
                          />
                          Lotka była podwójna
                        </label>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="submit"
                            disabled={saving}
                            className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
                          >
                            Zapisz lotkę
                          </button>
                          <button
                            type="button"
                            disabled={saving || legState.throws.length === 0}
                            onClick={undoDart}
                            className="rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:bg-slate-800 disabled:opacity-50"
                          >
                            Cofnij lotkę
                          </button>
                          {!legPendingSave && (
                            <button
                              type="button"
                              disabled={saving}
                              onClick={() => {
                                setLegState(null);
                                setLegMatchId(null);
                                setDartScore('');
                                setDartIsDouble(false);
                              }}
                              className="rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-400 hover:bg-slate-800 disabled:opacity-50"
                            >
                              Przerwij leg
                            </button>
                          )}
                        </div>
                      </form>
                    )}
                    {legState.isFinished && legPendingSave && (
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => persistCompletedLeg(legPendingSave)}
                        className="mt-4 rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-500 disabled:opacity-50"
                      >
                        Ponów zapis lega
                      </button>
                    )}
                    {legState.isFinished && !legPendingSave && (
                      <p className="mt-3 text-sm text-emerald-300">Zwycięzca lega: {activePlayer.name}</p>
                    )}
                  </div>
                )}
                {isFinished && (
                  <p className="mt-3 text-sm text-slate-400">
                    Zwycięzca: <span className="font-semibold text-white">{playerLabel(match.winner_id, playerById)}</span>
                  </p>
                )}
                {needsRetry && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => retryAdvance(match)}
                    className="mt-3 rounded-lg border border-amber-700 px-3 py-2 text-sm font-medium text-amber-300 hover:bg-amber-950/50 disabled:opacity-50"
                  >
                    Ponów awans
                  </button>
                )}
              </article>
            );
          })}
        </div>
        <button type="button" onClick={refreshData} className="text-sm text-slate-400 underline hover:text-white">
          Odśwież drabinkę
        </button>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-6xl space-y-8 py-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-emerald-400">Nowa kolejka ligowa</p>
          <h1 className="mt-2 text-3xl font-bold text-white">Konfiguracja turnieju</h1>
          <p className="mt-2 max-w-2xl text-slate-400">Wybierz obecnych graczy, ustaw zasady i sprawdź rozstawienie przed startem.</p>
        </div>
        <button type="button" onClick={refreshData} className="rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:border-slate-500 hover:text-white">
          Odśwież dane
        </button>
      </div>

      {(error || notice) && (
        <p className={`rounded-xl border px-4 py-3 text-sm ${error ? 'border-red-900 bg-red-950/60 text-red-300' : 'border-emerald-900 bg-emerald-950/50 text-emerald-300'}`}>
          {error || notice}
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-[1.05fr_0.95fr]">
        <div className="space-y-6">
          <section className="rounded-2xl border border-slate-800 bg-slate-900 p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-semibold text-white">Obecność</h2>
                <p className="mt-1 text-sm text-slate-400">Kolejność listy odpowiada rozstawieniu na podstawie historii miejsc.</p>
              </div>
              <span className={`rounded-full px-3 py-1 text-sm font-semibold ${selectedIds.length >= 4 && selectedIds.length <= 8 ? 'bg-emerald-950 text-emerald-300' : 'bg-slate-800 text-slate-400'}`}>
                {selectedIds.length} / 4–8
              </span>
            </div>
            <div className="mt-4 space-y-2">
              {rankedPlayers.map((player, index) => {
                const checked = selectedIds.includes(player.id);
                return (
                  <label key={player.id} className={`flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 transition ${checked ? 'border-emerald-700 bg-emerald-950/40' : 'border-slate-800 bg-slate-950/50 hover:border-slate-700'}`}>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => togglePlayer(player.id)}
                      className="size-4 accent-emerald-500"
                    />
                    <span className="w-9 text-sm font-bold text-slate-500">#{index + 1}</span>
                    <span className="flex-1 font-medium text-white">{player.name}</span>
                    {player.nickname && <span className="text-sm text-slate-500">{player.nickname}</span>}
                  </label>
                );
              })}
              {players.length === 0 && <p className="py-4 text-sm text-slate-500">Brak graczy w tabeli players.</p>}
            </div>
          </section>

          <section className="rounded-2xl border border-slate-800 bg-slate-900 p-5 sm:p-6">
            <h2 className="text-xl font-semibold text-white">Zasady wieczoru</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <label className="text-sm text-slate-300">
                Wynik początkowy
                <select value={startingScore} onChange={(event) => setStartingScore(Number(event.target.value))} className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-white">
                  {STARTING_SCORES.map((score) => <option key={score} value={score}>{score}</option>)}
                </select>
              </label>
              <label className="text-sm text-slate-300">
                Tryb zamknięcia
                <select value={checkoutMode} onChange={(event) => setCheckoutMode(event.target.value)} className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-white">
                  <option value="DOUBLE_OUT">Double Out</option>
                  <option value="STRAIGHT_OUT">Straight Out</option>
                </select>
              </label>
              {[
                ['quarterfinal', 'Ćwierćfinały i Lucky Loser'],
                ['semifinal', 'Półfinały'],
                ['final', 'Finał i mecz o 3. miejsce'],
              ].map(([key, title]) => (
                <label key={key} className="text-sm text-slate-300">
                  {title}
                  <select value={bestOf[key]} onChange={(event) => setBestOf((current) => ({ ...current, [key]: Number(event.target.value) }))} className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-white">
                    {BEST_OF_OPTIONS.map((count) => <option key={count} value={count}>BO{count}</option>)}
                  </select>
                </label>
              ))}
            </div>
            <label className="mt-5 flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-slate-800 bg-slate-950/60 px-4 py-3">
              <span>
                <span className="block font-medium text-white">Mecz o 3. miejsce</span>
                <span className="mt-1 block text-sm text-slate-500">Gdy wyłączony, przegrani półfinałów dzielą 3. miejsce.</span>
              </span>
              <input type="checkbox" checked={playThirdPlace} onChange={(event) => setPlayThirdPlace(event.target.checked)} className="size-5 accent-emerald-500" />
            </label>
          </section>
        </div>

        <div className="space-y-6">
          <section className="rounded-2xl border border-slate-800 bg-slate-900 p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-xl font-semibold text-white">Podgląd drabinki</h2>
                <p className="mt-1 text-sm text-slate-400">Kliknij dwóch graczy, aby zamienić ich sloty.</p>
              </div>
              {selectedSlot && <button type="button" onClick={() => setSelectedSlot('')} className="text-xs text-slate-400 underline">Anuluj wybór</button>}
            </div>
            {selectedPlayers.length < 4 ? (
              <p className="mt-6 rounded-xl border border-dashed border-slate-700 p-5 text-center text-sm text-slate-500">Wybierz co najmniej 4 graczy, aby wygenerować podgląd.</p>
            ) : (
              <div className="mt-5 space-y-5">
                {previewBracket.filter((match) => ['QUARTERFINAL', 'LUCKY_LOSER'].includes(match.phase) || (match.phase === 'SEMIFINAL' && (match.player1_id || match.player2_id))).map((match) => (
                  <div key={match.key} className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
                    <div className="mb-3 flex items-center justify-between gap-3">
                      <span className="font-semibold text-white">{match.label}</span>
                      <span className="text-xs text-slate-500">{match.phase === 'SEMIFINAL' ? 'Półfinał / rozstawienie' : 'Runda 1'}</span>
                    </div>
                    {[1, 2].map((slot) => {
                      const playerId = match[`player${slot}_id`];
                      const slotKey = `${match.key}:${slot}`;
                      const canSwap = Boolean(playerId);
                      return (
                        <button
                          key={slot}
                          type="button"
                          disabled={!canSwap}
                          onClick={() => selectBracketSlot(slotKey, playerId)}
                          className={`mb-2 flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left text-sm last:mb-0 ${selectedSlot === slotKey ? 'border-amber-500 bg-amber-950/40 text-amber-200' : canSwap ? 'border-slate-800 bg-slate-900 text-slate-200 hover:border-emerald-700' : 'border-dashed border-slate-800 text-slate-600'}`}
                        >
                          <span>{playerLabel(playerId, playerById)}</span>
                          <span className="text-xs text-slate-500">Slot {slot}</span>
                        </button>
                      );
                    })}
                  </div>
                ))}
                <p className="text-xs leading-relaxed text-slate-500">
                  {selectedPlayers.length === 5 && 'Zwycięzcy ćwierćfinałów zagrają w SF2, a przegrani w barażu o miejsce w SF1.'}
                  {selectedPlayers.length === 6 && 'Rozstawieni #1 i #2 czekają w półfinałach.'}
                  {selectedPlayers.length === 7 && 'Rozstawiony #1 czeka w SF1.'}
                  {selectedPlayers.length === 4 && 'Półfinały: #1–#4 oraz #2–#3.'}
                  {selectedPlayers.length === 8 && 'Ćwierćfinały: #1–#8, #4–#5, #2–#7 oraz #3–#6.'}
                </p>
              </div>
            )}
          </section>

          <button
            type="button"
            disabled={saving || selectedPlayers.length < 4 || selectedPlayers.length > 8}
            onClick={startTournament}
            className="w-full rounded-xl bg-emerald-600 px-5 py-4 text-base font-bold text-white shadow-lg shadow-emerald-950/30 transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-400 disabled:shadow-none"
          >
            {saving ? 'Zapisywanie…' : 'Rozpocznij turniej'}
          </button>
        </div>
      </div>
    </section>
  );
}

export { MatchdaySetup };
