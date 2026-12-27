import { openDatabaseSync } from 'expo-sqlite';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { systemClock } from '@dut/domain';
import { expoScheduler } from './expoScheduler';
import { planRepository } from './repository';
import { sqliteStore } from './sqlite';
import type { PlanRepository } from './types';

export function createRepository(): PlanRepository {
  return planRepository(
    sqliteStore(openDatabaseSync('dut-personal.db')),
    systemClock,
    expoScheduler(Notifications, Platform.OS),
  );
}
