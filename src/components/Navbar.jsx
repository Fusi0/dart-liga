const TABS = [
  ['leaderboard', 'Tabela ligowa'],
  ['tournament', 'Aktualny turniej'],
  ['history', 'Historia wieczorów'],
];

export function Navbar({ activeView, onChange }) {
  return (
    <nav
      aria-label="Nawigacja główna"
      className="border-b border-slate-800 bg-slate-950"
    >
      <div className="mx-auto grid max-w-6xl grid-cols-3 gap-1">
        {TABS.map(([view, title]) => (
          <button
            key={view}
            type="button"
            aria-current={activeView === view ? 'page' : undefined}
            onClick={() => onChange(view)}
            className={`border-b-2 px-1 py-3 text-center text-[11px] font-semibold transition sm:px-4 sm:text-sm ${activeView === view ? 'border-emerald-400 text-emerald-300' : 'border-transparent text-slate-400 hover:text-white'}`}
          >
            {title}
          </button>
        ))}
      </div>
    </nav>
  );
}
