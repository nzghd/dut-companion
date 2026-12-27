import * as Notifications from 'expo-notifications';
import { createReminderOpener } from './notificationResponse';

export const onOpenReminder = createReminderOpener(Notifications);
