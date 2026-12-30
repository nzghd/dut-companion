import { useState, useRef } from 'react';
import { CalendarExport } from '../platform/CalendarExport';
import { Platform, View, Switch, useWindowDimensions } from 'react-native';
import { type NativeStackScreenProps } from '@react-navigation/native-stack';
import CalendarDays from 'lucide-react-native/icons/calendar-days';
import Check from 'lucide-react-native/icons/check';
import Undo2 from 'lucide-react-native/icons/undo-2';
import Trash2 from 'lucide-react-native/icons/trash';
import FileText from 'lucide-react-native/icons/file-text';
import Info from 'lucide-react-native/icons/info';
import Bell from 'lucide-react-native/icons/bell';
import { isDate, addDays, calendarAt, beijingDate } from '@dut/domain';
import { useApp, entryTitle, type Routes } from '../runtime';
import {
  programmingScope,
  programmingStatus,
  registration,
  verifiedRegistration,
} from '@dut/content/src/notices/registration';
import { isReviewTask, reviewSource } from '../competitions/registration';
import { currentRegistration } from '../competitions/useRegistration';
import { liveAffairs, useAffairs } from '../campus/useAffairs';
import { lookupChange, booking, noticeEdition } from '@dut/content/src/notices/affairs';
import {
  returnMilestone,
  isReturnPlan,
  returnDay,
  validReturnNotice,
} from '@dut/content/src/notices/academic';
import { exam, exchange, evidenceStatus, timing } from '@dut/content/src/notices/editions';
import { matchNotice } from '../notices/store';
import { parseBeijingTime } from '@dut/domain';
import {
  Page,
  Section,
  Panel,
  Stack,
  Row,
  Message,
  Tag,
  Sub,
  Txt,
  Button,
  Field,
  Tap,
  Line,
  useSingleColumn,
  useColors,
} from '../ui';
import { taskNotice } from './common';
import { MonthGrid } from './Calendar';
import {
  calendarTimeValue,
  calendarDateValue,
  reminderFields,
  reminderLabel,
  parseReminder,
  taskDay,
} from '../schedule';

