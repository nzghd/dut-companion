import { registerRootComponent } from 'expo';
import { App } from '../src/App';

// Standalone A05 test application. Test launch starts at 23:59:15 in Beijing.
// Does not modify device time and cannot be selected by the shipping entry.
const start = Date.now();
const before = Date.parse('2026-12-31T15:59:15Z');
const clock = { now: () => before + Date.now() - start };
function CrossYear() {
  return <App clock={clock} />;
}
registerRootComponent(CrossYear);
