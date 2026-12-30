import { CampusHeader } from '../CampusHeader';
import { registration } from '@dut/content/src/notices/registration';
import { useRegistration } from '../competitions/useRegistration';
import { mondayIndex } from '@dut/domain';
import { Glyph, useSingleColumn } from '../ui';
import { useEffect, useRef, useState } from 'react';
import { View, type ScrollView } from 'react-native';
import { StudentDates } from '../campus/StudentDates';
import { holidayDay, winter } from '../campus/dates';
import { useRoute, type RouteProp } from '@react-navigation/native';
import ChevronLeft from 'lucide-react-native/icons/chevron-left';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import CalendarDays from 'lucide-react-native/icons/calendar-days';
import Plus from 'lucide-react-native/icons/plus';
import Clock3 from 'lucide-react-native/icons/clock-3';
import ChevronDown from 'lucide-react-native/icons/chevron-down';
import { addDays, calendarAt, isDate, period7, type Campus } from '@dut/domain';
import { useNav, useApp } from '../runtime';
import {
  Page,
  Row,
  Section,
  Panel,
  Item,
  Txt,
  Button,
  ToolbarButton,
  Stack,
  Message,
  Sub,
  Line,
  Segment,
  Tap,
  Chip,
  useColors,
  Field,
} from '../ui';
import { Plans, Entries } from './common';
import {
  pendingDays,
  plansOn,
  reminderLabel,
  monthCells,
  shiftMonth,
  calendarDateValue,
  shortDay,
} from '../schedule';

