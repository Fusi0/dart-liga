import { AuthGate } from './components/AuthGate';

export default function App() {
  return (
    <AuthGate>
      <div className="max-w-md mx-auto mt-10 p-6 bg-slate-900 rounded-2xl border border-slate-800 text-center">
        <h2 className="text-xl font-bold text-emerald-400">
          Dostęp przyznany!
        </h2>
        <p className="text-slate-300 mt-2">
          Połączenie z Supabase działa poprawnie. Tutaj podepniemy licznik i
          tabelę ligową.
        </p>
      </div>
    </AuthGate>
  );
}
