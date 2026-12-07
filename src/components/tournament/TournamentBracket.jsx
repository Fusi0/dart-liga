import { MatchCard } from './MatchCard';

const STAGE_COLUMNS = [
  { key: 'PRELIM', title: 'Runda wstępna / 1/8 finału', phases: ['PRELIM'] },
  { key: 'QUARTERFINAL', title: 'Ćwierćfinały', phases: ['QUARTERFINAL'] },
  { key: 'LUCKY_LOSER', title: 'Baraż Lucky Losera', phases: ['LUCKY_LOSER'] },
  { key: 'SEMIFINAL', title: 'Półfinały', phases: ['SEMIFINAL'] },
  { key: 'FINAL', title: 'Mecze o miejsca', phases: ['FINAL', 'THIRD_PLACE'] },
];

function getMatchPhase(match) {
  return match.phase || match.stage;
}

export function TournamentBracket({
  matchday,
  matches,
  players,
  saving,
  onSelectMatch,
  onRetryAdvance,
  onNewMatchday,
  isAdmin,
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
          {!isAdmin && (
            <span className="text-xs text-slate-500">
          Zarządzanie turniejem ma konto prowadzącego
            </span>
          )}
          {readOnly && (
            isAdmin && <button
              type="button"
              onClick={onNewMatchday}
              className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500"
            >
              Nowa kolejka
            </button>
          )}
        </div>
      </header>

      <div className="-mx-4 overflow-x-auto px-4 pb-3 sm:mx-0 sm:px-0">
        <div className="flex min-w-max items-start gap-3 sm:gap-4">
          {STAGE_COLUMNS.map(({ key, title, phases }) => {
            const stageMatches = matches.filter((match) =>
              phases.includes(getMatchPhase(match)),
            );
            if (!stageMatches.length) return null;
            return (
              <section key={key} className="w-64 shrink-0 space-y-3">
                <h2 className="min-h-7 text-sm font-semibold text-white sm:text-base">
                  {title}
                </h2>
                <div className="space-y-3">
                  {stageMatches.map((match) => (
                    <MatchCard
                      key={match.id}
                      match={match}
                      playerById={playerById}
                      saving={saving}
                      readOnly={readOnly}
                      isAdmin={isAdmin}
                      onSelectMatch={onSelectMatch}
                      onRetryAdvance={onRetryAdvance}
                    />
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </section>
  );
}
