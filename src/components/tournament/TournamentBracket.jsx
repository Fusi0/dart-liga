import { MatchCard } from './MatchCard';

const STAGES = [
  ['QUARTERFINAL', 'Ćwierćfinały'],
  ['LUCKY_LOSER', 'Baraż Lucky Losera'],
  ['SEMIFINAL', 'Półfinały'],
  ['FINAL', 'Finał'],
  ['THIRD_PLACE', 'Mecz o 3. miejsce'],
];

export function TournamentBracket({
  matchday,
  matches,
  players,
  saving,
  onSelectMatch,
  onRetryAdvance,
  onNewMatchday,
}) {
  const playerById = new Map(players.map((player) => [player.id, player]));
  const readOnly = matchday.status === 'FINISHED';
  const finishedCount = matches.filter(
    (match) => match.status === 'FINISHED',
  ).length;

  return (
    <section className="mx-auto max-w-6xl space-y-6 py-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-emerald-400">
            Drabinka turniejowa
          </p>
          <h1 className="mt-2 text-3xl font-bold text-white">
            {matchday.name || 'Trwająca kolejka'}
          </h1>
          <p className="mt-2 text-sm text-slate-400">
            {finishedCount} / {matches.length} meczów zakończonych
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className={`rounded-full px-3 py-1.5 text-xs font-semibold ${readOnly ? 'bg-slate-800 text-slate-300' : 'bg-emerald-950 text-emerald-300'}`}>
            {readOnly ? 'Kolejka zakończona' : 'W trakcie'}
          </span>
          {readOnly && (
            <button
              type="button"
              onClick={onNewMatchday}
              className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500"
            >
              Nowa kolejka
            </button>
          )}
        </div>
      </header>

      {STAGES.map(([phase, title]) => {
        const stageMatches = matches.filter((match) => match.phase === phase);
        if (!stageMatches.length) return null;
        return (
          <section key={phase} className="space-y-3">
            <h2 className="text-lg font-semibold text-white">{title}</h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {stageMatches.map((match) => (
                <MatchCard
                  key={match.id}
                  match={match}
                  playerById={playerById}
                  saving={saving}
                  readOnly={readOnly}
                  onSelectMatch={onSelectMatch}
                  onRetryAdvance={onRetryAdvance}
                />
              ))}
            </div>
          </section>
        );
      })}
    </section>
  );
}
