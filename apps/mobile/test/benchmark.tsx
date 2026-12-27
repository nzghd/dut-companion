import { registerRootComponent } from 'expo';
import { App } from '../src/App';
import { load } from '../src/runtime';
import { makeBenchmarkSeed } from '../../../packages/domain/test/fixtures';

// Only selected by scripts/android-benchmark.gradle, with its own package and database.
function loadFixture() {
  const boot = load();
  return { ...boot, seed: makeBenchmarkSeed(boot.seed) };
}
function Benchmark() {
  return <App initialize={loadFixture} />;
}
registerRootComponent(Benchmark);
