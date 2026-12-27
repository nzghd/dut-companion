import type { Seed } from '@dut/domain';
import { seedSchema } from './schema';

export class ContentError extends Error {
  constructor(readonly issues: string[]) {
    super('内容包无法使用，请重试或恢复已核对的版本。\n' + issues.join('\n'));
    this.name = 'ContentError';
  }
}

function identify(input: unknown, path: PropertyKey[]) {
  let value = input;
  let id = path[0] === 'calendar' ? 'calendar' : 'root';
  let field = '';
  for (const key of path) {
    field += typeof key === 'number' ? `[${key}]` : (field ? '.' : '') + String(key);
    if (typeof value === 'object' && value !== null) {
      value = (value as Record<PropertyKey, unknown>)[key];
      if (
        value &&
        typeof value === 'object' &&
        'id' in value &&
        typeof value.id === 'string' &&
        /^[\w-]{1,80}$/.test(value.id)
      )
        id = value.id;
    }
  }
  return `[${id}] ${field || '$'}`;
}

export function validateSeed(input: unknown): Seed {
  const parsed = seedSchema.safeParse(input);
  if (parsed.success) return parsed.data;
  throw new ContentError(
    parsed.error.issues.flatMap((issue) => {
      if (issue.code === 'unrecognized_keys') {
        return issue.keys.map((key) => {
          const field = /^[A-Za-z][\w-]{0,79}$/.test(key) ? key : '<未知字段>';
          return `${identify(input, [...issue.path, field])} · 当前版本未声明此字段`;
        });
      }
      const reason =
        issue.code === 'custom'
          ? issue.message
          : issue.path[0] === 'schemaVersion'
            ? '仅支持 schemaVersion 1'
            : issue.code === 'invalid_type'
              ? '缺少必填字段或字段类型错误'
              : issue.code === 'invalid_value'
                ? '未支持的取值'
                : '格式或长度不符合要求';
      return [`${identify(input, issue.path)} · ${reason}`];
    }),
  );
}

export type ContentResolution = { seed: Seed; fallback: boolean; warning?: string };

// The caller owns atomic persistence. Never overwrite a valid cache on fallback.
export function resolveContent(candidate: unknown, previous?: unknown): ContentResolution {
  try {
    return { seed: validateSeed(candidate), fallback: false };
  } catch (error) {
    if (!(error instanceof ContentError) || previous === undefined) throw error;
    const seed = validateSeed(previous);
    return { seed, fallback: true, warning: `内容更新未通过校验，继续使用 ${seed.asOf} 版本。` };
  }
}
