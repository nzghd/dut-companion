import { useMemo } from 'react';
import Bell from 'lucide-react-native/icons/bell';
import CalendarClock from 'lucide-react-native/icons/calendar-clock';
import { facultyUpdates } from '@dut/content/src/notices/actions';
import { marked } from '@dut/content/src/notices/model';
import { lookupChange, matchesStep, type CampusAffair } from '@dut/content/src/notices/affairs';
import { useNotices } from '../notices/store';
import { Item, Line, Panel, Section } from '../ui';
import { useApp, useNav } from '../runtime';

export function Attention({ events }: { events: CampusAffair[] }) {
  const { today, state } = useApp();
  const nav = useNav();
  const { items, prefs } = useNotices();
  const faculty = state.profile.faculty;
  const unread = useMemo(
    () => facultyUpdates(items, faculty, today).filter((n) => !marked(n, prefs.read)),
    [items, faculty, today, prefs.read],
  );
  const affected = useMemo(() => {
    const byOrigin = new Map(
      items.flatMap((n) => n.refs.map(({ row }) => ['notice:' + row.url.slice(8), n] as const)),
    );
    return state.tasks.flatMap((task) => {
      if (task.done || !task.origin) return [];
      const event = events.find((e) => e.steps.some((step) => matchesStep(e, step, task)));
      const step = event?.steps.find((s) => matchesStep(event, s, task));
      let message = '';
      if (event?.state === 'unverified') message = '来源或日期待复核';
      else if (step && task.sourceDate && task.sourceDate !== step.due)
        message = '原日期 ' + task.sourceDate + '，当前截止 ' + step.due;
      else if (task.origin.startsWith('notice:')) {
        const item = byOrigin.get(task.origin);
        if (item) message = lookupChange(task, item);
        else message = '原通知已离开近期列表';
      }
      if (!message) return [];
      return [{ task, message }];
    });
  }, [items, events, state.tasks]);
  if (!affected.length && !unread.length) return null;
  const first = affected[0];
  return (
    <Section title="与你相关">
      <Panel flat>
        {first && (
          <Item
            testID="affair-change"
            icon={CalendarClock}
            title={affected.length > 1 ? affected.length + ' 项计划需要复核' : first.task.title}
            description={affected.length > 1 ? '原安排已保留，在日历中逐项核对' : first.message}
            onPress={() =>
              affected.length > 1
                ? nav.navigate('Tabs', { screen: 'Calendar', params: { showAll: true } })
                : nav.push('Editor', { taskId: first.task.id })
            }
          />
        )}
        {first && !!unread.length && <Line inset={52} />}
        {!!unread.length && (
          <Item
            testID="faculty-updates"
            icon={Bell}
            title={'本学院 · ' + unread.length + ' 条未读'}
            description={'近 14 天 · ' + unread[0].title}
            onPress={() => nav.push('Notices', { facultyOnly: true })}
          />
        )}
      </Panel>
    </Section>
  );
}
