import { AuthGate } from './components/AuthGate';
import { LeagueApp } from './components/LeagueApp';

export default function App() {
  return (
    <AuthGate>
      <LeagueApp />
    </AuthGate>
  );
}
