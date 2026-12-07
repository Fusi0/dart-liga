function RecordCard({ title, value, subtitle, accent }) {
  return (
    <article className="min-w-0 rounded-2xl border border-slate-800 bg-slate-900 p-3 sm:p-4">
      <p className="truncate text-[10px] font-bold uppercase tracking-wider text-slate-500 sm:text-xs">
        {title}
      </p>
      <p className={`mt-2 truncate text-xl font-black tabular-nums sm:text-2xl ${accent || 'text-white'}`}>
        {value}
      </p>
      <p className="mt-1 truncate text-xs text-slate-400">{subtitle || 'Brak rekordu'}</p>
    </article>
  );
}

function rankBadgeClass(rank) {
  if (rank === 1) return 'border-amber-400/40 bg-amber-400/15 text-amber-300';
  if (rank === 2) return 'border-slate-300/30 bg-slate-300/10 text-slate-200';
  if (rank === 3) return 'border-orange-700/50 bg-orange-900/30 text-orange-300';
  return 'border-slate-800 bg-slate-950 text-slate-400';
}

export function LeaderboardView({
  standings,
  records,
  finishedMatchdays,
  loading,
  isAdmin,
  onNewTournament,
}) {
  const highFinish = records.highFinish;
  const most180s = records.most180s;
  const bestMatch = records.bestMatch3DA;
  const fastestLeg = records.fastestLeg;

  return (
    <section className="mx-auto max-w-6xl space-y-6 py-5 sm:space-y-8 sm:py-7">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-400 sm:text-sm">
            Sezon ligowy
          </p>
          <h1 className="mt-1 text-2xl font-bold text-white sm:mt-2 sm:text-3xl">
            Tabela ligowa
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Klasyfikacja i rekordy sezonu
          </p>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={onNewTournament}
            className="rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-emerald-500"
          >
            + Nowy turniej
          </button>
        )}
      </header>

      <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
        <RecordCard
          title="Najwyższy checkout"
          value={highFinish ? highFinish.score : '—'}
          subtitle={highFinish?.playerName}
          accent="text-amber-300"
        />
        <RecordCard
          title="Najwięcej 180-tek"
          value={most180s ? most180s.count : '—'}
          subtitle={most180s?.playerName}
          accent="text-emerald-300"
        />
        <RecordCard
          title="Najwyższa średnia meczu"
          value={bestMatch ? bestMatch.average3DA.toFixed(1) : '—'}
          subtitle={bestMatch ? `${bestMatch.playerName} · ${bestMatch.matchScore}` : null}
          accent="text-sky-300"
        />
        <RecordCard
          title="Najszybszy leg"
          value={fastestLeg ? `${fastestLeg.darts} lotek` : '—'}
          subtitle={fastestLeg ? `${fastestLeg.playerName} · ${fastestLeg.startingScore || '?'} pkt` : null}
          accent="text-violet-300"
        />
      </div>

      {finishedMatchdays === 0 && (
        <div className="rounded-2xl border border-emerald-900/70 bg-emerald-950/30 p-4 sm:p-5">
          <p className="font-semibold text-emerald-200">
            Sezon dopiero się zaczyna
          </p>
          <p className="mt-1 text-sm text-slate-400">
            Po pierwszym zakończonym wieczorze pojawią się tu punkty, podium i bilans legów.
          </p>
        </div>
      )}

      <section className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900">
        <div className="flex items-center justify-between gap-3 border-b border-slate-800 px-4 py-3 sm:px-5">
          <div>
            <h2 className="font-semibold text-white">Klasyfikacja generalna</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {standings.length} aktywnych graczy · {finishedMatchdays} zakończonych kolejek
            </p>
          </div>
          {loading && <span className="text-xs text-slate-500">Odświeżanie…</span>}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] border-collapse text-left text-sm">
            <thead className="bg-slate-950/60 text-[11px] uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3 font-semibold">Poz.</th>
                <th className="px-4 py-3 font-semibold">Gracz</th>
                <th className="bg-emerald-950/50 px-4 py-3 text-right font-semibold text-emerald-300">
                  Punkty
                </th>
                <th className="px-4 py-3 text-center font-semibold">Kolejki</th>
                <th className="px-4 py-3 text-center font-semibold">1. msc / Podium</th>
                <th className="px-4 py-3 text-center font-semibold">Legi (+/−)</th>
                <th className="px-4 py-3 text-right font-semibold">Śr. 3DA</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {standings.map((player) => (
                <tr key={player.id} className="transition hover:bg-slate-800/40">
                  <td className="px-4 py-3">
                    <span className={`inline-flex size-8 items-center justify-center rounded-full border text-xs font-bold ${rankBadgeClass(player.rank)}`}>
                      {player.rank}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-white">{player.name}</p>
                    {player.nickname && (
                      <p className="mt-0.5 text-xs text-slate-500">{player.nickname}</p>
                    )}
                  </td>
                  <td className="whitespace-nowrap bg-emerald-950/30 px-4 py-3 text-right text-base font-black tabular-nums text-emerald-300">
                    {player.leaguePoints}
                  </td>
                  <td className="px-4 py-3 text-center tabular-nums text-slate-300">
                    {player.playedMatchdays}
                  </td>
                  <td className="px-4 py-3 text-center tabular-nums text-slate-300">
                    {player.wins} <span className="text-slate-600">/</span> {player.podiums}
                  </td>
                  <td className="px-4 py-3 text-center tabular-nums text-slate-300">
                    {player.legsWon}–{player.legsLost}{' '}
                    <span className={player.legsDiff > 0 ? 'text-emerald-400' : player.legsDiff < 0 ? 'text-red-400' : 'text-slate-500'}>
                      ({player.legsDiff > 0 ? '+' : ''}{player.legsDiff})
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-slate-300">
                    {player.overall3DA.toFixed(1)}
                  </td>
                </tr>
              ))}
              {standings.length === 0 && (
                <tr>
                  <td colSpan="7" className="px-4 py-8 text-center text-sm text-slate-500">
                    Brak aktywnych graczy.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </section>
  );
}
