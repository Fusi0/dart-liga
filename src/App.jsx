import { AuthGate } from './components/AuthGate';
import { MatchdaySetup } from './components/MatchdaySetup';

export default function App() {
  return (
    <AuthGate>
      <MatchdaySetup />
    </AuthGate>
  );
}
