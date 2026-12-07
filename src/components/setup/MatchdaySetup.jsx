import { useEffect, useMemo, useState } from 'react';
import { createMatches } from '../../services/matchService';
import {
  createMatchday,
  deleteEmptyMatchday,
} from '../../services/matchdayService';
import { createBracket, rankPlayers } from '../../utils/bracketGenerator';
import { fetchLeaderboardData } from '../../services/leaderboardService';
import { formatOperationError } from '../../utils/errorMessages';

const STARTING_SCORES = [301, 401, 501];
const BEST_OF_OPTIONS = [1, 3, 5];

function playerName(playerId, playerById) {
  return playerId ? playerById.get(playerId)?.name || 'Nieznany gracz' : 'Oczekuje na awans';
}

export function MatchdaySetup({
  players = [],
  results = [],
  standings,
  onStarted,
  isAdmin = false,
}) {
  const [selectedIds, setSelectedIds] = useState([]);
  const [startingScore, setStartingScore] = useState(501);
  const [checkoutMode, setCheckoutMode] = useState('DOUBLE_OUT');
  const [bestOf, setBestOf] = useState({
    prelim: 1,
    quarterfinal: 1,
    semifinal: 3,
    final: 5,
  });
  const [playThirdPlace, setPlayThirdPlace] = useState(true);
  const [slotOverrides, setSlotOverrides] = useState({});
  const [selectedSlot, setSelectedSlot] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [loadedStandings, setLoadedStandings] = useState([]);

  useEffect(() => {
    if (standings !== undefined) return undefined;
    let active = true;
    fetchLeaderboardData()
      .then((data) => {
        if (active) setLoadedStandings(data.standings);
      })
      .catch((loadError) => {
        if (active) setError(`Nie udało się pobrać rankingu: ${loadError.message}`);
      });
    return () => {
      active = false;
    };
  }, [standings]);

  const rankedPlayers = useMemo(
    () => rankPlayers(players, results, standings ?? loadedStandings),
    [players, results, standings, loadedStandings],
  );
  const selectedPlayers = useMemo(
    () => rankedPlayers.filter((player) => selectedIds.includes(player.id)),
    [rankedPlayers, selectedIds],
  );
  const playerById = useMemo(
    () => new Map(players.map((player) => [player.id, player])),
    [players],
  );
  const previewBracket = useMemo(() => {
    if (selectedPlayers.length < 4) return [];
    return createBracket(selectedPlayers, playThirdPlace).map((match) => ({
      ...match,
      player1_id: slotOverrides[`${match.key}:1`] ?? match.player1_id,
      player2_id: slotOverrides[`${match.key}:2`] ?? match.player2_id,
    }));
  }, [selectedPlayers, playThirdPlace, slotOverrides]);
  const previewMatches = previewBracket
    .filter((match) =>
      ['PRELIM', 'QUARTERFINAL', 'LUCKY_LOSER'].includes(match.phase) ||
      (match.phase === 'SEMIFINAL' && (match.player1_id || match.player2_id)),
    )
    .sort((a, b) => {
      const phaseOrder = ['PRELIM', 'QUARTERFINAL', 'LUCKY_LOSER', 'SEMIFINAL'];
      return phaseOrder.indexOf(a.phase) - phaseOrder.indexOf(b.phase);
    });

  function togglePlayer(playerId) {
    setError('');
    setSelectedSlot('');
    setSlotOverrides({});
    if (!selectedIds.includes(playerId) && selectedIds.length === 16) {
      setError('W turnieju może wystąpić maksymalnie 16 graczy.');
      return;
    }
    setSelectedIds((current) =>
      current.includes(playerId)
        ? current.filter((id) => id !== playerId)
        : [...current, playerId],
    );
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

  async function handleStart() {
    if (!isAdmin) return;
    setError('');
    if (selectedPlayers.length < 4 || selectedPlayers.length > 16) {
      setError('Wybierz od 4 do 16 obecnych graczy.');
      return;
    }

    setSaving(true);
    const matchIds = new Map(
      previewBracket.map((match) => [match.key, crypto.randomUUID()]),
    );
    const bracket = previewBracket.map((match) => ({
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
      bestOf: { ...bestOf },
      playThirdPlace,
      playerIds: selectedPlayers.map((player) => player.id),
      bracket,
    };

    let matchday;
    let matchesCreated = false;
    try {
      matchday = await createMatchday({
        startingScore,
        checkoutMode,
        bestOf,
        config,
      });
      await createMatches(matchday.id, bracket, {
        startingScore,
        checkoutMode,
        bestOf: {
          PRELIM: bestOf.prelim,
          QUARTERFINAL: bestOf.quarterfinal,
          LUCKY_LOSER: bestOf.quarterfinal,
          SEMIFINAL: bestOf.semifinal,
          FINAL: bestOf.final,
          THIRD_PLACE: bestOf.final,
        },
      });
      matchesCreated = true;
      await onStarted(matchday, bracket);
    } catch (startError) {
      if (matchday?.id && !matchesCreated) {
        try {
          await deleteEmptyMatchday(matchday.id);
        } catch (cleanupError) {
          const permissionError = [startError, cleanupError].find(
            (failure) =>
              failure.code === '42501' ||
              /permission denied/i.test(failure.message || ''),
          );
          setError(permissionError
            ? formatOperationError(permissionError, '')
            : `Start nie powiódł się: ${startError.message}. Nie udało się też usunąć pustej kolejki: ${cleanupError.message}`);
          setSaving(false);
          return;
        }
      }
      setError(formatOperationError(startError, 'Nie udało się rozpocząć kolejki'));
    } finally {
      setSaving(false);
    }
  }

  if (!isAdmin) {
    return (
      <section className="mx-auto max-w-6xl space-y-6 py-6">
        <header>
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-emerald-400">
            Podgląd ligi
          </p>
          <h1 className="mt-2 text-3xl font-bold text-white">Brak aktywnego turnieju</h1>
          <p className="mt-2 max-w-2xl text-slate-400">
            Zarządzanie turniejem jest dostępne na koncie prowadzącego.
          </p>
        </header>
        <section className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
          <h2 className="text-xl font-semibold text-white">Aktywni gracze</h2>
          <ul className="mt-4 divide-y divide-slate-800">
            {players.map((player) => (
              <li key={player.id} className="py-3 text-slate-200">
                {player.name}
                {player.nickname && (
                  <span className="ml-2 text-sm text-slate-500">{player.nickname}</span>
                )}
              </li>
            ))}
            {players.length === 0 && (
              <li className="py-3 text-sm text-slate-500">Brak aktywnych graczy.</li>
            )}
          </ul>
        </section>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-6xl space-y-8 py-6">
      <header>
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-emerald-400">
          Nowa kolejka ligowa
        </p>
        <h1 className="mt-2 text-3xl font-bold text-white">Konfiguracja turnieju</h1>
        <p className="mt-2 max-w-2xl text-slate-400">
          Wybierz obecnych graczy, ustaw zasady i sprawdź rozstawienie przed startem.
        </p>
      </header>

      {error && (
        <p role="alert" className="rounded-xl border border-red-900 bg-red-950/60 px-4 py-3 text-sm text-red-300">
          {error}
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-[1.05fr_0.95fr]">
        <div className="space-y-6">
          <section className="rounded-2xl border border-slate-800 bg-slate-900 p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-semibold text-white">Obecność</h2>
                <p className="mt-1 text-sm text-slate-400">
                  Rozstawienie według zgromadzonych punktów ligowych.
                </p>
              </div>
              <span className={`rounded-full px-3 py-1 text-sm font-semibold ${selectedIds.length >= 4 ? 'bg-emerald-950 text-emerald-300' : 'bg-slate-800 text-slate-400'}`}>
                {selectedIds.length} / 4–16
              </span>
            </div>
            <div className="mt-4 space-y-2">
              {rankedPlayers.map((player, index) => {
                const checked = selectedIds.includes(player.id);
                return (
                  <label
                    key={player.id}
                    className={`flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 transition ${checked ? 'border-emerald-700 bg-emerald-950/40' : 'border-slate-800 bg-slate-950/50 hover:border-slate-700'}`}
                  >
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
              {players.length === 0 && (
                <p className="py-4 text-sm text-slate-500">Brak aktywnych graczy.</p>
              )}
            </div>
          </section>

          <section className="rounded-2xl border border-slate-800 bg-slate-900 p-5 sm:p-6">
            <h2 className="text-xl font-semibold text-white">Zasady wieczoru</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <label className="text-sm text-slate-300">
                Wynik początkowy
                <select
                  value={startingScore}
                  onChange={(event) => setStartingScore(Number(event.target.value))}
                  className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-white"
                >
                  {STARTING_SCORES.map((score) => <option key={score} value={score}>{score}</option>)}
                </select>
              </label>
              <label className="text-sm text-slate-300">
                Tryb zamknięcia
                <select
                  value={checkoutMode}
                  onChange={(event) => setCheckoutMode(event.target.value)}
                  className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-white"
                >
                  <option value="DOUBLE_OUT">Double Out</option>
                  <option value="STRAIGHT_OUT">Straight Out</option>
                </select>
              </label>
              {[
                ...(selectedPlayers.length >= 9
                  ? [['prelim', 'Runda wstępna / 1/8 finału']]
                  : []),
                ['quarterfinal', 'Ćwierćfinały i Lucky Loser'],
                ['semifinal', 'Półfinały'],
                ['final', 'Finał i mecz o 3. miejsce'],
              ].map(([key, title]) => (
                <label key={key} className="text-sm text-slate-300">
                  {title}
                  <select
                    value={bestOf[key]}
                    onChange={(event) => setBestOf((current) => ({
                      ...current,
                      [key]: Number(event.target.value),
                    }))}
                    className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-white"
                  >
                    {BEST_OF_OPTIONS.map((count) => (
                      <option key={count} value={count}>BO{count}</option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
            <label className="mt-5 flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-slate-800 bg-slate-950/60 px-4 py-3">
              <span>
                <span className="block font-medium text-white">Mecz o 3. miejsce</span>
                <span className="mt-1 block text-sm text-slate-500">
                  Po wyłączeniu przegrani półfinałów dzielą 3. miejsce.
                </span>
              </span>
              <input
                type="checkbox"
                checked={playThirdPlace}
                onChange={(event) => setPlayThirdPlace(event.target.checked)}
                className="size-5 accent-emerald-500"
              />
            </label>
          </section>
        </div>

        <div className="space-y-6">
          <section className="rounded-2xl border border-slate-800 bg-slate-900 p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-xl font-semibold text-white">Podgląd drabinki</h2>
                <p className="mt-1 text-sm text-slate-400">
                  Kliknij dwóch graczy, aby zamienić ich sloty.
                </p>
              </div>
              {selectedSlot && (
                <button type="button" onClick={() => setSelectedSlot('')} className="text-xs text-slate-400 underline">
                  Anuluj wybór
                </button>
              )}
            </div>
            {selectedPlayers.length < 4 ? (
              <p className="mt-6 rounded-xl border border-dashed border-slate-700 p-5 text-center text-sm text-slate-500">
                Wybierz co najmniej 4 graczy, aby wygenerować podgląd.
              </p>
            ) : (
              <div className="mt-5 space-y-5">
                {previewMatches
                  .map((match) => (
                    <div key={match.key} className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
                      <div className="mb-3 flex items-center justify-between gap-3">
                        <span className="font-semibold text-white">{match.label}</span>
                        <span className="text-xs text-slate-500">
                          {match.phase === 'SEMIFINAL'
                            ? 'Półfinał / rozstawienie'
                            : match.phase === 'QUARTERFINAL' && selectedPlayers.length >= 9
                              ? 'Ćwierćfinał / wolny los'
                              : match.phase === 'PRELIM'
                                ? 'Runda wstępna'
                                : 'Runda 1'}
                        </span>
                      </div>
                      {[1, 2].map((slot) => {
                        const playerId = match[`player${slot}_id`];
                        const slotKey = `${match.key}:${slot}`;
                        return (
                          <button
                            key={slot}
                            type="button"
                            disabled={!playerId}
                            onClick={() => selectBracketSlot(slotKey, playerId)}
                            className={`mb-2 flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left text-sm last:mb-0 ${selectedSlot === slotKey ? 'border-amber-500 bg-amber-950/40 text-amber-200' : playerId ? 'border-slate-800 bg-slate-900 text-slate-200 hover:border-emerald-700' : 'border-dashed border-slate-800 text-slate-600'}`}
                          >
                            <span>{playerName(playerId, playerById)}</span>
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
                  {selectedPlayers.length >= 9 && `Wolne losy: ${16 - selectedPlayers.length}. Mecze rundy wstępnej: ${selectedPlayers.length - 8}.`}
                </p>
              </div>
            )}
          </section>

          <button
            type="button"
            disabled={saving || selectedPlayers.length < 4 || selectedPlayers.length > 16}
            onClick={handleStart}
            className="w-full rounded-xl bg-emerald-600 px-5 py-4 text-base font-bold text-white shadow-lg shadow-emerald-950/30 transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-400 disabled:shadow-none"
          >
            {saving ? 'Zapisywanie…' : 'Rozpocznij turniej'}
          </button>
        </div>
      </div>
    </section>
  );
}
