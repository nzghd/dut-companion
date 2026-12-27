import { readTap } from './notificationId';

type ResponseApi = Pick<
  typeof import('expo-notifications'),
  | 'getLastNotificationResponse'
  | 'clearLastNotificationResponse'
  | 'addNotificationResponseReceivedListener'
  | 'DEFAULT_ACTION_IDENTIFIER'
>;

export function createReminderOpener(api: ResponseApi) {
  // One in-memory set per process, shared by cold-start and foreground listeners.
  const seen = new Set<string>();
  function lastTap() {
    try {
      return readTap(api.getLastNotificationResponse(), api.DEFAULT_ACTION_IDENTIFIER);
    } catch {
      return null;
    }
  }
  return function onOpenReminder(open: (taskId: string) => void): () => void {
    let active = true;
    let listener: { remove(): void } | undefined;
    function handle(tap: ReturnType<typeof readTap>) {
      if (!active || !tap) return;
      if (!seen.has(tap.key)) {
        if (seen.size >= 128) seen.delete(seen.values().next().value!);
        seen.add(tap.key);
        open(tap.taskId);
      }
      // A different notification may already have replaced this response.
      if (lastTap()?.key === tap.key) {
        try {
          api.clearLastNotificationResponse();
        } catch {
          /* The process-local key still prevents duplicate navigation. */
        }
      }
    }
    let receivedOnSubscribe = false;
    try {
      listener = api.addNotificationResponseReceivedListener((response) => {
        const tap = readTap(response, api.DEFAULT_ACTION_IDENTIFIER);
        if (tap) receivedOnSubscribe = true;
        handle(tap);
      });
    } catch {
      /* A limited runtime may only expose the launch response. */
    }
    if (!receivedOnSubscribe) handle(lastTap());
    return () => {
      if (!active) return;
      active = false;
      listener?.remove();
    };
  };
}
