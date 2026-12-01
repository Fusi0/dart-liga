import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  saveCompletedLeg,
  startMatch,
} from '../../services/matchService';
import { fetchLegStats } from '../../services/statsService';
import { createLegState, throwDart, undoLastDart } from '../../utils/dartEngine';
import { DartKeypad } from './DartKeypad';
import { PlayerScoreCard } from './PlayerScoreCard';

function playerName(playerId, playerById) {
  return playerById.get(playerId)?.nickname ||
    playerById.get(playerId)?.name ||
    'Nieznany gracz';
}

function formatName(stage) {
  return {
    QUARTERFINAL: 'ĆWIERĆFINAŁ',
    LUCKY_LOSER: 'BARAŻ LUCKY LOSERA',
    SEMIFINAL: 'PÓŁFINAŁ',
    FINAL: 'FINAŁ',
    THIRD_PLACE: 'MECZ O 3. MIEJSCE',
  }[stage] || stage;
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
}) {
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
    setSaving(true);
    setError('');
    try {
      const updatedMatch = await startMatch(match.id);
      onMatchUpdated(updatedMatch);
      const completedLegs =
        (updatedMatch.player1_legs || 0) + (updatedMatch.player2_legs || 0);
      const legState = createLegState({
        startingScore: updatedMatch.starting_score,
        checkoutMode: updatedMatch.checkout_mode,
        startingPlayerIndex: completedLegs % 2,
        players: [
          {
            id: updatedMatch.player1_id,
            name: playerName(updatedMatch.player1_id, playerById),
            legsWon: updatedMatch.player1_legs || 0,
          },
          {
            id: updatedMatch.player2_id,
            name: playerName(updatedMatch.player2_id, playerById),
            legsWon: updatedMatch.player2_legs || 0,
          },
        ],
      });
      onLiveSessionChange({
        matchId: match.id,
        state: legState,
        pendingLegId: null,
      });
    } catch (startError) {
      setError(`Nie udało się rozpocząć lega: ${startError.message}`);
    } finally {
      setSaving(false);
    }
  }

  const persistFinishedLeg = useCallback(async (nextState, pendingLegId) => {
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
      setError(`Nie udało się zapisać lega: ${saveError.message}`);
      setSaveFailed(true);
      setSaving(false);
      return;
    }

    onMatchUpdated(updatedMatch);
    onLiveSessionChange(null);
    try {
      await onLegSaved(updatedMatch);
    } catch (advanceError) {
      setError(`Leg zapisano, ale nie udało się zaktualizować drabinki: ${advanceError.message}`);
    }
    try {
      await loadStats();
    } catch (statsError) {
      setError(`Leg zapisano, ale nie udało się odświeżyć statystyk: ${statsError.message}`);
    }
    setSaving(false);
  }, [match, onLegSaved, onLiveSessionChange, onMatchUpdated, loadStats]);

  async function handleDart(token) {
    if (!state || state.status === 'FINISHED') return;
    try {
      const nextState = throwDart(state, token, match.checkout_mode);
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
    if (!state || !state.throws.length) return;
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
    session?.pendingLegId,
    saving,
    saveFailed,
    persistFinishedLeg,
  ]);

  const isMatchFinished = match.status === 'FINISHED';
  const matchWinner = playerName(match.winner_id, playerById);
  const targetLegs = Math.ceil(match.best_of / 2);

  return (
    <main className="fixed inset-0 z-50 overflow-y-auto bg-slate-950 text-white">
      <div className="min-h-full">
        <header className="sticky top-0 z-10 border-b border-slate-800 bg-slate-950/95 px-4 py-3 backdrop-blur sm:px-6">
          <div className="mx-auto flex max-w-6xl items-center gap-4">
            <button
              type="button"
              onClick={onBack}
              className="shrink-0 rounded-lg border border-slate-700 px-3 py-2 text-sm font-semibold text-slate-200 hover:border-emerald-500 hover:text-white"
            >
              ← Wróć do drabinki
            </button>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-bold tracking-[0.16em] text-emerald-400">
                {formatName(match.stage)}
              </p>
              <p className="truncate text-sm font-semibold text-white">
                BO{match.best_of} • {match.starting_score} pkt •{' '}
                {match.checkout_mode === 'STRAIGHT_OUT' ? 'Straight Out' : 'Double Out'}
              </p>
            </div>
          </div>
        </header>

        <div className="mx-auto max-w-6xl space-y-5 px-4 py-5 sm:px-6 sm:py-7">
          {error && (
            <p role="alert" className="rounded-xl border border-red-900 bg-red-950/70 px-4 py-3 text-sm text-red-200">
              {error}
            </p>
          )}

          {isMatchFinished ? (
            <section className="mx-auto max-w-2xl rounded-3xl border border-emerald-700 bg-slate-900 p-8 text-center shadow-2xl">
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
          ) : !state ? (
            <section className="mx-auto max-w-xl rounded-3xl border border-slate-800 bg-slate-900 p-8 text-center">
              <p className="text-sm font-bold uppercase tracking-widest text-emerald-400">
                {formatName(match.stage)}
              </p>
              <h1 className="mt-3 text-2xl font-bold text-white">
                {playerName(match.player1_id, playerById)} vs {playerName(match.player2_id, playerById)}
              </h1>
              <p className="mt-4 text-lg font-semibold tabular-nums text-slate-300">
                Legi {match.player1_legs || 0}–{match.player2_legs || 0} · do {targetLegs}
              </p>
              <button
                type="button"
                disabled={saving}
                onClick={beginLeg}
                className="mt-7 rounded-xl bg-emerald-600 px-7 py-3 font-bold text-white hover:bg-emerald-500 disabled:opacity-50"
              >
                {saving ? 'Ładowanie…' : `Rozpocznij leg ${(match.player1_legs || 0) + (match.player2_legs || 0) + 1}`}
              </button>
            </section>
          ) : (
            <>
              {state.lastEvent?.message && (
                <p
                  role="status"
                  className={`rounded-xl border px-4 py-3 text-center text-sm font-bold ${state.status === 'FINISHED' ? 'border-emerald-700 bg-emerald-950 text-emerald-200' : 'border-amber-700 bg-amber-950 text-amber-200'}`}
                >
                  {state.lastEvent.message}
                </p>
              )}
              {loadingStats && (
                <p className="text-center text-xs text-slate-500">Pobieranie średnich 3DA…</p>
              )}
              <div className="grid gap-3 md:grid-cols-2">
                {state.players.map((player, index) => (
                  <PlayerScoreCard
                    key={player.id}
                    player={player}
                    active={state.currentPlayerIndex === index && state.status !== 'FINISHED'}
                    match={match}
                    matchdayId={matchday.id}
                    historicalLegs={historicalLegs}
                    currentPlayers={state.players}
                    checkoutMode={match.checkout_mode}
                  />
                ))}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900 px-4 py-3">
                <p className="text-sm text-slate-400">
                  Wynik meczu: <b className="text-white">{match.player1_legs || 0}–{match.player2_legs || 0}</b>
                  <span className="ml-2 text-xs">· pierwszy do {targetLegs} legów</span>
                </p>
                <p className="text-sm font-semibold text-emerald-300">
                  Rzuca: {playerName(state.players[state.currentPlayerIndex]?.id, playerById)}
                </p>
              </div>
              <DartKeypad
                onDart={handleDart}
                onUndo={undoDart}
                disabled={saving || state.status === 'FINISHED'}
                undoDisabled={saving || state.throws.length === 0}
              />
              {state.status === 'FINISHED' && session?.pendingLegId && saveFailed && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={retryLegSave}
                  className="mx-auto block rounded-lg border border-amber-700 px-4 py-2 text-sm font-semibold text-amber-200 hover:bg-amber-950 disabled:opacity-50"
                >
                  Ponów zapis lega
                </button>
              )}
              {state.status === 'FINISHED' && session?.pendingLegId && !saveFailed && (
                <p className="text-center text-xs text-slate-500">
                  Leg zostanie zapisany automatycznie za chwilę. Możesz jeszcze cofnąć ostatnią lotkę.
                </p>
              )}
            </>
          )}
        </div>
      </div>
    </main>
  );
}
