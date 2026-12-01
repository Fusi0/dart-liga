import { getCheckoutHint } from '../../utils/dartEngine';
import { calculatePlayerAverages } from '../../utils/statsCalculator';

function averageLabel(value) {
  return value.toFixed(1);
}

export function PlayerScoreCard({
  player,
  active,
  match,
  matchdayId,
  historicalLegs,
  currentPlayers,
  checkoutMode,
}) {
  const currentTurn =
    player.isTurnActive ? player.turns[player.turns.length - 1] : null;
  const darts = currentTurn?.darts || [];
  const dartsLeft = player.isTurnActive
    ? Math.max(1, 3 - player.dartsInTurn)
    : 3;
  const hint = getCheckoutHint(player.score, dartsLeft, checkoutMode);
  const averages = calculatePlayerAverages({
    playerId: player.id,
    matchId: match.id,
    matchdayId,
    legs: historicalLegs,
    currentPlayers,
  });
  const targetLegs = Math.ceil(match.best_of / 2);

  return (
    <article className={`relative overflow-hidden rounded-3xl border bg-slate-900 p-4 shadow-xl transition sm:p-6 ${active ? 'border-emerald-500 ring-2 ring-emerald-500/30' : 'border-slate-800'}`}>
      {active && <span className="absolute inset-y-0 left-0 w-1.5 bg-emerald-400" />}
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-slate-300">
            {player.nickname || player.name}
          </p>
          <p className="mt-2 text-6xl font-black tabular-nums tracking-tight text-white sm:text-7xl">
            {player.score}
          </p>
          <div className="mt-3 grid grid-cols-3 gap-1.5">
            {[0, 1, 2].map((index) => (
              <span
                key={index}
                className={`flex h-9 min-w-12 items-center justify-center rounded-lg border font-mono text-sm font-bold ${darts[index] ? 'border-slate-600 bg-slate-800 text-white' : 'border-dashed border-slate-700 text-slate-600'}`}
              >
                {darts[index] || '—'}
              </span>
            ))}
          </div>
          <p className="mt-1 text-center text-xs text-slate-500">
            Suma tury: {currentTurn?.pointsScored || 0}
          </p>
        </div>

        <div className="w-36 shrink-0 space-y-3 text-right sm:w-44">
          <div>
            <p className="text-[11px] uppercase tracking-wider text-slate-500">Legi</p>
            <p className="text-lg font-bold tabular-nums text-white">
              {player.legsWon} / {targetLegs}
            </p>
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-wider text-slate-500">Lotki w legu</p>
            <p className="text-lg font-bold tabular-nums text-white">{player.dartsThrown}</p>
          </div>
          <div className="space-y-1.5 border-t border-slate-800 pt-2">
            <p className="flex justify-between gap-2 text-xs text-slate-400">
              <span>Mecz:</span><b className="tabular-nums text-emerald-300">{averageLabel(averages.match)}</b>
            </p>
            <p className="flex justify-between gap-2 text-xs text-slate-400">
              <span>Dzisiaj:</span><b className="tabular-nums text-emerald-300">{averageLabel(averages.today)}</b>
            </p>
            <p className="flex justify-between gap-2 text-xs text-slate-400">
              <span>Ogólnie:</span><b className="tabular-nums text-emerald-300">{averageLabel(averages.overall)}</b>
            </p>
          </div>
        </div>
      </div>

      <div className="mt-4 min-h-6 border-t border-slate-800 pt-3">
        {hint ? (
          <p className="text-sm font-semibold text-amber-300">
            Checkout: <span className="font-mono">{hint}</span>
          </p>
        ) : (
          <p className="text-sm text-slate-600">Brak podpowiedzi checkoutu</p>
        )}
        {active && (
          <p className="mt-1 text-xs font-bold uppercase tracking-wider text-emerald-400">
            Teraz rzuca
          </p>
        )}
      </div>
    </article>
  );
}
