import { localDemo } from '../lib/auth';
import Dashboard from './dashboard';

export default function Page() {
  return <Dashboard demo={localDemo} extractionEnabled={true} />;
}
