import rawSeed from '../dut-campus.seed.json';
import type { Seed } from '@dut/domain';
import { validateSeed } from './validation';

export * from './validation';
export const bundledSeed: unknown = rawSeed;
export function loadSeed(): Seed {
  return validateSeed(bundledSeed);
}
