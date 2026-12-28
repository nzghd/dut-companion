import React from 'react';
import { View, Text } from 'react-native';
import BookOpen from 'lucide-react-native/icons/book-open';
import Bookmark from 'lucide-react-native/icons/bookmark';
import Compass from 'lucide-react-native/icons/compass';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import CalendarPlus from 'lucide-react-native/icons/calendar-plus';
import { applicability, deadlineFor, daysBetween, highlightRanges, type Source } from '@dut/domain';
import { entryTitle, useNav, useApp } from '../runtime';
import { reminderLabel, shortDay } from '../schedule';
import type { Task } from '../data/types';
import { Button, Item, Panel, Stack, Sub, Line, Tag, Tap, Row, Txt, Tick, useColors } from '../ui';

export function SourceBadge({ source }: { source: Source }) {
  return (
    <Tag kind={source.kind === 'official' ? 'accent' : 'blue'}>
      {source.kind === 'official' ? '校方来源' : '学生社区'}
    </Tag>
  );
}
function markTitle(title: string, query: string, color: string) {
  if (!query) return undefined;
  const pieces: React.ReactNode[] = [];
  let cursor = 0;
  for (const [start, end] of highlightRanges(title, query)) {
    if (start > cursor) pieces.push(title.slice(cursor, start));
    pieces.push(
      <Text key={start} style={{ color, fontWeight: '700' }}>
        {title.slice(start, end)}
      </Text>,
    );
    cursor = end;
  }
  if (!cursor) return undefined;
  if (cursor < title.length) pieces.push(title.slice(cursor));
  return pieces;
}
export function EntryLink({
  entry,
  query = '',
  reason,
  day,
}: {
  entry: string;
  query?: string;
  reason?: string;
  day?: string;
}) {
  const colors = useColors();
  const { seed, state, today } = useApp();
  const nav = useNav();
  const [type, id] = entry.split(':');
  const title = entryTitle(seed, entry);
  if (!title) return <Item title="该条目已撤下" description={entry} disabled onPress={() => {}} />;
  const source = type === 'source' ? seed.sources.find((s) => s.id === id) : undefined;
  const deadline = source && deadlineFor(seed, id, today, day);
  const status = source && applicability(source, state.profile, today, deadline);
  const favorite = state.favorites.includes(entry);
  let note = type === 'guide' ? '学生经验 · 分步自查' : '课程包 · 原创复习卡';
  if (type === 'study') {
    const { findMaterial, labelFor } =
      require('../materials/catalog') as typeof import('../materials/catalog');
    const item = findMaterial(id);
    if (item) note = labelFor(item);
  }
  if (type === 'contest') {
    const { phase, findContest } =
      require('../competitions/catalogue') as typeof import('../competitions/catalogue');
    const c = findContest(id);
    if (c) note = ['赛事库', phase(c, today), c.deadline].filter(Boolean).join(' · ');
  }
  if (source && status) {
    note = source.publisher;
    if (deadline) note += ' · ' + deadline.deadlineDate + ' 截止';
    if (source.campuses || source.separateNotice) note += '\n' + source.scopeNote;
    if (
      (source.historicalExample ||
        deadline ||
        source.facultyScope ||
        source.cohort ||
        source.campuses ||
        source.separateNotice) &&
      !note.includes(status.label)
    )
      note += '\n' + status.label;
  }
  if (reason && !note.includes(reason)) note += '\n' + reason;
  const byline = source
    ? (source.kind === 'official' ? '校方来源' : '学生社区') + ' · ' + source.publisher
    : '';
  const preview = source ? note.slice(source.publisher.length).replace(/^(?: · |\n)/, '') : note;
  const scopeWarn =
    status &&
    !status.eligible &&
    (deadline || source?.historicalExample || source?.campuses || source?.cohort);
  const icon = type === 'guide' ? Compass : type === 'course' ? BookOpen : undefined;
  return (
    <Item
      testID={'link-' + entry}
      emphasis={markTitle(title, query, colors.accent)}
      icon={icon}
      title={title}
      description={preview}
      label={
        title +
        '，' +
        note +
        (source ? (source.kind === 'official' ? '，校方来源' : '，学生社区') : '') +
        (favorite ? '，已收藏' : '')
      }
      badge={
        source ? (
          <Row wrap gap={5}>
            <Txt tone={source.kind === 'official' ? 'accent' : 'blue'} weight="500" size={13}>
              {byline}
            </Txt>
            {!!scopeWarn && (
              <Txt tone="warm" size={13} weight="500">
                {status.expired ? '已归档' : '核对范围'}
              </Txt>
            )}
          </Row>
        ) : undefined
      }
      detail={favorite ? <Bookmark size={16} color={colors.accent} fill={colors.accent} /> : null}
      onPress={() => nav.push('Entry', { entry })}
    />
  );
}
export function Entries({
  entries,
  empty = '暂无内容',
  query,
  reasons,
  day,
}: {
  day?: string;
  entries: string[];
  empty?: string;
  query?: string;
  reasons?: Map<string, string>;
}) {
  return entries.length ? (
    <Panel flat>
      {entries.map((entry, i) => (
        <React.Fragment key={entry}>
          {i > 0 && <Line inset={18} />}
          <EntryLink day={day} entry={entry} query={query} reason={reasons?.get(entry)} />
        </React.Fragment>
      ))}
    </Panel>
  ) : (
    <Panel>
      <Sub>{empty}</Sub>
    </Panel>
  );
}
export function taskNotice(
  task: Task,
  seed: ReturnType<typeof useApp>['seed'],
  profile: ReturnType<typeof useApp>['state']['profile'],
  today: string,
) {
  if (task.origin?.startsWith('contest:')) {
    const { findContest, phase } =
      require('../competitions/catalogue') as typeof import('../competitions/catalogue');
    const c = findContest(task.origin.slice(8));
    const missing = !c || !!(task.sourceDate && !c.deadline);
    const changed = !!(c?.deadline && task.sourceDate && task.sourceDate !== c.deadline);
    const status = c ? phase(c, today) : null;
    const scope = status ? { eligible: status === '报名候选', label: status } : null;
    const hint = missing
      ? '赛事或截止日期已撤下，保留原记录'
      : changed
        ? '索引日期有变，请打开计划确认'
        : status && status !== '报名候选'
          ? '赛事状态 · ' + status
          : '';
    return {
      current: c,
      deadline: c?.deadline ? { deadlineDate: c.deadline } : undefined,
      scope,
      missing,
      changed,
      hint,
    };
  }
  const current = seed.sources.find((s) => s.id === task.sourceId);
  const deadline = seed.deadlines.find((d) => d.id === task.actionId && d.sourceId === task.sourceId);
  const missing = !!(
    (task.sourceId && !current) ||
    (task.origin && !entryTitle(seed, task.origin)) ||
    (task.sourceDate && (!current || !deadline))
  );
  const changed = !!(task.sourceDate && deadline && task.sourceDate !== deadline.deadlineDate);
  const scope = current && deadline ? applicability(current, profile, today, deadline) : null;
  const hint = missing
    ? '来源或事项已撤下，保留原记录'
    : changed
      ? '原文日期有变，请打开计划确认'
      : scope && !scope.eligible
        ? (scope.expired ? '原通知已归档 · ' : '范围变化 · ') + scope.label
        : '';
  return { current, deadline, scope, missing, changed, hint };
}
export function PlanRow({ task, compact = false }: { task: Task; compact?: boolean }) {
  const { state, commit, seed, today } = useApp();
  const nav = useNav();
  const c = useColors();
  const { hint } = taskNotice(task, seed, state.profile, today);
  const overdue = !task.done && task.date && task.date < today;
  const date = task.date === today ? '今天' : task.date || '未定日期';
  const status = task.done ? '已完成' : overdue ? '已逾期' : '待办';
  const days = task.date ? daysBetween(today, task.date) : null;
  const trailing =
    compact &&
    days !== null &&
    !task.done &&
    !overdue &&
    (days === 0 ? '今天' : days === 1 ? '明天' : days + ' 天后');
  return (
    <Row
      gap={4}
      style={{
        paddingHorizontal: 7,
        alignItems: compact ? 'center' : 'flex-start',
        paddingVertical: compact ? 5 : 7,
      }}
    >
      <Tick
        done={task.done}
        title={task.title}
        onPress={() => void commit({ type: 'done', id: task.id, done: !task.done })}
      />
      <Tap
        testID={'task-' + (task.actionId || task.id)}
        label={[task.title, status, date, hint, '查看计划'].filter(Boolean).join('，')}
        onPress={() => nav.push('Editor', { taskId: task.id })}
        style={{ flex: 1, paddingVertical: 8, paddingRight: 7 }}
      >
        <Row>
          <Stack gap={2} style={{ flex: 1 }}>
            <Txt
              size={17}
              weight="500"
              tone={task.done ? 'muted' : 'ink'}
              style={{ textDecorationLine: task.done ? 'line-through' : 'none' }}
            >
              {task.title}
            </Txt>
            <Txt size={14} tone={overdue ? 'warm' : task.done ? 'accent' : 'muted'}>
              {trailing && task.date
                ? shortDay(task.date) + (task.sourceDate === task.date ? ' 截止' : '')
                : status + ' · ' + date}
            </Txt>
            {task.remindAt !== null && (
              <Sub warn={['denied', 'unavailable', 'failed'].includes(task.reminderStatus)}>
                {reminderLabel(task)}
              </Sub>
            )}
            {hint ? <Sub warn>{hint}</Sub> : null}
          </Stack>
          {trailing && (
            <Txt size={15} weight="600" tone={days === 0 ? 'danger' : days === 1 ? 'warm' : 'accent'}>
              {trailing}
            </Txt>
          )}
          <ChevronRight size={17} strokeWidth={2.5} color={c.chevron} />
        </Row>
      </Tap>
    </Row>
  );
}
export function Plans({
  tasks,
  empty = '暂时没有计划',
  add = true,
}: {
  tasks: Task[];
  empty?: string;
  add?: boolean;
}) {
  const nav = useNav();
  if (!tasks.length)
    return (
      <Panel>
        <Row gap={12} wrap>
          <View style={{ flexGrow: 1, flexBasis: 120 }}>
            <Sub>{empty}</Sub>
          </View>
          {add && (
            <Button
              icon={CalendarPlus}
              label="新建计划"
              kind="soft"
              onPress={() => nav.push('Editor', {})}
            />
          )}
        </Row>
      </Panel>
    );
  return (
    <Panel flat>
      {tasks.map((task, i) => (
        <React.Fragment key={task.id}>
          {i > 0 && <Line inset={54} />}
          <PlanRow task={task} />
        </React.Fragment>
      ))}
    </Panel>
  );
}
export function sortTasks(a: Task, b: Task) {
  return Number(a.done) - Number(b.done) || (a.date || 'z').localeCompare(b.date || 'z');
}
