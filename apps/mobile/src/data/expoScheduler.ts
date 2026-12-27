import type { NotificationPermissionsStatus } from 'expo-notifications';
import { systemClock, type Clock } from '@dut/domain';
import type { ReminderScheduler } from './reminders';
import { notificationId, readNotification } from './notificationId';

type NativeApi = Pick<
  typeof import('expo-notifications'),
  | 'getPermissionsAsync'
  | 'requestPermissionsAsync'
  | 'setNotificationChannelAsync'
  | 'getNotificationChannelAsync'
  | 'AndroidImportance'
  | 'AndroidNotificationVisibility'
  | 'IosAuthorizationStatus'
  | 'SchedulableTriggerInputTypes'
  | 'getAllScheduledNotificationsAsync'
  | 'getPresentedNotificationsAsync'
  | 'scheduleNotificationAsync'
  | 'cancelScheduledNotificationAsync'
  | 'dismissNotificationAsync'
  | 'setNotificationHandler'
  | 'addNotificationReceivedListener'
>;

const channelId = 'personal-plans';

export function expoScheduler(
  api: NativeApi,
  platform: string,
  clock: Clock = systemClock,
): ReminderScheduler {
  api.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });

  function granted(status: NotificationPermissionsStatus) {
    if (platform !== 'ios' || !status.ios) return status.granted;
    const enabled =
      status.granted ||
      status.ios.status === api.IosAuthorizationStatus.PROVISIONAL ||
      status.ios.status === api.IosAuthorizationStatus.EPHEMERAL;
    return (
      enabled &&
      (status.ios.allowsAlert !== false || status.ios.allowsDisplayInNotificationCenter !== false)
    );
  }

  // Commands are serialized by the repository. Retain every OS identifier from this scan,
  // including obsolete versions of the same task, until cancellation completes.
  let observed: Map<string, Set<string>> | undefined;
  async function inventory() {
    observed = undefined;
    const [queued, displayed] = await Promise.all([
      api.getAllScheduledNotificationsAsync(),
      api.getPresentedNotificationsAsync(),
    ]);
    const byTask = new Map<string, Set<string>>();
    const times = new Map<string, number | null>();
    function inspect(request: unknown, delivered: boolean) {
      const entry = readNotification(request);
      if (!entry) return;
      const { taskId, identifier, at, legacy } = entry;
      const names = byTask.get(taskId) ?? new Set<string>();
      // During delivery, both OS calls can briefly report the exact same notification.
      const crossing =
        delivered && names.size === 1 && names.has(identifier) && times.get(taskId) === at;
      names.add(identifier);
      byTask.set(taskId, names);
      // Duplicate, legacy and internally inconsistent records must be removed together.
      const stale =
        (times.has(taskId) && !crossing) || legacy || (delivered && at !== null && at > clock.now());
      times.set(taskId, stale ? null : at);
    }
    for (const request of queued) inspect(request, false);
    for (const notification of displayed) inspect(notification.request, true);
    observed = byTask;
    return times;
  }

  return {
    renewOnLaunch: platform === 'android',
    onReminderDelivered(refresh) {
      const subscription = api.addNotificationReceivedListener((notification) => {
        if (readNotification(notification.request)?.at) refresh();
      });
      return () => subscription.remove();
    },
    async permission(ask) {
      if (platform === 'android') {
        // Android 13+ requires an existing channel before requesting POST_NOTIFICATIONS.
        await api.setNotificationChannelAsync(channelId, {
          name: '个人计划',
          importance: api.AndroidImportance.DEFAULT,
          lockscreenVisibility: api.AndroidNotificationVisibility.PRIVATE,
          showBadge: false,
          sound: 'default',
        });
        const channel = await api.getNotificationChannelAsync(channelId);
        if (channel?.importance === api.AndroidImportance.NONE) return 'denied';
      }
      let status = await api.getPermissionsAsync();
      if (ask && !granted(status) && status.canAskAgain) {
        status = await api.requestPermissionsAsync({
          android: {},
          ios: { allowAlert: true, allowSound: true, allowBadge: false },
        });
      }
      return granted(status) ? 'granted' : 'denied';
    },
    pending: inventory,
    async schedule(id, at) {
      const identifier = notificationId(id, at);
      // Keep private task titles, profile and sources out of notifications (including lock screens).
      const created = await api.scheduleNotificationAsync({
        identifier,
        content: {
          title: '个人计划提醒',
          body: '有一项计划待查看，请打开日历核对。',
          sound: 'default',
          data: { plannedAt: String(at) },
        },
        trigger: {
          type: api.SchedulableTriggerInputTypes.DATE,
          date: at,
          ...(platform === 'android' ? { channelId } : {}),
        },
      });
      if (created !== identifier) {
        await api.cancelScheduledNotificationAsync(created);
        throw new Error('系统返回了不同的提醒编号。');
      }
      if (observed) {
        const ids = observed.get(id) ?? new Set<string>();
        ids.add(identifier);
        observed.set(id, ids);
      }
    },
    async cancel(id, at) {
      if (!observed) await inventory();
      const ids = observed?.get(id) ?? new Set<string>();
      if (at != null && at > 0) ids.add(notificationId(id, at));
      if (!ids.size) ids.add(notificationId(id, null));
      for (const identifier of ids) {
        await api.cancelScheduledNotificationAsync(identifier);
        await api.dismissNotificationAsync(identifier);
      }
      observed?.delete(id);
    },
  };
}
