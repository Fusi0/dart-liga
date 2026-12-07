import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  setMatchStartingPlayer,
  saveCompletedLeg,
  startMatch,
} from '../../services/matchService';
import { fetchLegStats } from '../../services/statsService';
import { createLegState, throwDart, undoLastDart } from '../../utils/dartEngine';
import {
  speakBust,
  speakCheckout,
  speakRequired,
  speakTurnScore,
  stopDartCaller,
} from '../../utils/dartCaller';
import { DartKeypad } from './DartKeypad';
import { PlayerScoreCard } from './PlayerScoreCard';
import { formatOperationError } from '../../utils/errorMessages';

function playerName(playerId, playerById) {
  return playerById.get(playerId)?.nickname ||
    playerById.get(playerId)?.name ||
    'Nieznany gracz';
}

function formatName(stage) {
  return {
    PRELIM: 'RUNDA WSTĘPNA / 1/8 FINAŁU',
    QUARTERFINAL: 'ĆWIERĆFINAŁ',
    LUCKY_LOSER: 'BARAŻ LUCKY LOSERA',
    SEMIFINAL: 'PÓŁFINAŁ',
    FINAL: 'FINAŁ',
    THIRD_PLACE: 'MECZ O 3. MIEJSCE',
  }[stage] || stage;
}

function firstLegStartingPlayerId(match, historicalLegs) {
  return match.starting_player_id ||
    historicalLegs.find(
      (leg) => leg.match_id === match.id && Number(leg.leg_number) === 1,
    )?.starting_player_id ||
    match.player1_id;
}

function createMatchLegState(match, playerById, legNumber) {
  const bullWinnerIndex =
    match.starting_player_id === match.player1_id ? 0 : 1;
  const startingPlayerIndex =
    legNumber % 2 === 1 ? bullWinnerIndex : 1 - bullWinnerIndex;
  return createLegState({
    startingScore: match.starting_score,
    checkoutMode: match.checkout_mode,
    startingPlayerIndex,
    players: [
      {
        id: match.player1_id,
        name: playerName(match.player1_id, playerById),
        legsWon: match.player1_legs || 0,
      },
      {
        id: match.player2_id,
        name: playerName(match.player2_id, playerById),
        legsWon: match.player2_legs || 0,
      },
    ],
  });
}