type EditorProps = NativeStackScreenProps<Routes, 'Editor'>;
export function Editor(props: EditorProps) {
  const { state } = useApp();
  const task = state.tasks.find((t) => t.id === props.route.params.taskId);
  // A second editor reachable via the source may save this same task.
  // Remount only for changed persisted form values. A completion toggle keeps the draft.
  const version = task
    ? JSON.stringify([task.id, task.title, task.date, task.remindAt, task.sourceDate])
    : props.route.key;
  return <EditorForm key={version} {...props} />;
}
function EditorForm({ route, navigation: nav }: EditorProps) {
  const { state, seed, commit, today, clock, notify } = useApp();
  const task = state.tasks.find((t) => t.id === route.params.taskId);
  const [title, setTitle] = useState(task?.title ?? route.params.title ?? '');
  const [date, setDate] = useState(task?.date || route.params.date || '');
  const [error, setError] = useState('');
  const [confirm, setConfirm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [month, setMonth] = useState(false);
  const [alarm, setAlarm] = useState(!!task?.remindAt);
  const [reminderDate, setReminderDate] = useState(
    task?.remindAt ? reminderFields(task.remindAt).day : date || today,
  );
  const [time, setTime] = useState(task?.remindAt ? reminderFields(task.remindAt).time : '');
  const [changedAlarm, setChangedAlarm] = useState(false);
  const guard = useRef(false);
  const c = useColors();
  const narrow = useSingleColumn();
  const compact = useWindowDimensions().height <= 760;
  const web = Platform.OS === 'web';
  const alarmLabel = web ? '记录提醒时间' : '一次本地提醒';
  const review = task ? isReviewTask(task) : route.params.origin === registration.origin;
  const origin = review ? registration.origin : task?.origin || route.params.origin;
  const returning = task ? isReturnPlan(task) : route.params.milestone === 'return';
  const edition = noticeEdition(origin);
  const directed = edition === exam || edition === exchange;
  const fromNotice = origin?.startsWith('notice:');
  const { now, events } = useAffairs(!!fromNotice || !!task?.sourceDate);
  const event = events.find((e) => e.eventId === (edition?.eventId ?? task?.sourceId));
  const article = fromNotice ? matchNotice(origin!.slice(7)) : undefined;
  const trusted =
    directed &&
    event &&
    event.state !== 'unverified' &&
    article &&
    evidenceStatus(article) === 'verified';
  const firstArticle = useRef(article);
  const change = task && article ? lookupChange(task, article) : undefined;
  const dueStep =
    event?.state !== 'unverified'
      ? event?.steps.find(
          (s) => s.id === task?.actionId || (!task?.actionId && event.steps.length === 1),
        )
      : undefined;
  const cutoff = dueStep?.time ? parseBeijingTime(dueStep.due, dueStep.time) : undefined;
  const entered = alarm ? parseReminder(reminderDate, time) : null;
  const late =
    dueStep &&
    ((date && isDate(date) && date > dueStep.due) ||
      (entered !== null &&
        (cutoff !== undefined ? entered >= cutoff : beijingDate(entered) > dueStep.due)));
  const verified = review && verifiedRegistration(currentRegistration());
  const savedDay = task && taskDay(task);
  const info = task && taskNotice(task, seed, state.profile, today, now);
  const validOrigin = origin && entryTitle(seed, origin) && !info?.missing;
  const original = task?.originalSourceDate ?? task?.sourceDate;
  function chooseDate(v: string) {
    setError('');
    setDate(v);
    if (task?.remindAt && v !== task.date && !changedAlarm) {
      setAlarm(false);
      setTime('');
    }
    if (!changedAlarm) setReminderDate(isDate(v) ? v : today);
  }
  function pickTime(ms: number) {
    const fields = reminderFields(ms);
    setReminderDate(fields.day);
    setTime(fields.time);
    setChangedAlarm(true);
    setError('');
  }
  async function acceptSourceDate() {
    if (guard.current || !task) return;
    const latest = taskNotice(task, seed, state.profile, beijingDate(clock.now()));
    if (!latest.changed || latest.missing || !latest.scope?.eligible || !latest.deadline) {
      setError(latest.scope?.label || '请先核对最新的事项和校区。');
      return;
    }
    if (title !== task.title) {
      setError('计划名称有未保存的修改。请先保存名称，再确认新的截止日期。');
      return;
    }
    guard.current = true;
    setSaving(true);
    setError('');
    try {
      await commit(
        { type: 'acceptDate', id: task.id, date: latest.deadline.deadlineDate },
        '已更新个人日期',
      );
    } finally {
      guard.current = false;
      setSaving(false);
    }
  }
  async function save() {
    if (guard.current) return;
    let link = {};
    if (!task && returning) {
      const latest = matchNotice(returnMilestone.origin.slice(7));
      if (!returnDay(latest, beijingDate(clock.now()))) {
        setError('报到安排已过或来源有变，请返回核对。');
        return;
      }
      link = {
        sourceId: returnMilestone.eventId,
        actionId: returnMilestone.actionId,
        origin: returnMilestone.origin,
        sourceTitle: returnMilestone.sourceTitle,
      };
    } else if (!task && directed) {
      const fresh = liveAffairs(seed, state.profile, clock.now()).find(
        (e) => e.eventId === edition?.eventId,
      );
      const notice = origin && matchNotice(origin.slice(7));
      if (!fresh?.canPlan || !notice || evidenceStatus(notice) !== 'verified') {
        setError((!fresh?.canPlan ? fresh?.scope : '原文待复核') + '，请返回核对。');
        return;
      }
      link = { ...booking(fresh, fresh.steps[0]), origin, sourceTitle: notice.title };
    } else if (!task && fromNotice && !review) {
      const live = matchNotice(origin!.slice(7));
      if (
        !live ||
        live.archived ||
        live.multiple ||
        live.due !== firstArticle.current?.due ||
        live.title !== firstArticle.current?.title ||
        (live.due && live.due < beijingDate(clock.now()))
      ) {
        if (route.params.date) {
          setError('通知内容有变，请返回核对后再安排。');
          return;
        }
      } else if (live.due && route.params.date && live.due === route.params.date) {
        link = { sourceDate: live.due };
      }
    }
    if (!task && review) {
      const at = clock.now();
      const confirmed = verifiedRegistration(currentRegistration());
      if (programmingStatus(state.profile, at, confirmed) !== 'candidate') {
        setError(programmingScope(state.profile, at, confirmed) + '，请返回核对。');
        return;
      }
    }
    if (!title.trim()) {
      setError('请先写下要做的事。');
      return;
    }
    if (date && !isDate(date)) {
      setError('请使用 YYYY-MM-DD 格式填写有效日期，或留空。');
      return;
    }
    const remindAt = alarm ? parseReminder(reminderDate, time) : null;
    if (alarm && remindAt === null) {
      setError('请选择有效的提醒日期和时间，例如 08:30。');
      return;
    }
    if (remindAt !== null && remindAt <= clock.now() && remindAt !== task?.remindAt) {
      setError('提醒时间已经过去，请重新选择。');
      return;
    }
    if (task?.remindAt && date !== (task.date || '') && remindAt === task.remindAt) {
      setError('计划已改期，请另选提醒时间或关闭提醒。');
      return;
    }
    const fields = { title: title.trim(), date: date || null, remindAt };
    guard.current = true;
    setSaving(true);
    setError('');
    try {
      const next = await commit(
        task
          ? { type: 'edit', id: task.id, ...fields }
          : {
              type: 'add',
              task: {
                ...fields,
                origin: origin || null,
                sourceTitle: origin ? entryTitle(seed, origin) : null,
                ...(review ? reviewSource : link),
              },
            },
      );
      if (!next) return;
      const saved = task ? next.tasks.find((t) => t.id === task.id) : next.tasks[0];
      nav.goBack();
      const label = saved && saved.remindAt !== null ? reminderLabel(saved) : '个人计划已保存';
      requestAnimationFrame(() => notify(label));
    } finally {
      guard.current = false;
      setSaving(false);
    }
  }
  if (!task && route.params.taskId)
    return (
      <Page title="计划已删除">
        <Message>这项计划已删除。你可以返回日历或通过原条目重新添加。</Message>
      </Page>
    );
  return (
    <Page
      title={task ? '计划详情' : '新建计划'}
      footer={
        <Stack gap={7}>
          {error ? (
            <Message warn>{error}</Message>
          ) : late ? (
            <Message warn>安排或提醒可能晚于截止时间，建议提前。</Message>
          ) : null}
          <Button
            label={task ? '保存修改' : '保存计划'}
            icon={Check}
            disabled={saving}
            onPress={() => void save()}
          />
        </Stack>
      }
    >
      {task && (
        <Panel>
          <Row wrap>
            <Tag kind={task.done ? 'accent' : savedDay && savedDay < today ? 'warn' : 'blue'}>
              {task.done ? '已完成' : savedDay && savedDay < today ? '已逾期' : '待办'}
            </Tag>
            <Txt weight="600">个人进度</Txt>
          </Row>
          <Sub>办理请看原文，勾选只记录本人进度。</Sub>
          {task.remindAt !== null && (
            <Sub warn={['denied', 'unavailable', 'failed'].includes(task.reminderStatus)}>
              {reminderLabel(task)}
            </Sub>
          )}
          <Button
            kind="soft"
            disabled={saving}
            label={task.done ? '撤销完成' : '标为完成'}
            icon={task.done ? Undo2 : Check}
            onPress={() => void commit({ type: 'done', id: task.id, done: !task.done })}
          />
        </Panel>
      )}
      {origin && (
        <Section title="来自">
          <Panel>
            <Txt weight="600">{task?.sourceTitle || entryTitle(seed, origin) || '原条目已撤下'}</Txt>
            {task?.originalTitle && task.originalTitle !== task.title && (
              <Sub>最初事项　{task.originalTitle}</Sub>
            )}
            {trusted && edition ? (
              <Sub>报名截止 {timing(edition)}。个人日期仅用于提前复核。</Sub>
            ) : review && verified ? (
              <Sub>报名截止 {registration.deadlineLabel}。个人日期仅用于提前复核。</Sub>
            ) : (
              original && (
                <Sub>
                  {fromNotice && !edition ? '原日期线索' : '原截止日期'} {original} · 北京时间
                </Sub>
              )
            )}
            {directed && !task && <Sub warn={!event?.canPlan}>{event?.scope}</Sub>}
            {returning && (
              <Sub warn={!validReturnNotice(article)}>
                {validReturnNotice(article)
                  ? '学校报到注册日 ' + returnMilestone.date + '。可自行选择复核日期。'
                  : '报到信息待核对，已有计划保留。'}
              </Sub>
            )}
            {fromNotice && !edition && !returning && !task && route.params.date && (
              <Sub warn>日期线索 {route.params.date}，请在原文核对办理环节和截止时刻。</Sub>
            )}
            {change && <Message warn>{change}</Message>}
            {review && !task && (
              <Sub warn={programmingStatus(state.profile, now, verified) !== 'candidate'}>
                {programmingScope(state.profile, now, verified)}
              </Sub>
            )}
            {task?.sourceDate && original !== task.sourceDate && (
              <Sub>最近确认的日期 {task.sourceDate}</Sub>
            )}
            {info?.hint && !change ? <Message warn>{info.hint}</Message> : null}
            {info?.changed && task && info.deadline && (
              <Stack gap={8}>
                <Sub warn>新截止日期 {info.deadline.deadlineDate}。未确认前，个人安排保持不变。</Sub>
                {info.scope?.eligible && !info.missing ? (
                  <Button
                    label={'确认采用 ' + info.deadline.deadlineDate + '，取消旧提醒'}
                    kind="soft"
                    disabled={saving}
                    onPress={() => void acceptSourceDate()}
                  />
                ) : (
                  <Sub warn>{info.scope?.label || '请先核对适用范围。'}</Sub>
                )}
              </Stack>
            )}
            <Button
              label="返回来源详情"
              disabled={!validOrigin}
              icon={FileText}
              kind="border"
              onPress={() => {
                if (!origin) return;
                if (origin.startsWith('notice:')) {
                  const previous = nav.getState().routes.at(-2);
                  if (
                    previous?.name === 'NoticeDetail' &&
                    previous.params &&
                    'id' in previous.params &&
                    previous.params.id === origin.slice(7)
                  )
                    nav.goBack();
                  else nav.push('NoticeDetail', { id: origin.slice(7) });
                } else nav.push('Entry', { entry: origin });
              }}
            />
          </Panel>
        </Section>
      )}
      <Panel
        style={{ paddingHorizontal: 16, paddingVertical: compact ? 10 : 16, gap: compact ? 7 : 14 }}
      >
        <Field
          label="计划名称"
          style={{ minHeight: 48, paddingVertical: 10 }}
          numberOfLines={1}
          multiline
          scrollEnabled={false}
          maxLength={100}
          value={title}
          onChangeText={(v) => {
            setError('');
            setTitle(v);
          }}
          placeholder="写下下一步要做什么"
        />
        <Stack gap={8}>
          <Row>
            <Txt size={15} weight="600">
              个人日期
            </Txt>
            <Txt size={13} tone="muted">
              选填
            </Txt>
          </Row>
          <Stack
            gap={9}
            style={{
              flexDirection: narrow ? 'column' : 'row',
              alignItems: narrow ? 'stretch' : 'center',
            }}
          >
            <View style={narrow ? undefined : { flex: 1 }}>
              <Field
                hideLabel
                label="个人日期（选填）"
                style={{ minHeight: 48 }}
                placeholder="YYYY-MM-DD"
                keyboardType="number-pad"
                maxLength={10}
                value={date}
                onChangeText={(v) => chooseDate(calendarDateValue(v))}
              />
            </View>
            <Button
              label={month ? '收起' : '选日期'}
              kind="soft"
              icon={CalendarDays}
              onPress={() => setMonth(!month)}
            />
          </Stack>
        </Stack>
        {month && <MonthGrid plain date={isDate(date) ? date : today} select={chooseDate} />}
        <Row wrap>
          {[
            ['今天', today],
            ['明天', addDays(today, 1)],
            ['一周后', addDays(today, 7)],
            ['不设日期', ''],
          ].map(([name, value]) => (
            <Tap
              key={name}
              label={name}
              selected={date === value}
              onPress={() => chooseDate(value)}
              style={{
                flexGrow: 1,
                flexBasis: narrow ? '44%' : name.length * 14 + 18,
                borderRadius: 24,
                paddingHorizontal: 6,
                backgroundColor: date === value ? c.soft : c.paper,
                borderColor: date === value ? c.accent : c.border,
                borderWidth: 1,
              }}
            >
              <Txt
                center
                size={14}
                tone={date === value ? 'accent' : 'muted'}
                weight={date === value ? '600' : '400'}
              >
                {name}
              </Txt>
            </Tap>
          ))}
        </Row>
        {date && isDate(date) ? (
          <Txt tone="muted" size={13}>
            {calendarAt(seed, date).label}，仅调整个人安排。
          </Txt>
        ) : !date && alarm && isDate(reminderDate) ? (
          <Sub>未填个人日期，日历会按提醒日期 {reminderDate} 显示。</Sub>
        ) : null}
      </Panel>
      <Panel
        style={{ paddingHorizontal: 16, paddingVertical: compact ? 10 : 16, gap: compact ? 8 : 12 }}
      >
        <Row gap={9}>
          <Bell size={20} color={c.accent} strokeWidth={1.65} />
          <Txt style={{ flex: 1 }} weight="600">
            {alarmLabel}
          </Txt>
          <Switch
            accessibilityLabel={alarmLabel}
            testID="reminder-toggle"
            value={alarm}
            disabled={!!task?.done}
            onValueChange={(v) => {
              setAlarm(v);
              setError('');
              setChangedAlarm(true);
            }}
            {...{ activeThumbColor: '#FFFFFF' }}
            thumbColor="#FFFFFF"
            trackColor={{ true: c.accent, false: c.border }}
          />
        </Row>
        {task?.done ? (
          <Sub>完成后不再提醒。撤销后，只恢复仍在未来且权限允许的提醒。</Sub>
        ) : (
          <>
            {task?.remindAt && date !== (task.date || '') && (
              <Message warn>改期将取消旧提醒。如有需要，请重新选择时间。</Message>
            )}
            {alarm && (
              <Stack gap={compact ? 7 : 14}>
                <Line />
                <Stack gap={10} style={{ flexDirection: narrow ? 'column' : 'row' }}>
                  <Stack gap={6} style={narrow ? undefined : { flex: 1.2 }}>
                    <Txt tone="muted" size={13}>
                      提醒日期
                    </Txt>
                    <Field
                      hideLabel
                      style={{
                        backgroundColor: c.tint,
                        minHeight: 44,
                        borderWidth: 0,
                        paddingVertical: 9,
                      }}
                      label="提醒日期（北京时间）"
                      testID="reminder-date"
                      keyboardType="number-pad"
                      value={reminderDate}
                      maxLength={10}
                      placeholder="YYYY-MM-DD"
                      onChangeText={(v) => {
                        setReminderDate(calendarDateValue(v));
                        setChangedAlarm(true);
                        setError('');
                      }}
                    />
                  </Stack>
                  <Stack gap={6} style={narrow ? undefined : { flex: 1 }}>
                    <Txt tone="muted" size={13}>
                      时刻（北京时间）
                    </Txt>
                    <Field
                      hideLabel
                      style={{
                        backgroundColor: c.tint,
                        minHeight: 44,
                        borderWidth: 0,
                        fontWeight: '600',
                        paddingVertical: 9,
                      }}
                      label="提醒时刻（24 小时制）"
                      testID="reminder-time"
                      maxLength={5}
                      keyboardType="number-pad"
                      placeholder="HH:MM"
                      value={time}
                      onChangeText={(v) => {
                        setTime(calendarTimeValue(v));
                        setChangedAlarm(true);
                        setError('');
                      }}
                    />
                  </Stack>
                </Stack>
                <Row gap={8} wrap>
                  {[5, 30, 60].map((n) => (
                    <Tap
                      key={n}
                      label={n + ' 分钟后'}
                      style={{
                        flexGrow: 1,
                        flexBasis: narrow ? '45%' : 80,
                        backgroundColor: c.soft,
                        paddingVertical: 6,
                      }}
                      onPress={() => pickTime(Math.ceil(clock.now() / 60000) * 60000 + n * 60000)}
                    >
                      <Txt weight="600" size={15} center tone="softInk">
                        {n} 分钟后
                      </Txt>
                    </Tap>
                  ))}
                </Row>
              </Stack>
            )}
            {!alarm && (
              <Sub>
                {web
                  ? '网页版不发送系统提醒。可把计划和提醒导入系统日历。自选时间后请先保存，再打开计划导出。'
                  : '开启提醒并保存时申请通知权限。拒绝后待办照常保存。'}
              </Sub>
            )}
          </>
        )}
      </Panel>
      {alarm && !task?.done && (
        <Row
          style={{
            alignItems: 'flex-start',
            paddingHorizontal: 14,
            paddingVertical: compact ? 9 : 14,
            backgroundColor: c.soft,
            borderRadius: 12,
          }}
        >
          <Info size={16} strokeWidth={1.8} color={c.softInk} style={{ marginTop: 2 }} />
          <Txt size={13} tone="softInk" style={{ flex: 1 }}>
            自选时间与校方截止时间无关。
            {web
              ? '网页仅记录时间。保存后可在计划详情导出到日历。'
              : '保存时申请通知权限，即使拒绝也会保留待办。'}
          </Txt>
        </Row>
      )}
      {web && task && (
        <CalendarExport
          task={task}
          changed={saving || changedAlarm || date !== (task.date || '') || title !== task.title}
        />
      )}
      {task &&
        (confirm ? (
          <Panel>
            <Txt weight="600">确认删除这项计划？</Txt>
            <Sub>同时取消对应提醒，保留收藏与其他计划。</Sub>
            <Row>
              <Button grow kind="border" label="取消" onPress={() => setConfirm(false)} />
              <Button
                grow
                kind="danger"
                disabled={saving}
                label="确认删除"
                onPress={async () => {
                  if (await commit({ type: 'delete', id: task.id }, '计划已删除')) nav.goBack();
                }}
              />
            </Row>
          </Panel>
        ) : (
          <Button kind="danger" icon={Trash2} label="删除计划" onPress={() => setConfirm(true)} />
        ))}
    </Page>
  );
}
