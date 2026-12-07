import { useCallback, useEffect, useState } from 'react';
import { AuthGate } from './components/AuthGate';
import { LeagueApp } from './components/LeagueApp';
import { MatchdaySetup } from './components/setup/MatchdaySetup';
import { LeaderboardView } from './components/leaderboard/LeaderboardView';
import { MatchdayHistoryView } from './components/history/MatchdayHistoryView';
import { Navbar } from './components/Navbar';
import { fetchLeaderboardData } from './services/leaderboardService';
import { fetchPlayers } from './services/playerService';
import {
  fetchActiveMatchday,
  fetchMatchdayResults,
} from './services/matchdayService';

const EMPTY_RECORDS = {
  highFinish: null,
  most180s: null,
  bestMatch3DA: null,
  fastestLeg: null,
};

function AuthenticatedApp({ isAdmin }) {
  const [activeView, setActiveView] = useState('leaderboard');
  const [leaderboardData, setLeaderboardData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [newTournamentSetup, setNewTournamentSetup] = useState(null);
  const [tournamentKey, setTournamentKey] = useState(0);

  const refreshLeaderboard = useCallback(async () => {
    setLoading(true);
    try {
      setLeaderboardData(await fetchLeaderboardData());
      setError('');
    } catch (loadError) {
      setError(`Nie udało się wczytać danych ligi: ${loadError.message}`);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (activeView === 'tournament') return undefined;
    let active = true;
    fetchLeaderboardData()
      .then((data) => {
        if (!active) return;
        setLeaderboardData(data);
        setError('');
      })
      .catch((loadError) => {
        if (active) setError(`Nie udało się wczytać danych ligi: ${loadError.message}`);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [activeView]);

  async function handleNewTournament() {
    if (!isAdmin) return;
    setError('');
    try {
      const activeMatchday = await fetchActiveMatchday();
      setActiveView('tournament');
      if (activeMatchday) {
        setNewTournamentSetup(null);
        setTournamentKey((key) => key + 1);
        return;
      }

      const [players, results] = await Promise.all([
        fetchPlayers(),
        fetchMatchdayResults(),
      ]);
      setNewTournamentSetup({
        players,
        results,
        standings: leaderboardData?.standings || [],
      });
    } catch (loadError) {
      setError(`Nie udało się przygotować nowego turnieju: ${loadError.message}`);
    }
  }

  async function handleTournamentStarted() {
    setNewTournamentSetup(null);
    setTournamentKey((key) => key + 1);
    await refreshLeaderboard();
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <Navbar activeView={activeView} onChange={setActiveView} />
      {error && (
        <p
          role="alert"
          className="mx-auto mt-4 max-w-6xl rounded-xl border border-red-900 bg-red-950/70 px-4 py-3 text-sm text-red-200"
        >
          {error}
          <button
            type="button"
            onClick={refreshLeaderboard}
            className="ml-3 font-semibold underline"
          >
            Odśwież
          </button>
        </p>
      )}

      {activeView === 'leaderboard' && (
        <LeaderboardView
          standings={leaderboardData?.standings || []}
          records={leaderboardData?.records || EMPTY_RECORDS}
          finishedMatchdays={leaderboardData?.history.length || 0}
          loading={loading}
          isAdmin={isAdmin}
          onNewTournament={isAdmin ? handleNewTournament : undefined}
        />
      )}

      {activeView === 'history' && (
        <MatchdayHistoryView
          history={leaderboardData?.history || []}
          loading={loading}
        />
      )}

      {activeView === 'tournament' && newTournamentSetup && (
        <MatchdaySetup
          {...newTournamentSetup}
          isAdmin={isAdmin}
          onStarted={handleTournamentStarted}
        />
      )}

      <div className={activeView === 'tournament' && !newTournamentSetup ? '' : 'hidden'}>
        <LeagueApp key={tournamentKey} isAdmin={isAdmin} />
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AuthGate>
      {({ isAdmin }) => (
        <AuthenticatedApp isAdmin={isAdmin} />
      )}
    </AuthGate>
  );
}
