import BellOff from 'lucide-react-native/icons/bell-off';
import {
  programmingScope,
  programmingStatus,
  verifiedRegistration,
} from '@dut/content/src/notices/registration';
import { liveAffairs, useAffairs } from '../campus/useAffairs';
import { matchNotice, useNoticeItems } from '../notices/store';
import { lookupChange, noticeEdition } from '@dut/content/src/notices/affairs';
import { modeling } from '@dut/content/src/notices/editions';
import { isReviewTask } from '../competitions/registration';
import { useSchoolTime } from '../competitions/useSchoolTime';
import FileText from 'lucide-react-native/icons/file-text';
import Folder from 'lucide-react-native/icons/folder';
import PencilLine from 'lucide-react-native/icons/pencil-line';
import Network from 'lucide-react-native/icons/network';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import PlayCircle from 'lucide-react-native/icons/circle-play';
import React from 'react';
import { View, Text } from 'react-native';
import BookOpen from 'lucide-react-native/icons/book-open';
import Bookmark from 'lucide-react-native/icons/bookmark';
import Compass from 'lucide-react-native/icons/compass';
import CalendarPlus from 'lucide-react-native/icons/calendar-plus';
import {
  applicability,
  deadlineFor,
  daysBetween,
  mondayIndex,
  highlightRanges,
  type Source,
} from '@dut/domain';
import { entryTitle, useNav, useApp } from '../runtime';
import { taskDay, reminderLabel, reminderFields, shortDay } from '../schedule';
import type { Task } from '../data/types';
import {
  useSingleColumn,
  Button,
  Item,
  Panel,
  Stack,
  Sub,
  Line,
  Tag,
  Tap,
  Row,
  Txt,
  Tick,
  useColors,
} from '../ui';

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
  calendar = false,
}: {
  calendar?: boolean;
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
  const { events } = useAffairs(entry === 'source:' + modeling.eventId);
  const unverified = events.some((e) => e.eventId === id && e.state === 'unverified');
  if (!title) return <Item title="该条目已撤下" description={entry} disabled onPress={() => {}} />;
  const source = type === 'source' ? seed.sources.find((s) => s.id === id) : undefined;
  const deadline = source && !unverified ? deadlineFor(seed, id, today, day) : undefined;
  const status = unverified
    ? { eligible: false, expired: false, label: '来源或日期待复核' }
    : source && applicability(source, state.profile, today, deadline);
  const favorite = state.favorites.includes(entry);
  let note = type === 'guide' ? '学生经验 · 分步自查' : '课程包 · 原创复习卡';
  if (type === 'contest') {
    const { phase, findContest } =
      require('../competitions/catalogue') as typeof import('../competitions/catalogue');
    const c = findContest(id);
    if (c) note = ['赛事库', phase(c, today), c.deadline].filter(Boolean).join(' · ');
  }
  if (type === 'study') {
    const { findMaterial, labelFor, subjects } =
      require('../materials/catalog') as typeof import('../materials/catalog');
    const item = findMaterial(id);
    if (item) {
      note = labelFor(item);
      const Icon = item.exercise
        ? PencilLine
        : item.category === '目录'
          ? Folder
          : item.category === '网课'
            ? PlayCircle
            : item.subject === 'net'
              ? Network
              : FileText;
      const tone = item.exercise
        ? colors.teal
        : item.format?.includes('PPT')
          ? colors.warm
          : colors.accent;
      const bg = item.exercise
        ? colors.tealBg
        : item.format?.includes('PPT')
          ? colors.warmBg
          : colors.soft;
      const format = item.exercise ? '原创' : item.format || item.category;
      const provider = item.repository === 'ssdut' ? '软件学院' : item.repository || item.provider;
      const caption = [
        subjects[item.subject].title !== title ? subjects[item.subject].title : null,
        provider,
      ]
        .filter(Boolean)
        .join(' · ');
      return (
        <Tap
          testID={'link-' + entry}
          label={title + '，' + note + (favorite ? '，已收藏' : '')}
          onPress={() => nav.push('Entry', { entry })}
          style={{ paddingHorizontal: 16, paddingVertical: 13 }}
        >
          <Row gap={12}>
            <Stack
              gap={1}
              style={{
                alignItems: 'center',
                justifyContent: 'center',
                minWidth: 44,
                maxWidth: 63,
                minHeight: 59,
                backgroundColor: bg,
                paddingVertical: 5,
                paddingHorizontal: 4,
                borderRadius: 7,
                overflow: 'hidden',
              }}
            >
              <View
                style={{
                  position: 'absolute',
                  top: 0,
                  bottom: 0,
                  left: 0,
                  width: 2,
                  backgroundColor: tone,
                }}
              />
              <Icon color={tone} size={20} strokeWidth={1.8} />
              <Txt size={11} center weight="600" style={{ color: tone }}>
                {format}
              </Txt>
            </Stack>
            <Stack gap={4} style={{ flex: 1 }}>
              <Txt size={16} weight="600">
                {markTitle(title, query, colors.accent) ?? title}
              </Txt>
              <Txt size={13} tone="muted">
                {caption}
              </Txt>
            </Stack>
            {favorite && <Bookmark size={15} color={colors.accent} fill={colors.accent} />}
            <ChevronRight size={17} strokeWidth={1.9} color={colors.chevron} />
          </Row>
        </Tap>
      );
    }
  }
  if (source?.category === 'resource' && !reason) {
    return (
      <Item
        title={title}
        emphasis={markTitle(title, query, colors.accent)}
        icon={BookOpen}
        iconTone="accent"
        testID={'link-' + entry}
        description={source.publisher + ' · ' + (source.kind === 'official' ? '校方来源' : '学生社区')}
        detail={favorite ? <Bookmark size={15} color={colors.accent} fill={colors.accent} /> : null}
        onPress={() => nav.push('Entry', { entry })}
      />
    );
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

  if (calendar && source && deadline && status) {
    const date = deadline.deadlineDate;
    const actions = seed.deadlines
      .filter((d) => d.sourceId === id && d.deadlineDate === date)
      .map((d) => d.title.split(' · ').pop());
    const summary =
      actions.length > 1
        ? actions.join('与') + ' · ' + (actions.length === 2 ? '两' : actions.length) + '项截止'
        : source.publisher + ' · ' + date + ' 截止';
    return (
      <Tap
        label={title + '，' + note}
        testID={'link-' + entry}
        onPress={() => nav.push('Entry', { entry })}
        style={{ paddingHorizontal: 16, paddingVertical: 18 }}
      >
        <Row gap={14}>
          <Stack
            gap={2}
            style={{
              borderRadius: 10,
              backgroundColor: colors.soft,
              alignItems: 'center',
              justifyContent: 'center',
              minWidth: 50,
              minHeight: 62,
              padding: 6,
            }}
          >
            <Txt center weight="600" tone="softInk" size={13}>
              {Number(date.slice(5, 7))} 月
            </Txt>
            <Txt center weight="700" tone="softInk" size={22}>
              {Number(date.slice(8, 10))}
            </Txt>
          </Stack>
          <Stack gap={6} style={{ flex: 1 }}>
            <Txt weight="600">{title}</Txt>
            <Txt size={14} tone="muted">
              {summary}
            </Txt>
            {scopeWarn && (
              <Txt size={13} tone="warm">
                {status.label}
              </Txt>
            )}
          </Stack>
          {favorite && <Bookmark size={15} color={colors.accent} fill={colors.accent} />}
          <ChevronRight color={colors.chevron} size={16} />
        </Row>
      </Tap>
    );
  }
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
                {unverified ? '待复核' : status.expired ? '已归档' : '核对范围'}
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
  calendar = false,
}: {
  calendar?: boolean;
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
          <EntryLink
            calendar={calendar}
            day={day}
            entry={entry}
            query={query}
            reason={reasons?.get(entry)}
          />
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
  now = Date.now(),
) {
  if (isReviewTask(task)) {
    const { currentRegistration } =
      require('../competitions/useRegistration') as typeof import('../competitions/useRegistration');
    const current = currentRegistration();
    const verified = verifiedRegistration(current);
    const hint =
      programmingStatus(profile, now, verified) === 'candidate'
        ? ''
        : programmingScope(profile, now, verified) + ' · 已保留个人计划';
    return { current, missing: !current, deadline: undefined, changed: false, scope: null, hint };
  }
  if (task.origin?.startsWith('notice:')) {
    const current = matchNotice(task.origin.slice(7));
    const edition = noticeEdition(task.origin);
    const event = edition && liveAffairs(seed, profile, now).find((e) => e.eventId === edition.eventId);
    const hint =
      !current || current.archived
        ? '原通知已离开近期列表，保留个人计划'
        : lookupChange(task, current) ||
          (event && !event.canPlan ? event.scope + ' · 已保留个人计划' : '');
    return { current, missing: !current, deadline: undefined, changed: false, scope: null, hint };
  }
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
  const unavailable =
    task.sourceId === modeling.eventId &&
    liveAffairs(seed, profile, now).find((e) => e.eventId === modeling.eventId)?.state === 'unverified';
  const scope = unavailable
    ? { eligible: false, expired: false, label: '通知日期待复核' }
    : current && deadline
      ? applicability(current, profile, today, deadline)
      : null;
  const hint = missing
    ? '来源或事项已撤下，保留原记录'
    : unavailable
      ? '来源或日期待复核，已保留个人计划'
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
  const fromNotice = task.origin?.startsWith('notice:') || task.sourceId === modeling.eventId;
  useNoticeItems(!!fromNotice);
  const now = useSchoolTime(!!fromNotice);
  const { hint } = taskNotice(task, seed, state.profile, today, now);
  const day = taskDay(task);
  const overdue = !task.done && day && day < today;
  const date = day === today ? '今天' : day || '未定日期';
  const status = task.done ? '已完成' : overdue ? '已逾期' : '待办';
  const days = day ? daysBetween(today, day) : null;
  const narrow = useSingleColumn();
  const reminder = task.remindAt !== null ? reminderFields(task.remindAt) : null;
  const timed = !!reminder && reminder.day === day && !task.done && !overdue;
  const unavailable =
    task.remindAt !== null &&
    !task.done &&
    ['denied', 'unavailable', 'failed'].includes(task.reminderStatus);
  const colors = useColors();
  const relative =
    day && days !== null && days >= 0
      ? days === 0
        ? '今天'
        : days === 1
          ? '明天'
          : days < 7
            ? '周' + '一二三四五六日'[mondayIndex(day)]
            : day.startsWith(today.slice(0, 4))
              ? shortDay(day)
              : day
      : date;
  const when = task.done
    ? '已完成'
    : overdue
      ? '已逾期'
      : relative +
        (timed
          ? ' ' + reminder?.time
          : task.date && task.sourceDate === task.date && task.actionId && !hint
            ? ' 截止'
            : '');
  const strong = !task.done && days === 0;
  const time = (
    <Row gap={4} style={{ flexShrink: 1 }}>
      {timed && unavailable && <BellOff size={14} color={colors.warm} strokeWidth={1.8} />}
      <Txt
        size={14}
        weight={strong ? '600' : '400'}
        tone={strong ? 'accent' : overdue ? 'warm' : 'muted'}
      >
        {when}
      </Txt>
    </Row>
  );
  return (
    <Row
      gap={2}
      style={{ paddingLeft: 4, paddingRight: 16, alignItems: 'center', minHeight: compact ? 55 : 56 }}
    >
      <Tick
        done={task.done}
        title={task.title}
        onPress={() => void commit({ type: 'done', id: task.id, done: !task.done })}
      />
      <Tap
        testID={
          'task-' +
          (task.actionId === 'review-registration' && !isReviewTask(task)
            ? task.sourceId + '-' + task.actionId
            : task.actionId || task.id)
        }
        label={[
          task.title,
          status,
          date,
          task.remindAt !== null ? reminderLabel(task) : '',
          hint,
          '查看计划',
        ]
          .filter(Boolean)
          .join('，')}
        onPress={() => nav.push('Editor', { taskId: task.id })}
        style={{ flex: 1, paddingVertical: 12 }}
      >
        <Stack gap={3}>
          <Row gap={7}>
            <Txt
              size={16}
              weight={strong ? '600' : '400'}
              tone={task.done ? 'muted' : 'ink'}
              style={{ flex: 1, textDecorationLine: task.done ? 'line-through' : 'none' }}
            >
              {task.title}
            </Txt>
            {!narrow && time}
          </Row>
          {narrow && time}
          {(task.done || overdue) && <Sub>{date}</Sub>}
          {task.remindAt !== null && (!timed || task.reminderStatus === 'elapsed') && (
            <Sub warn={['denied', 'unavailable', 'failed'].includes(task.reminderStatus)}>
              {reminderLabel(task)}
            </Sub>
          )}
          {hint ? <Sub warn>{hint}</Sub> : null}
        </Stack>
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
