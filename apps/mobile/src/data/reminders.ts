import type { Clock } from '@dut/domain';
import type { Command, ReminderStatus, Snapshot, Task } from './types';
import type { SnapshotStore } from './repository';

type Access = 'granted' | 'denied' | 'unavailable';

export interface ReminderScheduler {
  /** Android's persisted Expo list can outlive its OS alarms after a force stop. */
  readonly renewOnLaunch?: boolean;
  onReminderDelivered?(refresh: () => void): () => void;
  permission(ask: boolean): Promise<Access>;
  /** Includes delivered notices. A null instant means the task has stale or duplicate records. */
  pending(): Promise<Map<string, number | null>>;
  schedule(id: string, at: number): Promise<void>;
  cancel(id: string, previousAt?: number | null): Promise<void>;
}

export const unsupportedReminders: ReminderScheduler = {
  permission: async () => 'unavailable',
  pending: async () => new Map(),
  async schedule() {
    throw new Error('此平台不提供本地通知。');
  },
  async cancel() {},
};

export class ReminderCancellationError extends Error {
  constructor() {
    super('旧提醒未能取消，本次修改未保存。请检查系统通知设置后重试。');
  }
}

function withStatus(t: Task, reminderStatus: ReminderStatus): Task {
  return t.reminderStatus === reminderStatus ? t : { ...t, reminderStatus };
}

function save(store: SnapshotStore, previous: Snapshot, candidate: Snapshot, tasks = candidate.tasks) {
  const next = tasks.some((task, i) => task !== candidate.tasks[i])
    ? { ...candidate, tasks }
    : candidate;
  if (next !== previous) store.commit(previous, next);
  return next;
}

// SQLite and the OS notification queue cannot share a transaction. Cancel before replacing;
// compensate on a failed write and reconcile the actual queue on every launch/resume.
export async function commitWithReminders(
  store: SnapshotStore,
  scheduler: ReminderScheduler,
  clock: Clock,
  command: Command,
  previous: Snapshot,
  candidate: Snapshot,
  firstRefresh: boolean,
): Promise<Snapshot> {
  const refresh = command.type === 'reconcile';
  const clear = command.type === 'clear' && (command.section === 'tasks' || command.section === 'all');
  if (!refresh && !clear && previous.tasks === candidate.tasks) return save(store, previous, candidate);

  const before = new Map(previous.tasks.map((t) => [t.id, t]));
  const after = new Map(candidate.tasks.map((t) => [t.id, t]));
  const affected = (id: string) => refresh || clear || before.get(id) !== after.get(id);
  const touched = [...before.values(), ...after.values()].filter(
    (t) => t.remindAt !== null && affected(t.id),
  );
  if (!refresh && !clear && !touched.length) return save(store, previous, candidate);

  const pending = await scheduler.pending().catch(() => null);
  if (refresh && !pending) {
    // Never infer that the queue is empty when inspection failed.
    return save(
      store,
      previous,
      candidate,
      candidate.tasks.map((t) => (!t.done && t.remindAt !== null ? withStatus(t, 'failed') : t)),
    );
  }
  const ask = command.type === 'add' || (command.type === 'edit' && command.remindAt != null);
  const active = candidate.tasks.filter((t) => affected(t.id) && !t.done && t.remindAt !== null);
  const access = active.some((t) => t.remindAt! > clock.now() || pending?.has(t.id))
    ? await scheduler.permission(ask).catch(() => 'failed' as const)
    : null;
  const cancel = new Set<string>();
  const keep = new Set<string>();
  for (const [id, at] of pending ?? []) {
    if (!affected(id)) continue;
    const task = after.get(id);
    const renew =
      refresh &&
      scheduler.renewOnLaunch &&
      (firstRefresh || task?.reminderStatus === 'failed') &&
      access === 'granted' &&
      at !== null &&
      at > clock.now();
    if (
      task &&
      !task.done &&
      at !== null &&
      task.remindAt === at &&
      !renew &&
      (access === 'granted' || access === 'failed')
    ) {
      keep.add(id);
    } else {
      cancel.add(id);
    }
  }
  // Also dismiss a previous notification after it leaves the pending queue.
  if (!refresh) {
    for (const task of previous.tasks) {
      if (!affected(task.id) || task.remindAt === null || keep.has(task.id)) continue;
      if (task.done || task.reminderStatus === 'denied' || task.reminderStatus === 'unavailable')
        continue;
      cancel.add(task.id);
    }
  }

  const cancelled = new Map<string, number>();
  const scheduled = new Set<string>();
  try {
    for (const id of cancel) {
      const prior = before.get(id);
      if (
        prior &&
        !prior.done &&
        prior.remindAt !== null &&
        (pending?.has(id) || prior.reminderStatus === 'scheduled')
      )
        cancelled.set(id, prior.remindAt);
      try {
        await scheduler.cancel(id, prior?.remindAt);
      } catch {
        throw new ReminderCancellationError();
      }
    }

    const tasks: Task[] = [];
    for (const task of candidate.tasks) {
      if (!affected(task.id)) {
        tasks.push(task);
        continue;
      }
      let status: ReminderStatus;
      if (task.done || task.remindAt === null) status = 'none';
      else if (task.remindAt <= clock.now()) status = 'elapsed';
      else if (keep.has(task.id)) status = access === 'failed' ? 'failed' : 'scheduled';
      else if (access !== 'granted') status = access ?? 'failed';
      else {
        try {
          await scheduler.schedule(task.id, task.remindAt);
          scheduled.add(task.id);
          status = 'scheduled';
        } catch {
          // Persist the plan and the intended time even when the OS rejects a reminder.
          status = 'failed';
        }
      }
      tasks.push(withStatus(task, status));
    }
    return save(store, previous, candidate, tasks);
  } catch (error) {
    for (const id of scheduled) await scheduler.cancel(id, after.get(id)?.remindAt).catch(() => {});
    if (cancelled.size && (await scheduler.permission(false).catch(() => null)) === 'granted') {
      for (const [id, at] of cancelled) {
        if (at > clock.now()) await scheduler.schedule(id, at).catch(() => {});
      }
    }
    throw error;
  }
}
