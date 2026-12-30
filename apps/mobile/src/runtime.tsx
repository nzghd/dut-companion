import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { AppState, useColorScheme } from 'react-native';
import {
  parseBeijingTime,
  beijingDate,
  addDays,
  withDepartments,
  type Clock,
  type Seed,
} from '@dut/domain';
import type { PlanRepository, Command, Snapshot } from './data/types';
import { ReminderCancellationError } from './data/reminders';
import { createRepository } from './data/create';
import { contentRepository } from './platform/content';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useNavigation } from '@react-navigation/native';
import type { Filter, Order } from './competitions/catalogue';

export type TabId = 'Home' | 'Library' | 'Guides' | 'Calendar' | 'Mine';
type ContestFilters = { active: Filter[]; order: Order };
export type Routes = {
  TimedMock: { course: import('./materials/mock/courses').CourseId };
  Tabs: { screen: TabId; params?: { day?: string; showAll?: boolean } } | undefined;
  Entry: { entry: string };
  StudyLibrary:
    | (import('./materials/catalog').StudyFilters & { practice?: boolean; directory?: boolean })
    | undefined;
  TutorSettings: undefined;
  Profile: undefined;
  Editor: { taskId?: string; title?: string; date?: string; origin?: string; milestone?: 'return' };
  Notices: { query?: string; savedOnly?: boolean; facultyOnly?: boolean } | undefined;
  NoticeDetail: { id: string };
  NoticeSettings: undefined;
  Services: undefined;
  Collection: { list: 'recent' | 'favorites' | 'files' };
  Privacy: undefined;
  Licenses: undefined;
  Correct: { entry?: string };
  Pdf: { id: string };
  Competitions: { query?: string; picked?: string; filters?: ContestFilters } | undefined;
  ContestFilters: ContestFilters;
  Policies: undefined;
  CampusRaces: { query?: string; directory?: boolean; only?: string[] } | undefined;
};
export function useNav() {
  return useNavigation<NativeStackNavigationProp<Routes>>();
}
export type Boot = { repo: PlanRepository; initial: Snapshot; seed: Seed; warning?: string };
export function load() {
  const { seed, warning } = contentRepository().load();
  const repo = createRepository();
  return { seed: withDepartments(seed), warning, initial: repo.read(), repo };
}
export function entryTitle(seed: Seed, entry: string) {
  if (entry.startsWith('notice:'))
    return (require('./notices/store') as typeof import('./notices/store')).matchNotice(entry.slice(7))
      ?.title;
  const [type, id] = entry.split(':');
  if (type === 'study' && entry === 'study:' + id)
    return (require('./materials/catalog') as typeof import('./materials/catalog')).findMaterial(id)
      ?.title;
  if (type === 'contest')
    return (
      require('./competitions/catalogue') as typeof import('./competitions/catalogue')
    ).findContest(id)?.title;
  return (type === 'course' ? seed.courses : type === 'guide' ? seed.guides : seed.sources).find(
    (x) => x.id === id,
  )?.title;
}
type State = {
  mock: { current: import('./materials/mock/session').Papers };
  state: Snapshot;
  seed: Seed;
  today: string;
  clock: Clock;
  dark: boolean;
  alert: string;
  warning?: string;
  notify: (label: string) => void;
  commit: (command: Command, success?: string) => Promise<Snapshot | undefined>;
};
const Context = createContext<State | null>(null);
export function useApp() {
  const value = useContext(Context);
  if (!value) throw Error('请先初始化');
  return value;
}
export function Runtime({
  boot,
  clock,
  children,
}: {
  boot: Boot;
  clock: Clock;
  children: React.ReactNode;
}) {
  const [state, setState] = useState(boot.initial);
  // The exam survives navigation within this session only. Never persist or upload answers.
  const mock = useRef<import('./materials/mock/session').Papers>({});
  const [today, setToday] = useState(() => beijingDate(clock.now()));
  const [alert, setAlert] = useState('');
  const system = useColorScheme();
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const notify = useCallback((text: string) => {
    if (timer.current) clearTimeout(timer.current);
    setAlert(text);
    if (!text) return;
    timer.current = setTimeout(() => setAlert(''), text.length > 20 ? 4600 : 2050);
  }, []);
  const commit = useCallback(
    async (command: Command, success?: string) => {
      try {
        const next = await boot.repo.dispatch(command);
        if (command.type === 'clear' && (command.section === 'all' || command.section === 'profile'))
          mock.current = {};
        setState(next);
        if (success) notify(success);
        return next;
      } catch (error) {
        notify(
          error instanceof ReminderCancellationError
            ? error.message
            : '本次操作未能保存，请检查剩余空间后重试。',
        );
      }
    },
    [boot, notify],
  );
  useEffect(() => {
    let id: ReturnType<typeof setTimeout>;
    const refresh = () => {
      clearTimeout(id);
      const now = clock.now();
      const day = beijingDate(now);
      setToday(day);
      // Recheck at the boundary and on resume, even if the physical device is overseas.
      const midnight = parseBeijingTime(addDays(day, 1), '00:00');
      id = setTimeout(refresh, Math.max(20, Math.min(midnight - now + 10, 60000)));
    };
    refresh();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') {
        refresh();
        void commit({ type: 'reconcile' });
      }
    });
    void commit({ type: 'reconcile' });
    const stop = boot.repo.onReminderDelivered?.(() => {
      void commit({ type: 'reconcile' });
    });
    return () => {
      stop?.();
      sub.remove();
      clearTimeout(id);
      if (timer.current) clearTimeout(timer.current);
    };
  }, [clock, commit, boot]);
  const dark = state.theme === 'system' ? system === 'dark' : state.theme === 'dark';
  return (
    <Context.Provider
      value={{
        mock,
        state,
        seed: boot.seed,
        warning: boot.warning,
        clock,
        today,
        dark,
        alert,
        notify,
        commit,
      }}
    >
      {children}
    </Context.Provider>
  );
}
