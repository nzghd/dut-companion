import type { ContestPreferences } from '../competitions/model';
import type { Profile } from '@dut/domain';

export type Theme = 'light' | 'dark' | 'system';
export type ReminderStatus = 'none' | 'scheduled' | 'denied' | 'unavailable' | 'failed' | 'elapsed';

export interface Task {
  id: string;
  title: string;
  date: string | null;
  done: boolean;
  /** UTC epoch milliseconds, set only by the user. */
  remindAt: number | null;
  reminderStatus: ReminderStatus;
  sourceId: string | null;
  actionId: string | null;
  sourceTitle: string | null;
  /** Last source date explicitly accepted. Editing the personal date never changes it. */
  sourceDate: string | null;
  /** Initial source snapshots, independent of personal edits and later accepted changes. */
  originalTitle?: string | null;
  originalSourceDate?: string | null;
  /** Navigation key, e.g. source:mcm27, guide:start, course:linear. */
  origin: string | null;
}

export type TaskInput = Pick<Task, 'title'> &
  Partial<
    Pick<Task, 'date' | 'remindAt' | 'sourceId' | 'actionId' | 'sourceTitle' | 'sourceDate' | 'origin'>
  >;

export interface Snapshot {
  competitions: ContestPreferences;
  profile: Profile;
  onboarded: boolean;
  favorites: string[];
  recent: string[];
  steps: string[];
  cursors: Record<string, string>;
  tasks: Task[];
  files: string[];
  theme: Theme;
}

export type ClearSection =
  'all' | 'competitions' | 'profile' | 'favorites' | 'recent' | 'steps' | 'tasks' | 'files';

export type Command =
  | { type: 'competitions'; value: ContestPreferences }
  | { type: 'profile'; profile: Profile }
  | { type: 'theme'; theme: Theme }
  | { type: 'favorite'; key: string; value: boolean }
  | { type: 'visit'; key: string }
  | { type: 'step'; guideId: string; stepId: string; done: boolean }
  | { type: 'cursor'; guideId: string; stepId: string }
  | { type: 'file'; courseId: string; saved: boolean }
  | { type: 'add'; task: TaskInput }
  | { type: 'edit'; id: string; title: string; date: string | null; remindAt?: number | null }
  | { type: 'acceptDate'; id: string; date: string }
  | { type: 'done'; id: string; done: boolean }
  | { type: 'delete'; id: string }
  | { type: 'clear'; section: ClearSection }
  | { type: 'reconcile' };

export interface PlanRepository {
  read(): Snapshot;
  dispatch(command: Command): Promise<Snapshot>;
  onReminderDelivered?(refresh: () => void): () => void;
}
