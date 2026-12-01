import { useState } from 'react';

const SECTORS = Array.from({ length: 20 }, (_, index) => index + 1);

export function DartKeypad({ onDart, onUndo, disabled, undoDisabled }) {
  const [modifier, setModifier] = useState('S');

  function submitDart(token) {
    if (disabled) return;
    onDart(token);
    setModifier('S');
  }

  function submitSector(sector) {
    if (sector === 25) {
      submitDart(modifier === 'D' ? 'BULL' : '25');
      return;
    }
    submitDart(`${modifier}${sector}`);
  }

  return (
    <section className="mx-auto w-full max-w-3xl shrink-0 rounded-xl border border-slate-800 bg-slate-900 p-2 shadow-2xl sm:rounded-2xl sm:p-3">
      <div className="grid grid-cols-5 gap-1 sm:gap-2">
        {SECTORS.map((sector) => (
          <button
            key={sector}
            type="button"
            disabled={disabled}
            onClick={() => submitSector(sector)}
            className="h-[clamp(2rem,7.2dvh,3.5rem)] rounded-md border border-slate-700 bg-slate-800 text-sm font-bold text-white transition hover:border-emerald-500 hover:bg-emerald-950 disabled:cursor-not-allowed disabled:opacity-40 sm:h-[clamp(2.5rem,8dvh,4rem)] sm:rounded-lg sm:text-lg"
          >
            {sector}
          </button>
        ))}
      </div>

      <div className="mt-1 grid grid-cols-5 gap-1 sm:mt-2 sm:gap-2">
        <button
          type="button"
          disabled={disabled || modifier === 'T'}
          onClick={() => submitSector(25)}
          className="h-[clamp(2.25rem,6.8dvh,3.25rem)] rounded-md border border-amber-700 bg-amber-950/60 text-xs font-bold text-amber-200 transition hover:bg-amber-900 disabled:cursor-not-allowed disabled:opacity-40 sm:rounded-lg sm:text-sm"
        >
          25
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={() => submitDart('MISS')}
          className="h-[clamp(2.25rem,6.8dvh,3.25rem)] rounded-md border border-slate-700 bg-slate-800 text-[10px] font-bold text-slate-200 hover:bg-slate-700 disabled:opacity-40 sm:rounded-lg sm:text-xs"
        >
          0 · Pudło
        </button>
        <button
          type="button"
          disabled={disabled}
          aria-pressed={modifier === 'D'}
          onClick={() => setModifier((current) => current === 'D' ? 'S' : 'D')}
          className={`h-[clamp(2.25rem,6.8dvh,3.25rem)] rounded-md border text-[9px] font-bold transition disabled:opacity-40 sm:rounded-lg sm:text-xs ${modifier === 'D' ? 'border-amber-400 bg-amber-500 text-slate-950' : 'border-amber-900 bg-slate-800 text-amber-300 hover:bg-amber-950'}`}
        >
          DOUBLE
        </button>
        <button
          type="button"
          disabled={disabled}
          aria-pressed={modifier === 'T'}
          onClick={() => setModifier((current) => current === 'T' ? 'S' : 'T')}
          className={`h-[clamp(2.25rem,6.8dvh,3.25rem)] rounded-md border text-[9px] font-bold transition disabled:opacity-40 sm:rounded-lg sm:text-xs ${modifier === 'T' ? 'border-orange-400 bg-orange-600 text-white' : 'border-orange-900 bg-slate-800 text-orange-300 hover:bg-orange-950'}`}
        >
          TRIPLE
        </button>
        <button
          type="button"
          disabled={undoDisabled}
          onClick={onUndo}
          className="h-[clamp(2.25rem,6.8dvh,3.25rem)] rounded-md border border-red-900 bg-red-950/70 text-[9px] font-bold text-red-200 hover:bg-red-900 disabled:cursor-not-allowed disabled:opacity-40 sm:rounded-lg sm:text-xs"
        >
          ← Cofnij
        </button>
      </div>
    </section>
  );
}
