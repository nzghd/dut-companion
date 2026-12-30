import { defaults, validatePreferences } from '../competitions/model';
import { sameNoticePlan } from '@dut/content/src/notices/affairs';
import { isReviewTask } from '../competitions/registration';
import { isDate, nextDone, systemClock, taskKey, type Clock } from '@dut/domain';
import { commitWithReminders, unsupportedReminders, type ReminderScheduler } from './reminders';
import type { Command, PlanRepository, Snapshot, Task, TaskInput } from './types';

export interface SnapshotStore {
  load(): Snapshot;
  commit(previous: Snapshot, next: Snapshot): void;
}

export function initialSnapshot(): Snapshot {
  return {
    competitions: defaults(),
    profile: { campus: 'unknown', faculty: null, cohort: null },
    onboarded: false,
    theme: 'system',
    favorites: [],
    recent: [],
    steps: [],
    cursors: {},
    tasks: [],
    files: [],
  };
}

function setItem(items: string[], key: string, selected: boolean) {
  if (selected === items.includes(key)) return items;
  return selected ? [key, ...items] : items.filter((item) => item !== key);
}

function validDate(date: string | null) {
  if (date !== null && !isDate(date)) throw new Error('请填写有效日期，或留空。');
  return date;
}

function validTitle(title: string) {
  if (!title.trim()) throw new Error('请填写计划名称。');
  return title.trim();
}

function validReminder(value: number | null) {
  if (value !== null && (!Number.isSafeInteger(value) || Math.abs(value) > 8.64e15)) {
    throw new Error('请填写有效的提醒时间。');
  }
  return value;
}

function addTask(state: Snapshot, input: TaskInput, clock: Clock): Snapshot {
  const { sourceId = null, actionId = null, sourceTitle = null, origin = null } = input;
  if (!!sourceId !== !!actionId || sourceId === '' || actionId === '') {
    throw new Error('请同时提供来源与事项编号。');
  }
  if (isReviewTask(input) && state.tasks.some(isReviewTask)) return state;
  if (origin?.startsWith('notice:') && state.tasks.some((t) => sameNoticePlan(input, t))) return state;
  if (sourceId && actionId) {
    const key = taskKey(sourceId, actionId);
    if (state.tasks.some((t) => t.sourceId && t.actionId && taskKey(t.sourceId, t.actionId) === key)) {
      return state;
    }
  }
  const task: Task = {
    id: 'p-' + clock.now().toString(36) + '-' + Math.random().toString(36).slice(2, 12),
    title: validTitle(input.title),
    date: validDate(input.date ?? null),
    done: false,
    remindAt: validReminder(input.remindAt ?? null),
    reminderStatus: 'none',
    sourceId,
    actionId,
    sourceTitle,
    origin,
    sourceDate: validDate(input.sourceDate ?? null),
    originalTitle: sourceId || origin ? input.title.trim() : null,
    originalSourceDate: input.sourceDate ?? null,
  };
  return { ...state, tasks: [task, ...state.tasks] };
}

function update(state: Snapshot, command: Command, clock: Clock): Snapshot {
  switch (command.type) {
    case 'competitions':
      return { ...state, competitions: validatePreferences(command.value) };
    case 'profile':
      return { ...state, profile: command.profile, onboarded: true };
    case 'theme':
      return { ...state, theme: command.theme };
    case 'favorite':
      return { ...state, favorites: setItem(state.favorites, command.key, command.value) };
    case 'visit':
      if (state.recent[0] === command.key) return state;
      return {
        ...state,
        recent: [command.key, ...state.recent.filter((k) => k !== command.key)].slice(0, 30),
      };
    case 'step':
    case 'cursor':
      if (
        state.cursors[command.guideId] === command.stepId &&
        (command.type === 'cursor' || state.steps.includes(command.stepId) === command.done)
      ) {
        return state;
      }
      return {
        ...state,
        steps:
          command.type === 'step' ? setItem(state.steps, command.stepId, command.done) : state.steps,
        cursors: { ...state.cursors, [command.guideId]: command.stepId },
      };
    case 'file':
      return { ...state, files: setItem(state.files, command.courseId, command.saved) };
    case 'add':
      return addTask(state, command.task, clock);
    case 'delete':
      return { ...state, tasks: state.tasks.filter((t) => t.id !== command.id) };
    case 'done':
    case 'edit':
    case 'acceptDate': {
      const task = state.tasks.find((t) => t.id === command.id);
      if (!task) throw new Error('找不到这项计划，请返回日历。');
      let changed: Task;
      if (command.type === 'done') {
        if (task.done === command.done) return state;
        changed = { ...task, done: nextDone(task.done, command.done) };
      } else if (command.type === 'edit') {
        const date = validDate(command.date);
        const requested =
          command.remindAt === undefined ? task.remindAt : validReminder(command.remindAt);
        // A new personal date cannot silently inherit the previous day's reminder.
        const remindAt = date !== task.date && requested === task.remindAt ? null : requested;
        changed = { ...task, title: validTitle(command.title), date, remindAt };
      } else {
        if (!task.sourceId || !task.sourceDate) throw new Error('这项计划没有原始截止日期。');
        changed = { ...task, date: validDate(command.date), sourceDate: command.date, remindAt: null };
      }
      return { ...state, tasks: state.tasks.map((t) => (t.id === task.id ? changed : t)) };
    }
    case 'clear': {
      const empty = initialSnapshot();
      switch (command.section) {
        case 'all':
          return empty;
        case 'competitions':
          return { ...state, competitions: defaults() };
        case 'profile':
          return { ...state, profile: empty.profile, theme: empty.theme, onboarded: false };
        case 'steps':
          return { ...state, steps: [], cursors: {} };
        default:
          return { ...state, [command.section]: [] };
      }
    }
    case 'reconcile':
      return state;
  }
}

export function planRepository(
  store: SnapshotStore,
  clock: Clock = systemClock,
  scheduler: ReminderScheduler = unsupportedReminders,
): PlanRepository {
  // Serialize asynchronous commands. Double taps see the result of the preceding commit.
  let tail: Promise<void> = Promise.resolve();
  let firstRefresh = true;
  return {
    onReminderDelivered: scheduler.onReminderDelivered,
    read: () => store.load(),
    dispatch(command) {
      const result = tail.then(async () => {
        const previous = store.load();
        const next = update(previous, command, clock);
        const saved = await commitWithReminders(
          store,
          scheduler,
          clock,
          command,
          previous,
          next,
          firstRefresh,
        );
        if (command.type === 'reconcile') firstRefresh = false;
        return saved;
      });
      tail = result.then(
        () => undefined,
        () => undefined,
      );
      return result;
    },
  };
}
