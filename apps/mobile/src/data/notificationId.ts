const taskPattern = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/;
const namePattern = /^dut-plan-([a-zA-Z0-9][a-zA-Z0-9_-]{0,79})(?:@([1-9][0-9]{0,15}))?$/;

function instant(value: unknown): number | null {
  if (typeof value !== 'string' && typeof value !== 'number') return null;
  const at = Number(value);
  return Number.isSafeInteger(at) && at > 0 && at <= 8.64e15 && String(at) === String(value)
    ? at
    : null;
}

export function notificationId(taskId: string, at: number | null) {
  if (typeof taskId !== 'string' || !taskPattern.test(taskId) || (at !== null && !instant(at)))
    throw new Error('无效的提醒标识。');
  return 'dut-plan-' + taskId + (at === null ? '' : '@' + at);
}

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function oneShot(trigger: unknown, at: number): boolean {
  if (!record(trigger) || !(trigger.repeats === false || trigger.repeats === undefined)) return false;
  // Expo serializes iOS one-off dates as intervals and Android dates as absolute values.
  if (trigger.type === 'timeInterval') {
    return (
      typeof trigger.seconds === 'number' && Number.isFinite(trigger.seconds) && trigger.seconds > 0
    );
  }
  if (trigger.type !== 'date') return false;
  const values = [trigger.date, trigger.value, trigger.timestamp].filter(
    (value) => value !== undefined,
  );
  return values.length > 0 && values.every((value) => instant(value) === at);
}

// A recognizable local identifier is enough for cleanup. Opening a task needs a valid,
// consistent one-shot trigger and metadata as well. Never take a route or URL from data.
export function readNotification(request: unknown) {
  if (!record(request) || typeof request.identifier !== 'string') return null;
  const match = namePattern.exec(request.identifier);
  if (!match) return null;
  const [, taskId, suffix] = match;
  const legacy = suffix === undefined;
  const data = record(request.content) ? request.content.data : null;
  const trigger = request.trigger;
  const at = record(data) ? instant(data.plannedAt) : null;
  const valid =
    at !== null &&
    (legacy || instant(suffix) === at) &&
    record(data) &&
    Object.hasOwn(data, 'plannedAt') &&
    Object.keys(data).length === 1 &&
    oneShot(trigger, at);
  return { identifier: request.identifier, taskId, legacy, at: valid ? at : null };
}

export function readTap(response: unknown, action: string) {
  if (!record(response) || response.actionIdentifier !== action || !record(response.notification))
    return null;
  const entry = readNotification(response.notification.request);
  if (!entry || entry.at === null) return null;
  return { taskId: entry.taskId, key: notificationId(entry.taskId, entry.at) };
}