export function MatchScoreboard({
  match,
  matchday,
  players,
  liveSession,
  onLiveSessionChange,
  onBack,
  onMatchUpdated,
  onLegSaved,
  isAdmin,
}) {
  const [isCallerEnabled, setIsCallerEnabled] = useState(() => {
    try {
      return window.localStorage.getItem('dart_caller_enabled') !== 'false';
    } catch {
      return true;
    }
  });
  const [historicalLegs, setHistoricalLegs] = useState([]);
  const [loadingStats, setLoadingStats] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const [error, setError] = useState('');
  const playerById = useMemo(
    () => new Map(players.map((player) => [player.id, player])),
    [players],
  );
  const session =
    liveSession?.matchId === match.id ? liveSession : null;
  const state = session?.state || null;
  const completedLegs =
    (Number(match.player1_legs) || 0) + (Number(match.player2_legs) || 0);
  const hasPlayedLegs =
    completedLegs > 0 ||
    historicalLegs.some((leg) => leg.match_id === match.id);
  const isMatchFinished = match.status === 'FINISHED';
  const showBullThrow =
    !loadingStats &&
    !state &&
    !isMatchFinished &&
    !match.starting_player_id &&
    !hasPlayedLegs;

  const loadStats = useCallback(async () => {
    const legs = await fetchLegStats();
    setHistoricalLegs(legs);
  }, []);

  useEffect(() => {
    let active = true;
    fetchLegStats()
      .then((legs) => {
        if (active) setHistoricalLegs(legs);
      })
      .catch((statsError) => {
        if (active) setError(`Nie udało się pobrać statystyk: ${statsError.message}`);
      })
      .finally(() => {
        if (active) setLoadingStats(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function beginLeg() {
    if (!isAdmin) return;
    setSaving(true);
    setError('');
    try {
      const starterId = firstLegStartingPlayerId(match, historicalLegs);
      const updatedMatch = match.starting_player_id
        ? await startMatch(match.id)
        : await setMatchStartingPlayer(match.id, starterId);
      onMatchUpdated(updatedMatch);
      const legState = createMatchLegState(
        updatedMatch,
        playerById,
        completedLegs + 1,
      );
      onLiveSessionChange({
        matchId: match.id,
        state: legState,
        pendingLegId: null,
      });
      announceStarterRequired(legState);
    } catch (startError) {
      setError(formatOperationError(startError, 'Nie udało się rozpocząć lega'));
    } finally {
      setSaving(false);
    }
  }

  async function handleBullWinner(playerId) {
    if (!isAdmin) return;
    setSaving(true);
    setError('');
    try {
      const updatedMatch = await setMatchStartingPlayer(match.id, playerId);
      onMatchUpdated(updatedMatch);
      const legState = createMatchLegState(updatedMatch, playerById, 1);
      onLiveSessionChange({
        matchId: match.id,
        state: legState,
        pendingLegId: null,
      });
      announceStarterRequired(legState);
    } catch (startError) {
      setError(formatOperationError(startError, 'Nie udało się zapisać rozpoczynającego gracza'));
    } finally {
      setSaving(false);
    }
  }

  async function changeStartingPlayer() {
    if (!isAdmin) return;
    setSaving(true);
    setError('');
    try {
      const updatedMatch = await setMatchStartingPlayer(match.id, null);
      onMatchUpdated(updatedMatch);
      onLiveSessionChange(null);
    } catch (startError) {
      setError(formatOperationError(startError, 'Nie udało się zmienić rozpoczynającego'));
    } finally {
      setSaving(false);
    }
  }

  const persistFinishedLeg = useCallback(async (nextState, pendingLegId) => {
    if (!isAdmin) return;
    setSaving(true);
    setError('');
    setSaveFailed(false);
    let updatedMatch;
    try {
      updatedMatch = await saveCompletedLeg(
        match,
        nextState,
        pendingLegId,
      );
    } catch (saveError) {
      setError(formatOperationError(saveError, 'Nie udało się zapisać lega'));
      setSaveFailed(true);
      setSaving(false);
      return;
    }

    onMatchUpdated(updatedMatch);
    onLiveSessionChange(null);
    try {
      await onLegSaved(updatedMatch);
    } catch (advanceError) {
      setError(formatOperationError(advanceError, 'Leg zapisano, ale nie udało się zaktualizować drabinki'));
    }
    try {
      await loadStats();
    } catch (statsError) {
      setError(`Leg zapisano, ale nie udało się odświeżyć statystyk: ${statsError.message}`);
    }
    setSaving(false);
  }, [isAdmin, match, onLegSaved, onLiveSessionChange, onMatchUpdated, loadStats]);

  async function handleDart(token) {
    if (!isAdmin || !state || state.status === 'FINISHED') return;
    try {
      const nextState = throwDart(state, token, match.checkout_mode);
      if (isCallerEnabled) {
        if (nextState.lastEvent?.type === 'CHECKOUT') {
          const winner = nextState.players[nextState.winnerIndex];
          speakCheckout({ isMatchWin: winner.legsWon >= targetLegs });
        } else if (nextState.lastEvent?.type === 'BUST') {
          speakBust();
          speakRequired(
            nextState.players[nextState.currentPlayerIndex]?.score,
          );
        } else if (nextState.currentPlayerIndex !== state.currentPlayerIndex) {
          const lastTurn =
            nextState.players[state.currentPlayerIndex]?.turns.slice(-1)[0];
          speakTurnScore(lastTurn?.pointsScored);
          speakRequired(
            nextState.players[nextState.currentPlayerIndex]?.score,
          );
        }
      }
      setSaveFailed(false);
      setError('');
      const pendingLegId =
        nextState.status === 'FINISHED'
          ? session.pendingLegId || crypto.randomUUID()
          : null;
      onLiveSessionChange({
        matchId: match.id,
        state: nextState,
        pendingLegId,
      });
    } catch (throwError) {
      setError(`Nie udało się zapisać rzutu: ${throwError.message}`);
    }
  }

  function undoDart() {
    if (!isAdmin || !state || !state.throws.length) return;
    if (isCallerEnabled) stopDartCaller();
    const restored = undoLastDart(state);
    onLiveSessionChange({
      matchId: match.id,
      state: restored,
      pendingLegId: null,
    });
    setSaveFailed(false);
    setError('');
  }

  async function retryLegSave() {
    if (state?.status !== 'FINISHED' || !session.pendingLegId) return;
    await persistFinishedLeg(state, session.pendingLegId);
  }

  useEffect(() => {
    if (
      state?.status !== 'FINISHED' ||
      !isAdmin ||
      !session?.pendingLegId ||
      saving ||
      saveFailed
    ) {
      return undefined;
    }
    const timer = window.setTimeout(
      () => persistFinishedLeg(state, session.pendingLegId),
      2500,
    );
    return () => window.clearTimeout(timer);
  }, [
    state,
    isAdmin,
    session?.pendingLegId,
    saving,
    saveFailed,
    persistFinishedLeg,
  ]);

  const matchWinner = playerName(match.winner_id, playerById);
  const targetLegs = Math.ceil(match.best_of / 2);

  function toggleCaller() {
    const nextEnabled = !isCallerEnabled;
    setIsCallerEnabled(nextEnabled);
    if (!nextEnabled) stopDartCaller();
    try {
      window.localStorage.setItem(
        'dart_caller_enabled',
        String(nextEnabled),
      );
    } catch {
      // Audio can still be toggled for this session if storage is unavailable.
    }
  }

  function announceStarterRequired(legState) {
    if (!isCallerEnabled) return;
    speakRequired(legState.players[legState.startingPlayerIndex]?.score);
  }

  return (
    <main className="fixed inset-0 z-50 flex h-[100dvh] flex-col overflow-hidden bg-slate-950 text-white">
      <header className="z-10 flex-none border-b border-slate-800 bg-slate-950/95 px-2 py-1.5 backdrop-blur sm:px-6 sm:py-2">
          <div className="mx-auto flex max-w-6xl items-center gap-4">
            <button
              type="button"
              onClick={onBack}
              className="shrink-0 rounded-md border border-slate-700 px-2 py-1.5 text-xs font-semibold text-slate-200 hover:border-emerald-500 hover:text-white sm:rounded-lg sm:px-3 sm:py-2 sm:text-sm"
            >
              <span className="sm:hidden">← Drabinka</span>
              <span className="hidden sm:inline">← Wróć do drabinki</span>
            </button>
            <button
              type="button"
              onClick={toggleCaller}
              aria-pressed={isCallerEnabled}
              className="shrink-0 rounded-md border border-slate-700 px-2 py-1.5 text-[10px] font-semibold text-slate-200 hover:border-emerald-500 hover:text-white sm:rounded-lg sm:px-3 sm:py-2 sm:text-sm"
            >
              {isCallerEnabled ? '🔊 Lektor WŁ.' : '🔇 Wyciszony'}
            </button>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[9px] font-bold tracking-[0.14em] text-emerald-400 sm:text-xs">
                {formatName(match.stage)}
              </p>
              <p className="truncate text-[10px] font-semibold text-white sm:text-sm">
                BO{match.best_of} • {match.starting_score} pkt •{' '}
                {match.checkout_mode === 'STRAIGHT_OUT' ? 'Straight Out' : 'Double Out'}
              </p>
            </div>
          </div>
      </header>

      <div className="mx-auto flex min-h-0 w-full max-w-6xl flex-1 flex-col gap-1.5 overflow-hidden px-2 py-2 sm:gap-2 sm:px-4 sm:py-3">
          {error && (
            <p role="alert" className="flex-none truncate rounded-lg border border-red-900 bg-red-950/70 px-3 py-1.5 text-[11px] text-red-200 sm:text-sm">
              {error}
            </p>
          )}

          {isMatchFinished ? (
            <section className="my-auto mx-auto w-full max-w-2xl rounded-2xl border border-emerald-700 bg-slate-900 p-5 text-center shadow-2xl sm:rounded-3xl sm:p-8">
              <p className="text-sm font-bold uppercase tracking-[0.2em] text-emerald-400">
                Mecz zakończony
              </p>
              <h1 className="mt-4 text-4xl font-black text-white">
                {matchWinner} wygrywa!
              </h1>
              <p className="mt-4 text-2xl font-bold tabular-nums text-slate-300">
                {playerName(match.player1_id, playerById)} {match.player1_legs}–{match.player2_legs}{' '}
                {playerName(match.player2_id, playerById)}
              </p>
              <button
                type="button"
                onClick={onBack}
                className="mt-8 rounded-xl bg-emerald-600 px-6 py-3 font-bold text-white hover:bg-emerald-500"
              >
                Wróć do zaktualizowanej drabinki
              </button>
            </section>
          ) : !state && loadingStats ? (
            <section
              role="status"
              className="my-auto mx-auto w-full max-w-xl rounded-2xl border border-slate-800 bg-slate-900 p-5 text-center sm:rounded-3xl sm:p-8"
            >
              <p className="font-semibold text-slate-300">Wczytywanie danych meczu…</p>
            </section>
          ) : showBullThrow && isAdmin ? (
            <section className="my-auto mx-auto w-full max-w-2xl rounded-2xl border border-emerald-800 bg-slate-900 p-5 text-center shadow-xl sm:rounded-3xl sm:p-8">
              <p className="text-sm font-bold uppercase tracking-widest text-emerald-400">
                {formatName(match.stage)}
              </p>
              <h1 className="mt-3 text-2xl font-black text-white sm:text-3xl">
                🎯 Rzut do bulla (Throw for Bull)
              </h1>
              <p className="mt-3 text-sm text-slate-400 sm:text-base">
                Kto rzucił bliżej środka tarczy, ten rozpoczyna 1. lega
              </p>
              <div className="mt-6 grid gap-3 sm:grid-cols-2">
                {[match.player1_id, match.player2_id].map((playerId) => (
                  <button
                    key={playerId}
                    type="button"
                    disabled={saving}
                    onClick={() => handleBullWinner(playerId)}
                    className="min-h-24 rounded-2xl border border-slate-700 bg-slate-950 px-4 py-5 text-left transition hover:border-emerald-500 hover:bg-emerald-950/40 disabled:cursor-wait disabled:opacity-50"
                  >
                    <span className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Zaczyna:
                    </span>
                    <span className="mt-1 block truncate text-xl font-bold text-white">
                      {playerName(playerId, playerById)}
                    </span>
                  </button>
                ))}
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={() => {
                  const starterId =
                    Math.random() < 0.5 ? match.player1_id : match.player2_id;
                  handleBullWinner(starterId);
                }}
                className="mt-4 rounded-lg px-4 py-2 text-sm font-semibold text-slate-400 transition hover:bg-slate-800 hover:text-white disabled:opacity-50"
              >
                🎲 Losuj rozpoczynającego
              </button>
            </section>
          ) : !state ? (
            <section className="my-auto mx-auto w-full max-w-xl rounded-2xl border border-slate-800 bg-slate-900 p-5 text-center sm:rounded-3xl sm:p-8">
              <p className="text-sm font-bold uppercase tracking-widest text-emerald-400">
                {formatName(match.stage)}
              </p>
              <h1 className="mt-3 text-2xl font-bold text-white">
                {playerName(match.player1_id, playerById)} vs {playerName(match.player2_id, playerById)}
              </h1>
              <p className="mt-4 text-lg font-semibold tabular-nums text-slate-300">
                Legi {match.player1_legs || 0}–{match.player2_legs || 0} · do {targetLegs}
              </p>
              {isAdmin ? (
                <button
                  type="button"
                  disabled={saving}
                  onClick={beginLeg}
                  className="mt-7 rounded-xl bg-emerald-600 px-7 py-3 font-bold text-white hover:bg-emerald-500 disabled:opacity-50"
                >
                  {saving ? 'Ładowanie…' : `Rozpocznij leg ${(match.player1_legs || 0) + (match.player2_legs || 0) + 1}`}
                </button>
              ) : (
                <p className="mt-5 text-sm text-slate-400">
                  Mecz nie został jeszcze rozpoczęty. Konto podglądu nie może uruchamiać meczów.
                </p>
              )}
            </section>
          ) : (
            <>
              {state.lastEvent?.message && (
                <p
                  role="status"
                  className={`flex-none truncate rounded-lg border px-3 py-1.5 text-center text-xs font-bold ${state.status === 'FINISHED' ? 'border-emerald-700 bg-emerald-950 text-emerald-200' : 'border-amber-700 bg-amber-950 text-amber-200'}`}
                >
                  {state.lastEvent.message}
                </p>
              )}
              {loadingStats && <span className="sr-only">Pobieranie średnich 3DA…</span>}
              <div className="grid min-h-0 flex-1 grid-rows-2 gap-1.5 md:grid-cols-2 md:grid-rows-1 md:gap-3">
                {state.players.map((player, index) => (
                  <PlayerScoreCard
                    key={player.id}
                    player={player}
                    active={state.currentPlayerIndex === index && state.status !== 'FINISHED'}
                    startsLeg={state.startingPlayerIndex === index}
                    match={match}
                    matchdayId={matchday.id}
                    historicalLegs={historicalLegs}
                    currentPlayers={state.players}
                  />
                ))}
              </div>
              <div className="flex flex-none flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5">
                <p className="text-[11px] text-slate-400 sm:text-sm">
                  Wynik meczu: <b className="text-white">{match.player1_legs || 0}–{match.player2_legs || 0}</b>
                  <span className="ml-1 text-[9px] sm:ml-2 sm:text-xs">· do {targetLegs} legów</span>
                </p>
                <div className="flex items-center gap-3">
                  <p className="truncate text-[10px] font-semibold text-emerald-300 sm:text-sm">
                    Rzuca: {playerName(state.players[state.currentPlayerIndex]?.id, playerById)}
                  </p>
                  {isAdmin && completedLegs === 0 && state.dartLog.length === 0 && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={changeStartingPlayer}
                      className="shrink-0 rounded-md border border-slate-700 px-2 py-1 text-[9px] font-semibold text-slate-300 hover:border-emerald-500 hover:text-white disabled:opacity-50 sm:text-xs"
                    >
                      Zmień rozpoczynającego
                    </button>
                  )}
                </div>
              </div>
              {isAdmin && (
                <DartKeypad
                  onDart={handleDart}
                  onUndo={undoDart}
                  disabled={saving || state.status === 'FINISHED'}
                  undoDisabled={saving || state.throws.length === 0}
                />
              )}
              {!isAdmin && state.status !== 'FINISHED' && (
                <p className="flex-none text-center text-xs text-slate-500">
                  Podgląd na żywo — tylko prowadzący może wprowadzać wyniki.
                </p>
              )}
              {isAdmin && state.status === 'FINISHED' && session?.pendingLegId && saveFailed && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={retryLegSave}
                  className="mx-auto block rounded-lg border border-amber-700 px-4 py-2 text-sm font-semibold text-amber-200 hover:bg-amber-950 disabled:opacity-50"
                >
                  Ponów zapis lega
                </button>
              )}
              {isAdmin && state.status === 'FINISHED' && session?.pendingLegId && !saveFailed && (
                <p className="flex-none text-center text-[9px] text-slate-500">
                  Leg zostanie zapisany automatycznie za chwilę. Możesz jeszcze cofnąć ostatnią lotkę.
                </p>
              )}
            </>
          )}
      </div>
    </main>
  );
}
