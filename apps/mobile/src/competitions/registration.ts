import { registration } from '@dut/content/src/notices/registration';
import type { TaskInput } from '../data/types';

// Older notification plans have only the original URL. Never join a personal task by its title.
export function isReviewTask(t: Pick<TaskInput, 'sourceId' | 'actionId' | 'origin'>) {
  return (
    (!t.actionId && t.origin === registration.origin) ||
    (t.sourceId === registration.eventId && t.actionId === registration.actionId)
  );
}

export const reviewSource = {
  sourceId: registration.eventId,
  actionId: registration.actionId,
  sourceTitle: registration.noticeTitle,
  sourceDate: registration.day,
  origin: registration.origin,
} as const;
