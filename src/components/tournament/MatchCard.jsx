function getPlayerName(id, playerById) {
  return id ? playerById.get(id)?.name || 'Nieznany gracz' : 'Oczekuje na awans';
}

export function MatchCard({
  match,
  playerById,
  onSelectMatch,
  onRetryAdvance,
  saving,
  readOnly,
  isAdmin,
}) {
  const ready = Boolean(match.player1_id && match.player2_id);
  const finished = match.status === 'FINISHED';
  const inProgress = match.status === 'IN_PROGRESS';
  const statusLabel = finished
    ? 'Zakończony'
    : inProgress
      ? 'W trakcie'
      : ready
        ? 'Gotowy'
        : 'Oczekuje';

  return (
    <article className="rounded-2xl border border-slate-800 bg-slate-900 p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-emerald-400">
            {match.label || match.stage}
          </p>
          <p className="mt-2 font-semibold text-white">
            {getPlayerName(match.player1_id, playerById)}
          </p>
          <p className="my-1 text-xs text-slate-500">vs</p>
          <p className="font-semibold text-white">
            {getPlayerName(match.player2_id, playerById)}
          </p>
        </div>
        <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${finished ? 'bg-emerald-950 text-emerald-300' : inProgress ? 'bg-amber-950 text-amber-300' : ready ? 'bg-blue-950 text-blue-300' : 'bg-slate-800 text-slate-400'}`}>
          {statusLabel}
        </span>
      </div>

      {ready && (
        <div className="mt-4 flex items-center justify-between border-t border-slate-800 pt-3">
          <span className="text-sm font-medium text-slate-300">
            Legi: {match.player1_legs || 0}–{match.player2_legs || 0}
          </span>
          <span className="text-xs text-slate-500">
            BO{match.best_of} · {match.starting_score}
          </span>
        </div>
      )}

      {ready && (!isAdmin || (!readOnly && !finished)) && (
        <button
          type="button"
          disabled={saving}
          onClick={() => onSelectMatch(match.id)}
          className="mt-4 w-full rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-emerald-500 disabled:opacity-50"
        >
          {!isAdmin
            ? 'Podgląd meczu'
            : inProgress
              ? 'Kontynuuj mecz'
              : 'Graj mecz'}
        </button>
      )}

      {isAdmin && !readOnly && finished && (match.next_match_id || match.loser_next_match_id) && (
        <button
          type="button"
          disabled={saving}
          onClick={() => onRetryAdvance(match)}
          className="mt-4 w-full rounded-lg border border-amber-700 px-4 py-2 text-sm font-semibold text-amber-300 hover:bg-amber-950/50 disabled:opacity-50"
        >
          Ponów awans
        </button>
      )}
    </article>
  );
}
