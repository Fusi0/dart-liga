import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

const TEAM_EMAIL = 'admin.dart@czutka.pl';

export function AuthGate({ children }) {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });

    return () => subscription.unsubscribe();
  }, []);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');

    const { error } = await supabase.auth.signInWithPassword({
      email: TEAM_EMAIL,
      password,
    });

    if (error) {
      setError('Błędne hasło dostępu do ligi.');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        Ładowanie...
      </div>
    );
  }

  if (!session) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950 text-white p-4">
        <form
          onSubmit={handleLogin}
          className="w-full max-w-sm space-y-4 bg-slate-900 border border-slate-800 p-6 rounded-2xl shadow-xl"
        >
          <h1 className="text-2xl font-bold text-center">🎯 Liga Darta</h1>
          <p className="text-sm text-slate-400 text-center">
            Wpisz hasło ekipy, aby zarządzać turniejem
          </p>
          <input
            type="password"
            placeholder="Hasło dostępu"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full bg-slate-800 border border-slate-700 p-3 rounded-xl text-white focus:outline-none focus:border-emerald-500"
            required
          />
          {error && <p className="text-red-400 text-sm text-center">{error}</p>}
          <button
            type="submit"
            className="w-full bg-emerald-600 hover:bg-emerald-500 text-white p-3 rounded-xl font-semibold transition cursor-pointer"
          >
            Wejdź do ligi
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-white">
      <header className="flex justify-between items-center p-4 border-b border-slate-800">
        <span className="font-bold">🎯 Liga Darta</span>
        <button
          onClick={() => supabase.auth.signOut()}
          className="text-sm text-slate-400 hover:text-white underline cursor-pointer"
        >
          Wyloguj
        </button>
      </header>
      <main className="p-4">{children}</main>
    </div>
  );
}
