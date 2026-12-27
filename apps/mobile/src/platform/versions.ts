import { bundledSeed, resolveContent, type ContentResolution } from '@dut/content';

export interface ContentRepository {
  load(candidate?: unknown): ContentResolution;
}

export function repository(storage: {
  read(): string | null;
  write(value: string): void;
}): ContentRepository {
  return {
    load(candidate = bundledSeed) {
      let existing: string | null = null;
      let previous: unknown;
      try {
        existing = storage.read();
        if (existing) previous = JSON.parse(existing);
      } catch {
        /* A damaged cache cannot invalidate a good built-in release. */
      }
      const result = resolveContent(candidate, previous);
      if (!result.fallback) {
        const body = JSON.stringify(result.seed);
        if (existing !== body) {
          try {
            storage.write(body);
          } catch {
            return { ...result, warning: '正在使用内置资料，无法写入备用版本。请检查可用空间。' };
          }
        }
      }
      return result;
    },
  };
}
