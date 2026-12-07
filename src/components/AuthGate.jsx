import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { getUserRole, VIEWER_EMAIL } from '../utils/authRoles';

export function AuthGate({ children }) {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loginRole, setLoginRole] = useState('viewer');
  const [email, setEmail] = useState(VIEWER_EMAIL);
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
      email: loginRole === 'viewer' ? VIEWER_EMAIL : email.trim(),
      password,
    });

    if (error) {
      setError('Nie udało się zalogować. Sprawdź adres e-mail i hasło.');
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
            Zaloguj się, aby otworzyć ligę
          </p>
          <div className="grid grid-cols-2 gap-2">
            {[
              ['viewer', 'Podgląd ligi'],
              ['admin', 'Prowadzący (Admin)'],
            ].map(([role, label]) => (
              <button
                key={role}
                type="button"
                aria-pressed={loginRole === role}
                onClick={() => {
                  setLoginRole(role);
                  setEmail(role === 'viewer' ? VIEWER_EMAIL : '');
                }}
                className={`rounded-lg border px-3 py-2 text-sm font-semibold ${loginRole === role ? 'border-emerald-500 bg-emerald-950 text-emerald-200' : 'border-slate-700 text-slate-400 hover:text-white'}`}
              >
                {label}
              </button>
            ))}
          </div>
          {loginRole === 'admin' && (
            <input
              type="email"
              placeholder="E-mail prowadzącego"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-800 p-3 text-white focus:border-emerald-500 focus:outline-none"
              required
            />
          )}
          <input
            type="password"
            placeholder={loginRole === 'viewer' ? 'Hasło podglądu' : 'Hasło prowadzącego'}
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
            Zaloguj się
          </button>
        </form>
      </div>
    );
  }

  const role = getUserRole(session.user?.email);
  const isAdmin = role === 'admin';

  return (
    <div className="min-h-screen bg-slate-950 text-white">
      <header className="flex justify-between items-center p-4 border-b border-slate-800">
        <span className="font-bold">🎯 Liga Darta</span>
        <span
          className={`mr-auto ml-4 rounded-full px-3 py-1 text-xs font-semibold ${isAdmin ? 'bg-amber-950 text-amber-200' : 'bg-slate-800 text-slate-200'}`}
        >
          {isAdmin ? '👑 Prowadzący' : '👁️ Tylko podgląd'}
        </span>
        <button
          onClick={() => supabase.auth.signOut()}
          className="text-sm text-slate-400 hover:text-white underline cursor-pointer"
        >
          Wyloguj
        </button>
      </header>
      <main className="p-4">{children({ isAdmin, role })}</main>
    </div>
  );
}
