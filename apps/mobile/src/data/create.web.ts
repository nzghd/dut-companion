import { defaults, validatePreferences } from '../competitions/model';
import { initialSnapshot, planRepository, type SnapshotStore } from './repository';
import type { PlanRepository, Snapshot } from './types';

const key = 'dut-companion:personal';

type PersonalStorage = Pick<Storage, 'getItem' | 'setItem'>;

// Only the standalone HTML preview starts on white paper. The normal website
// and the native application keep their existing system appearance defaults.
function onPaper(state: Snapshot, paper: boolean, chosen: boolean): Snapshot {
  return paper && state.theme === 'system' && (!chosen || !state.onboarded)
    ? { ...state, theme: 'light' }
    : state;
}

export function browserStore(storage: PersonalStorage, paper = false): SnapshotStore {
  return {
    load() {
      const raw = storage.getItem(key);
      if (raw === null) return onPaper(initialSnapshot(), paper, false);
      const record = JSON.parse(raw) as {
        version: number;
        state: Snapshot;
        previewAppearance?: boolean;
      };
      if (![1, 2, 3].includes(record.version) || !Array.isArray(record.state?.tasks)) {
        throw new Error('浏览器个人记录无法读取，已保留原记录。');
      }
      record.state.competitions =
        record.version === 3 ? validatePreferences(record.state.competitions) : defaults();
      if (record.version === 1) {
        record.state.tasks = record.state.tasks.map((task) => ({
          ...task,
          originalTitle: task.sourceId || task.origin ? task.title : null,
          originalSourceDate: task.sourceDate,
        }));
      }
      // Existing implicit 'system' settings predate the white preview. Explicit dark/light
      // choices, personal records and later selections of 'system' are preserved.
      return onPaper(record.state, paper, record.previewAppearance === true);
    },
    commit(_, next) {
      storage.setItem(
        key,
        JSON.stringify({
          version: 3,
          state: onPaper(next, paper, true),
          ...(paper && next.onboarded ? { previewAppearance: true } : {}),
        }),
      );
    },
  };
}

export function webRepository(storage: PersonalStorage, paper = false): PlanRepository {
  const repo = planRepository(browserStore(storage, paper));
  if (!paper) return repo;
  return {
    ...repo,
    // A profile reset must use the same default immediately and after a reload.
    async dispatch(command) {
      return onPaper(await repo.dispatch(command), true, true);
    },
  };
}

export function createRepository(): PlanRepository {
  return webRepository(
    globalThis.localStorage,
    typeof document !== 'undefined' && document.documentElement.dataset.dutPreview === 'paper',
  );
}
