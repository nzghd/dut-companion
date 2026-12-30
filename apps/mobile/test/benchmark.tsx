import { registerRootComponent } from 'expo';
import { loadSeed } from '@dut/content';
import { App } from '../src/App';
import { load } from '../src/runtime';
import { makeBenchmarkSeed } from '../../../packages/domain/test/fixtures';

// Only selected by scripts/android-benchmark.gradle, with its own package and database.
// Select the profile documented in docs/search.md before comparing scoped results.
function loadFixture() {
  const boot = load();
  // Match the frozen desktop corpus. Runtime department entries would renumber the samples.
  return { ...boot, seed: makeBenchmarkSeed(loadSeed()) };
}
function Benchmark() {
  return <App initialize={loadFixture} />;
}
registerRootComponent(Benchmark);
