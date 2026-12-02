import { useState } from 'react';

const PHASE_ORDER = [
  ['PRELIM', 'Runda wstępna / 1/8 finału'],
  ['QUARTERFINAL', 'Ćwierćfinały'],
  ['LUCKY_LOSER', 'Baraż Lucky Losera'],
  ['SEMIFINAL', 'Półfinały'],
  ['THIRD_PLACE', 'Mecz o 3. miejsce'],
  ['FINAL', 'Finał'],
];

function phaseOf(match) {
  return match.phase || match.stage;
}

function formatDate(value) {
  if (!value) return 'Data nieznana';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Data nieznana'
    : new Intl.DateTimeFormat('pl-PL', {
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(date);
}

function matchdayDate(matchday) {
  return matchday.played_at || matchday.created_at;
}

function ResultsSummary({ results }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[400px] text-left text-sm">
        <thead className="text-[10px] uppercase tracking-wide text-slate-500">
          <tr>
            <th className="px-3 py-2 font-semibold">Miejsce</th>
            <th className="px-3 py-2 font-semibold">Gracz</th>
            <th className="px-3 py-2 text-right font-semibold">Pkt</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-800">
          {results.map((result) => (
            <tr key={result.player_id}>
              <td className="px-3 py-2 font-bold tabular-nums text-slate-300">
                {result.placement}.
              </td>
              <td className="px-3 py-2 text-white">{result.playerName}</td>
              <td className="px-3 py-2 text-right font-bold tabular-nums text-emerald-300">
                {result.leaguePoints}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function MatchResults({ matches }) {
  const availablePhases = PHASE_ORDER
    .map(([phase, title]) => ({
      phase,
      title,
      matches: matches.filter((match) => phaseOf(match) === phase),
    }))
    .filter((entry) => entry.matches.length > 0);

  return (
    <div className="space-y-5">
      {availablePhases.map(({ phase, title, matches: phaseMatches }) => (
        <section key={phase}>
          <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-emerald-400">
            {title}
          </h4>
          <div className="space-y-2">
            {phaseMatches.map((match) => (
              <article
                key={match.id}
                className="rounded-xl border border-slate-800 bg-slate-950/60 p-3"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-white">
                      {match.player1Name || 'Oczekuje'}{' '}
                      <span className="text-slate-600">vs</span>{' '}
                      {match.player2Name || 'Oczekuje'}
                    </p>
                  </div>
                  <p className="shrink-0 rounded-lg bg-slate-800 px-2.5 py-1 text-sm font-black tabular-nums text-white">
                    {match.player1_legs || 0}–{match.player2_legs || 0}
                  </p>
                </div>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px] text-slate-500">
                  <span>
                    BO{match.best_of} · {match.starting_score} pkt
                  </span>
                  <span className="tabular-nums">
                    3DA: {(match.player1Average3DA || 0).toFixed(1)} /{' '}
                    {(match.player2Average3DA || 0).toFixed(1)}
                  </span>
                </div>
              </article>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

function HistoryCard({ matchday, expanded, onToggle }) {
  const podium = matchday.results.filter(
    (result) => Number(result.placement) <= 3,
  );
  const checkout =
    matchday.default_checkout_mode === 'STRAIGHT_OUT'
      ? 'Straight Out'
      : 'Double Out';

  return (
    <article className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900">
      <button
        type="button"
        aria-expanded={expanded}
        onClick={onToggle}
        className="w-full p-4 text-left transition hover:bg-slate-800/40 sm:p-5"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="truncate text-lg font-bold text-white">
              {matchday.name || 'Wieczór ligowy'}
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              {formatDate(matchdayDate(matchday))}
            </p>
          </div>
          <span className="shrink-0 rounded-full bg-slate-800 px-3 py-1 text-xs font-semibold text-slate-300">
            {matchday.participantCount} graczy
          </span>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400">
          <span>{matchday.default_starting_score || '—'} pkt</span>
          <span>•</span>
          <span>{checkout}</span>
          <span>•</span>
          <span>{matchday.matches.length} meczów</span>
        </div>

        {podium.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2">
            {podium.map((result) => (
              <span
                key={result.player_id}
                className={`rounded-lg border px-2.5 py-1 text-xs ${Number(result.placement) === 1 ? 'border-amber-700/60 bg-amber-950/40 text-amber-200' : Number(result.placement) === 2 ? 'border-slate-700 bg-slate-800 text-slate-200' : 'border-orange-900/60 bg-orange-950/30 text-orange-200'}`}
              >
                {result.placement}. {result.playerName}
              </span>
            ))}
          </div>
        )}
        <p className="mt-3 text-xs font-semibold text-emerald-400">
          {expanded ? 'Ukryj podsumowanie' : 'Pokaż podsumowanie'}{' '}
          <span aria-hidden="true">{expanded ? '↑' : '↓'}</span>
        </p>
      </button>

      {expanded && (
        <div className="grid gap-5 border-t border-slate-800 p-4 sm:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] sm:p-5">
          <section>
            <h3 className="mb-2 font-semibold text-white">Klasyfikacja końcowa</h3>
            <ResultsSummary results={matchday.results} />
          </section>
          <section>
            <h3 className="mb-3 font-semibold text-white">Wyniki meczów</h3>
            <MatchResults matches={matchday.matches} />
          </section>
        </div>
      )}
    </article>
  );
}

export function MatchdayHistoryView({ history, loading }) {
  const [selectedMatchdayId, setSelectedMatchdayId] = useState(null);

  return (
    <section className="mx-auto max-w-6xl space-y-6 py-5 sm:space-y-8 sm:py-7">
      <header>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-400 sm:text-sm">
          Sezon ligowy
        </p>
        <h1 className="mt-1 text-2xl font-bold text-white sm:mt-2 sm:text-3xl">
          Historia wieczorów
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Zakończone kolejki i pełne wyniki turniejów
        </p>
      </header>

      {loading && (
        <p className="text-sm text-slate-500">Pobieranie historii…</p>
      )}
      {!loading && history.length === 0 && (
        <div className="rounded-2xl border border-dashed border-slate-700 bg-slate-900/50 p-8 text-center">
          <p className="font-semibold text-white">Brak zakończonych wieczorów</p>
          <p className="mt-2 text-sm text-slate-400">
            Po rozegraniu pierwszej kolejki podsumowanie pojawi się tutaj.
          </p>
        </div>
      )}

      <div className="space-y-3">
        {history.map((matchday) => (
          <HistoryCard
            key={matchday.id}
            matchday={matchday}
            expanded={selectedMatchdayId === matchday.id}
            onToggle={() =>
              setSelectedMatchdayId((current) =>
                current === matchday.id ? null : matchday.id,
              )
            }
          />
        ))}
      </div>
    </section>
  );
}
