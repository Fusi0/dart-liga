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
    <section className="mx-auto w-full max-w-3xl rounded-3xl border border-slate-800 bg-slate-900 p-4 shadow-2xl sm:p-6">
      <div className="grid grid-cols-5 gap-2 sm:gap-3">
        {SECTORS.map((sector) => (
          <button
            key={sector}
            type="button"
            disabled={disabled}
            onClick={() => submitSector(sector)}
            className="min-h-12 rounded-xl border border-slate-700 bg-slate-800 text-lg font-bold text-white transition hover:border-emerald-500 hover:bg-emerald-950 disabled:cursor-not-allowed disabled:opacity-40 sm:min-h-14 sm:text-xl"
          >
            {sector}
          </button>
        ))}
        <button
          type="button"
          disabled={disabled || modifier === 'T'}
          onClick={() => submitSector(25)}
          className="min-h-12 rounded-xl border border-amber-700 bg-amber-950/60 text-lg font-bold text-amber-200 transition hover:bg-amber-900 disabled:cursor-not-allowed disabled:opacity-40 sm:min-h-14"
        >
          25
        </button>
      </div>

      <div className="mt-3 grid grid-cols-4 gap-2 sm:gap-3">
        <button
          type="button"
          disabled={disabled}
          onClick={() => submitDart('MISS')}
          className="min-h-12 rounded-xl border border-slate-700 bg-slate-800 text-sm font-bold text-slate-200 hover:bg-slate-700 disabled:opacity-40"
        >
          0 · Pudło
        </button>
        <button
          type="button"
          disabled={disabled}
          aria-pressed={modifier === 'D'}
          onClick={() => setModifier((current) => current === 'D' ? 'S' : 'D')}
          className={`min-h-12 rounded-xl border text-sm font-bold transition disabled:opacity-40 ${modifier === 'D' ? 'border-amber-400 bg-amber-500 text-slate-950' : 'border-amber-900 bg-slate-800 text-amber-300 hover:bg-amber-950'}`}
        >
          DOUBLE
        </button>
        <button
          type="button"
          disabled={disabled}
          aria-pressed={modifier === 'T'}
          onClick={() => setModifier((current) => current === 'T' ? 'S' : 'T')}
          className={`min-h-12 rounded-xl border text-sm font-bold transition disabled:opacity-40 ${modifier === 'T' ? 'border-orange-400 bg-orange-600 text-white' : 'border-orange-900 bg-slate-800 text-orange-300 hover:bg-orange-950'}`}
        >
          TRIPLE
        </button>
        <button
          type="button"
          disabled={undoDisabled}
          onClick={onUndo}
          className="min-h-12 rounded-xl border border-red-900 bg-red-950/70 text-sm font-bold text-red-200 hover:bg-red-900 disabled:cursor-not-allowed disabled:opacity-40"
        >
          ← Cofnij
        </button>
      </div>
    </section>
  );
}
