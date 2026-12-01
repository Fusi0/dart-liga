import { useCallback, useEffect, useState } from 'react';
import { MatchdaySetup } from './setup/MatchdaySetup';
import { MatchScoreboard } from './scoreboard/MatchScoreboard';
import { TournamentBracket } from './tournament/TournamentBracket';
import { fetchPlayers } from '../services/playerService';
import { fetchMatchdayResults } from '../services/matchdayService';
import {
  fetchActiveMatchday,
  fetchLatestMatchday,
  saveFinalPlacements,
} from '../services/matchdayService';
import { advanceMatch, fetchMatches } from '../services/matchService';
import { calculatePlacements } from '../utils/bracketGenerator';

function isComplete(matchList) {
  return matchList.length > 0 &&
    matchList.every((match) => match.status === 'FINISHED');
}

async function finalizeMatchday(matchday, matchList) {
  if (
    matchday.status === 'FINISHED' ||
    !isComplete(matchList)
  ) {
    return matchday;
  }
  const totalPlayers = matchday.config?.playerIds?.length ||
    new Set(matchList.flatMap((match) => [match.player1_id, match.player2_id]).filter(Boolean)).size;
  const playThirdPlace = matchday.config?.playThirdPlace ??
    matchList.some((match) => match.phase === 'THIRD_PLACE');
  const placements = calculatePlacements(
    matchList,
    Boolean(playThirdPlace),
    totalPlayers,
  );
  return saveFinalPlacements(matchday.id, placements);
}

async function fetchLeagueState() {
  const [players, results, activeMatchday] = await Promise.all([
    fetchPlayers(),
    fetchMatchdayResults(),
    fetchActiveMatchday(),
  ]);
  const matchday = activeMatchday || await fetchLatestMatchday();
  const matches = matchday ? await fetchMatches(matchday) : [];
  return {
    players,
    results,
    matchday: matchday ? await finalizeMatchday(matchday, matches) : null,
    matches,
  };
}

export function LeagueApp() {
  const [players, setPlayers] = useState([]);
  const [results, setResults] = useState([]);
  const [matchday, setMatchday] = useState(null);
  const [matches, setMatches] = useState([]);
  const [liveSessions, setLiveSessions] = useState({});
  const [selectedMatchId, setSelectedMatchId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    try {
      const state = await fetchLeagueState();
      setPlayers(state.players);
      setResults(state.results);
      setMatchday(state.matchday);
      setMatches(state.matches);
    } catch (loadError) {
      setError(`Nie udało się wczytać ligi: ${loadError.message}`);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetchLeagueState()
      .then((state) => {
        if (!active) return;
        setPlayers(state.players);
        setResults(state.results);
        setMatchday(state.matchday);
        setMatches(state.matches);
      })
      .catch((loadError) => {
        if (active) setError(`Nie udało się wczytać ligi: ${loadError.message}`);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const refreshMatches = useCallback(async (currentMatchday) => {
    const refreshedMatches = await fetchMatches(currentMatchday);
    const finalMatchday = await finalizeMatchday(
      currentMatchday,
      refreshedMatches,
    );
    setMatchday(finalMatchday);
    setMatches(refreshedMatches);
    if (finalMatchday.status === 'FINISHED') {
      setResults(await fetchMatchdayResults());
    }
    return { matches: refreshedMatches, matchday: finalMatchday };
  }, []);

  function updateMatch(updatedMatch) {
    setMatches((current) =>
      current.map((match) =>
        match.id === updatedMatch.id ? { ...match, ...updatedMatch } : match,
      ),
    );
  }

  async function handleStarted(newMatchday) {
    setSaving(true);
    setError('');
    try {
      const createdMatches = await fetchMatches(newMatchday);
      setMatchday(newMatchday);
      setMatches(createdMatches);
      setLiveSessions({});
      setSelectedMatchId(null);
    } catch (startError) {
      setError(`Kolejka została utworzona, ale nie udało się wczytać drabinki: ${startError.message}`);
    } finally {
      setSaving(false);
    }
  }

  async function handleLegSaved(updatedMatch) {
    if (!matchday) return;
    setSaving(true);
    setError('');
    try {
      if (updatedMatch.status === 'FINISHED') {
        await advanceMatch(updatedMatch);
      }
      await refreshMatches(matchday);
    } catch (saveError) {
      setError(`Nie udało się zaktualizować drabinki: ${saveError.message}`);
      throw saveError;
    } finally {
      setSaving(false);
    }
  }

  async function retryAdvance(match) {
    setSaving(true);
    setError('');
    try {
      await advanceMatch(match);
      if (matchday) await refreshMatches(matchday);
    } catch (advanceError) {
      setError(`Nie udało się ponowić awansu: ${advanceError.message}`);
    } finally {
      setSaving(false);
    }
  }

  function updateLiveSession(matchId, nextSession) {
    setLiveSessions((current) => {
      const next = { ...current };
      if (nextSession) next[matchId] = nextSession;
      else delete next[matchId];
      return next;
    });
  }

  function startNewMatchday() {
    setMatchday(null);
    setMatches([]);
    setSelectedMatchId(null);
    setLiveSessions({});
    setError('');
  }

  function retryLoad() {
    setError('');
    setLoading(true);
    loadData();
  }

  if (loading) {
    return <p className="py-16 text-center text-slate-400">Ładowanie ligi…</p>;
  }

  if (selectedMatchId && matchday) {
    const selectedMatch = matches.find((match) => match.id === selectedMatchId);
    if (selectedMatch) {
      return (
        <MatchScoreboard
          match={selectedMatch}
          matchday={matchday}
          players={players}
          liveSession={liveSessions[selectedMatch.id]}
          onLiveSessionChange={(session) =>
            updateLiveSession(selectedMatch.id, session)
          }
          onBack={() => setSelectedMatchId(null)}
          onMatchUpdated={updateMatch}
          onLegSaved={handleLegSaved}
        />
      );
    }
  }

  return (
    <>
      {error && (
        <div role="alert" className="mx-auto mb-4 max-w-6xl rounded-xl border border-red-900 bg-red-950/70 px-4 py-3 text-sm text-red-200">
          {error}
          <button
            type="button"
            onClick={retryLoad}
            className="ml-3 font-semibold underline"
          >
            Odśwież
          </button>
        </div>
      )}
      {matchday ? (
        <TournamentBracket
          matchday={matchday}
          matches={matches}
          players={players}
          saving={saving}
          onSelectMatch={setSelectedMatchId}
          onRetryAdvance={retryAdvance}
          onNewMatchday={startNewMatchday}
        />
      ) : (
        <MatchdaySetup
          players={players}
          results={results}
          onStarted={handleStarted}
        />
      )}
    </>
  );
}
