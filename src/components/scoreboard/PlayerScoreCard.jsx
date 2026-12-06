import {
  CHECKOUT_TABLE,
  getCheckoutSuggestion,
} from '../../utils/dartsEngine.ts';
import { calculatePlayerAverages } from '../../utils/statsCalculator';

function averageLabel(value) {
  return value.toFixed(1);
}

export function PlayerScoreCard({
  player,
  active,
  startsLeg,
  match,
  matchdayId,
  historicalLegs,
  currentPlayers,
}) {
  const currentTurn =
    player.isTurnActive ? player.turns[player.turns.length - 1] : null;
  const darts = currentTurn?.darts || [];
  const dartsLeft = player.isTurnActive
    ? Math.max(1, 3 - player.dartsInTurn)
    : 3;
  const hasTableCheckout = CHECKOUT_TABLE[player.score] != null;
  const hasOneDartCheckout =
    player.score === 50 ||
    (player.score >= 2 && player.score <= 40 && player.score % 2 === 0);
  const suggestion =
    hasTableCheckout || hasOneDartCheckout
      ? getCheckoutSuggestion(player.score, dartsLeft)
      : null;
  const hint = suggestion?.split(' ').join(' → ') || null;
  const averages = calculatePlayerAverages({
    playerId: player.id,
    matchId: match.id,
    matchdayId,
    legs: historicalLegs,
    currentPlayers,
  });
  const targetLegs = Math.ceil(match.best_of / 2);

  return (
    <article className={`relative grid min-h-0 grid-cols-[minmax(0,1fr)_minmax(112px,0.8fr)] items-center gap-x-2 overflow-hidden rounded-xl border bg-slate-900 px-2.5 py-1.5 transition sm:gap-x-4 sm:rounded-2xl sm:px-4 sm:py-2 ${active ? 'border-emerald-500 ring-1 ring-emerald-500/40' : 'border-slate-800'}`}>
      {active && <span className="absolute inset-y-0 left-0 w-1 bg-emerald-400" />}
      <div className="min-w-0">
        <div className="flex min-w-0 items-baseline gap-2">
          <p className="truncate text-xs font-semibold text-slate-300 sm:text-sm">
            {player.nickname || player.name}
          </p>
          {startsLeg && (
            <span
              aria-label="Rozpoczynał ten leg"
              title="Rozpoczynał ten leg"
              className="shrink-0 text-[10px]"
            >
              🎯
            </span>
          )}
          <p className="text-3xl font-black leading-none tabular-nums tracking-tight text-white sm:text-4xl">
            {player.score}
          </p>
          {active && (
            <span className="hidden text-[10px] font-bold uppercase tracking-wider text-emerald-400 sm:inline">
              Rzuca
            </span>
          )}
        </div>
        <div className="mt-1 flex items-center gap-1">
          <div className="grid grid-cols-3 gap-1">
            {[0, 1, 2].map((index) => (
              <span
                key={index}
                className={`flex h-6 min-w-8 items-center justify-center rounded border font-mono text-[11px] font-bold sm:h-7 sm:min-w-10 sm:text-xs ${darts[index] ? 'border-slate-600 bg-slate-800 text-white' : 'border-dashed border-slate-700 text-slate-600'}`}
              >
                {darts[index] || '—'}
              </span>
            ))}
          </div>
          <p className="ml-1 whitespace-nowrap text-[10px] text-slate-500 sm:text-xs">
            Σ {currentTurn?.pointsScored || 0}
          </p>
        </div>
      </div>

      <div className="min-w-0 text-right">
        <p className="truncate text-[9px] font-medium text-slate-500 sm:text-[10px]">
          Legi {player.legsWon}/{targetLegs} <span className="px-0.5">·</span> Lotki {player.dartsThrown}
        </p>
        <div className="mt-1 grid grid-cols-3 gap-1 text-center">
          {[
            ['Mecz', averages.match],
            ['Dziś', averages.today],
            ['Ogól.', averages.overall],
          ].map(([label, value]) => (
            <p key={label} className="min-w-0">
              <span className="block truncate text-[8px] uppercase leading-none tracking-wide text-slate-500 sm:text-[9px]">
                {label}
              </span>
              <b className="mt-0.5 block text-[10px] leading-none tabular-nums text-emerald-300 sm:text-xs">
                {averageLabel(value)}
              </b>
            </p>
          ))}
        </div>
      </div>

      <div className="col-span-2 flex min-w-0 items-center justify-between gap-2 border-t border-slate-800 pt-1">
        {hint ? (
          <p className="truncate text-[10px] font-semibold text-amber-300 sm:text-xs">
            Checkout <span className="font-mono">{hint}</span>
          </p>
        ) : (
          <span className="text-[9px] text-slate-600">Checkout —</span>
        )}
        {active && (
          <p className="shrink-0 text-[9px] font-bold uppercase tracking-wider text-emerald-400 sm:hidden">
            Teraz rzuca
          </p>
        )}
      </div>
    </article>
  );
}