function DateControl({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (d: string) => void;
}) {
  const c = useColors();
  return (
    <Row gap={4} style={{ justifyContent: 'space-between' }}>
      <Tap
        label={label === '个月' ? '上个月' : '前一天'}
        onPress={() => onChange(label === '个月' ? shiftMonth(value, -1) : addDays(value, -1))}
        disabled={value <= '1000-01-01'}
        style={{ alignItems: 'center' }}
      >
        <ChevronLeft size={23} color={c.accent} strokeWidth={1.6} />
      </Tap>
      <Txt weight="600" size={18} center>
        {label === '个月'
          ? value.slice(0, 4) + ' 年 ' + Number(value.slice(5, 7)) + ' 月'
          : value.slice(0, 4) + ' 年 ' + shortDay(value)}
      </Txt>
      <Tap
        label={label === '个月' ? '下个月' : '后一天'}
        onPress={() => onChange(label === '个月' ? shiftMonth(value, 1) : addDays(value, 1))}
        disabled={value >= '9999-12-31'}
        style={{ alignItems: 'center' }}
      >
        <ChevronRight size={23} color={c.accent} strokeWidth={1.6} />
      </Tap>
    </Row>
  );
}
export function MonthGrid({
  date,
  select,
  plain = false,
}: {
  date: string;
  select: (day: string) => void;
  plain?: boolean;
}) {
  const { seed, state, today } = useApp();
  const c = useColors();
  const cells = monthCells(date);
  const marked = plain ? null : pendingDays(state.tasks);
  const review = useRegistration(!plain);
  return (
    <Panel flat>
      <DateControl label="个月" value={date} onChange={select} />
      <Row gap={0} style={{ paddingVertical: 7 }}>
        {[...'一二三四五六日'].map((day) => (
          <View key={day} style={{ flex: 1 }}>
            <Txt center size={13} tone="muted">
              {day}
            </Txt>
          </View>
        ))}
      </Row>
      {Array.from({ length: cells.length / 7 }, (_, r) => (
        <Row key={r} gap={0}>
          {cells.slice(r * 7, r * 7 + 7).map((day, i) => {
            if (!day) return <View key={i} style={{ flex: 1 }} />;
            const own = marked?.has(day);
            const published =
              !plain &&
              (seed.deadlines.some((d) => d.deadlineDate === day) ||
                (review.verified && today >= registration.publishedOn && day === registration.day));
            const active = date === day;
            const boundary =
              !plain &&
              (Object.values(winter).some((d) => d === day) ||
                seed.calendar.breaks.some((b) => b.from === day) ||
                seed.calendar.windows.some((t) => t.week1Monday === day));
            const labels = [
              day,
              day === today ? '今天' : '',
              own ? '个人待办' : '',
              published ? '公开事项' : '',
              boundary ? '校历节点' : '',
            ].filter(Boolean);
            return (
              <Tap
                key={day}
                label={labels.join('，')}
                testID={'day-' + day}
                selected={active}
                onPress={() => select(day)}
                style={{ flex: 1, alignItems: 'center', minWidth: 0, minHeight: 48 }}
              >
                <Stack gap={2} style={{ alignItems: 'center' }}>
                  <View
                    style={{
                      minWidth: 34,
                      minHeight: 34,
                      borderRadius: 24,
                      backgroundColor: active ? c.accent : day === today ? c.soft : 'transparent',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Txt
                      size={16}
                      tone={active ? 'selected' : day === today ? 'accent' : 'ink'}
                      weight={active || day === today ? '600' : '400'}
                    >
                      {Number(day.slice(8))}
                    </Txt>
                  </View>
                  <Row gap={3} style={{ height: 5 }}>
                    {[own && c.accent, published && c.warm, boundary && c.teal].map((color, i) =>
                      color ? (
                        <View
                          key={i}
                          style={{ width: 5, height: 5, borderRadius: 4, backgroundColor: color }}
                        />
                      ) : null,
                    )}
                  </Row>
                </Stack>
              </Tap>
            );
          })}
        </Row>
      ))}
      {!plain && (
        <Row wrap gap={16} style={{ justifyContent: 'center', paddingVertical: 13 }}>
          {(
            [
              ['个人计划', c.accent],
              ['公开事项', c.warm],
              ['校历节点', c.teal],
            ] as const
          ).map(([text, color]) => (
            <Row key={text} gap={5}>
              <View style={{ backgroundColor: color, width: 6, height: 6, borderRadius: 4 }} />
              <Txt size={13} tone="muted">
                {text}
              </Txt>
            </Row>
          ))}
        </Row>
      )}
    </Panel>
  );
}
function Academic({ date }: { date: string }) {
  const { seed, state } = useApp();
  const nav = useNav();
  const c = useColors();
  const [example, setExample] = useState<Campus>(state.profile.campus);
  const [expand, setExpand] = useState(false);
  useEffect(() => setExample(state.profile.campus), [state.profile.campus]);
  const period = period7(seed, example);
  const cal = calendarAt(seed, date);
  const narrow = useSingleColumn();
  const source = seed.calendar.sourceId;
  return (
    <Stack gap={9}>
      <Panel flat>
        <Item
          icon={CalendarDays}
          iconTone="accent"
          title={cal.label}
          label={cal.label + '，' + date + ' · 校历原文'}
          description={date + (narrow ? '\n校历原文' : ' 周' + '一二三四五六日'[mondayIndex(date)])}
          detail={
            narrow ? undefined : (
              <Txt size={13} tone="accent">
                校历原文
              </Txt>
            )
          }
          onPress={() => nav.push('Entry', { entry: 'source:' + source })}
        />
        <Line inset={64} />
        <Tap
          label="学期与第 7 节示例"
          onPress={() => setExpand(!expand)}
          style={{ paddingHorizontal: 18, paddingVertical: 13 }}
        >
          <Row gap={11}>
            <Glyph icon={Clock3} />
            <Stack gap={2} style={{ flex: 1 }}>
              <Txt weight="600">学期与第 7 节示例</Txt>
              <Sub>查看各校区的节次时间</Sub>
            </Stack>
            {expand ? (
              <ChevronDown color={c.chevron} size={16} />
            ) : (
              <ChevronRight color={c.chevron} size={16} />
            )}
          </Row>
        </Tap>
        {expand && (
          <Stack gap={11} style={{ paddingHorizontal: 15, paddingBottom: 15 }}>
            {period ? (
              <Txt weight="600">
                {seed.campusLabels[example]}第 7 节　{period[0]} – {period[1]}
              </Txt>
            ) : (
              <Sub warn>请选择校区查看示例，未选时不推断时间。</Sub>
            )}
            <Row wrap>
              {(['lingshui', 'kaifaqu', 'panjin', 'unknown'] as const).map((k) => (
                <Chip
                  key={k}
                  label={seed.campusLabels[k]}
                  active={example === k}
                  onPress={() => setExample(k)}
                />
              ))}
            </Row>
            <Row wrap>
              {seed.calendar.windows.map((w) => (
                <Button
                  key={w.term}
                  kind={w.term === cal.term ? 'soft' : 'border'}
                  label={'第' + ('一二三'[w.term - 1] || w.term) + '学期'}
                  onPress={() =>
                    nav.navigate('Tabs', { screen: 'Calendar', params: { day: w.week1Monday } })
                  }
                />
              ))}
            </Row>
            <Sub>
              以下只演示 {seed.calendar.academicYear} 学年第 7
              节，不推算其他节次或个人课表。切换示例不会修改偏好。
            </Sub>
          </Stack>
        )}
      </Panel>
    </Stack>
  );
}
type ViewMode = '全部' | '月历' | '单日';
export function Calendar() {
  const { today, seed, state } = useApp();
  const colors = useColors();
  const nav = useNav();
  const route =
    useRoute<RouteProp<{ Calendar: { day?: string; showAll?: boolean } | undefined }, 'Calendar'>>();
  const [selection, setSelection] = useState<string | null>(null);
  const [mode, setMode] = useState<ViewMode>('全部');
  const [go, setGo] = useState(false);
  const [input, setInput] = useState('');
  const date = selection || today;
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  useEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
    if (route.params?.day && isDate(route.params.day)) {
      setSelection(route.params.day);
      setMode('单日');
      setGo(false);
    } else if (route.params?.showAll) {
      setMode('全部');
      setSelection(null);
      setGo(false);
    }
  }, [route.params]);
  const all = mode === '全部';
  const current = all ? today : date;
  const tasks = plansOn(state.tasks, all ? undefined : date);
  const deadlines = seed.deadlines
    .filter((d) => (all ? d.deadlineDate >= today : d.deadlineDate === date))
    .sort((a, b) => a.deadlineDate.localeCompare(b.deadlineDate));
  const ids = Array.from(new Set(deadlines.map((d) => d.sourceId)));
  const review = useRegistration();
  const publicReview =
    review.verified &&
    today >= registration.publishedOn &&
    (all ? review.now < registration.deadline : date === registration.day);
  const termStart = seed.calendar.windows.find((t) => t.week1Monday === current);
  const pause = seed.calendar.breaks.find((t) => t.from === current);
  const holiday = holidayDay(current);
  return (
    <Page
      root
      testID="calendar-scroll"
      scrollRef={scrollRef}
      banner={
        <CampusHeader
          scene="calendar"
          title="日历"
          subtitle={calendarAt(seed, current).label}
          action={
            <ToolbarButton
              inline
              label="新建计划"
              caption="新建"
              icon={Plus}
              onPress={() => nav.push('Editor', { date: all ? undefined : date })}
            />
          }
          control={
            <Segment<ViewMode>
              items={['全部', '月历', '单日']}
              value={mode}
              onChange={(m) => {
                setMode(m);
                setGo(false);
              }}
            />
          }
        />
      }
    >
      {!all && (
        <Stack gap={9}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Button
              label="跳转日期"
              kind="link"
              onPress={() => {
                setGo(!go);
                setInput(date);
              }}
            />
            <Button
              label="回到今天"
              kind="link"
              onPress={() => {
                setSelection(null);
                setGo(false);
              }}
            />
          </Row>
          {go && (
            <Panel>
              <Field
                label="选择日期"
                style={{ backgroundColor: colors.tint }}
                keyboardType="number-pad"
                value={input}
                placeholder="YYYY-MM-DD"
                maxLength={10}
                onChangeText={(v) => setInput(calendarDateValue(v))}
              />
              <Button
                label="跳转"
                disabled={!isDate(input)}
                onPress={() => {
                  setSelection(input);
                  setGo(false);
                }}
              />
            </Panel>
          )}
          {mode === '月历' ? (
            <MonthGrid date={date} select={setSelection} />
          ) : (
            <Panel flat>
              <DateControl label="一天" value={date} onChange={setSelection} />
            </Panel>
          )}
        </Stack>
      )}
      {holiday && <StudentDates focus={holiday} view="calendar" />}
      <Academic date={current} />
      {termStart ? (
        <Message>{termStart.week1Monday} 为该学期第 1 周的周一，个人安排请按自己的课表核对。</Message>
      ) : pause ? (
        <Message>
          {pause.name} · {pause.from} 至 {pause.through}
        </Message>
      ) : null}
      <Section
        title={all ? '个人计划' : shortDay(date) + '的计划'}
        accessory={
          tasks.length ? (
            <Txt size={13} tone="accent">
              {tasks.filter((t) => !t.done).length} 项待办
            </Txt>
          ) : null
        }
      >
        {tasks.length ? (
          <Stack gap={7}>
            <Plans tasks={tasks} />
            {[
              ...new Set(
                tasks
                  .filter(
                    (t) =>
                      !t.done &&
                      t.remindAt !== null &&
                      ['denied', 'failed', 'unavailable'].includes(t.reminderStatus),
                  )
                  .map(reminderLabel),
              ),
            ].map((m) => (
              <Sub key={m} warn>
                {m}
              </Sub>
            ))}
          </Stack>
        ) : (
          <Panel>
            <Sub>{all ? '尚无个人计划。可以留空日期，之后再安排。' : '这天还没有个人安排。'}</Sub>
            <Button
              kind="soft"
              label={all ? '写一项待办' : '添加当天计划'}
              onPress={() => nav.push('Editor', { date: all ? undefined : date })}
            />
          </Panel>
        )}
      </Section>
      <Section title={all ? '近期公开事项' : '当天公开事项'}>
        {(!!ids.length || !publicReview) && (
          <Entries
            calendar
            day={all ? undefined : date}
            entries={ids.map((s) => 'source:' + s)}
            empty="本地资料未收录这一天的公开事项。"
          />
        )}
        {publicReview && (
          <Panel flat>
            <Item
              testID="calendar-programming"
              title={registration.title}
              description={'报名截止 ' + registration.deadlineLabel + ' · ' + review.scope}
              onPress={() => nav.push('CampusRaces', { only: [registration.eventId] })}
            />
          </Panel>
        )}
      </Section>
      {all && <Sub>日期和周次按北京时间计算。过期通知仍可通过全局搜索或对应日期查看。</Sub>}
    </Page>
  );
}
