import React from 'react';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import { addDays } from '@dut/domain';
import { stepProgress, type CampusAffair } from '@dut/content/src/notices/affairs';
import { exam, exchange, modeling, registration } from '@dut/content/src/notices/editions';
import { useApp } from '../runtime';
import { Line, Panel, Tap, Row, Stack, Txt, useColors, useSingleColumn } from '../ui';
import { useOpenAffair } from './useAffairs';

function rowId(event: CampusAffair, home: boolean) {
  if (event.eventId === modeling.eventId) return home ? 'recommend' : 'link-source:' + event.eventId;
  const code = event.eventId === registration.eventId ? 'programming' : event.eventId;
  return (home ? 'recommend-' : 'calendar-') + code;
}

export function nextStepText(event: CampusAffair, tasks: Parameters<typeof stepProgress>[1]) {
  const { added, remaining } = stepProgress(event, tasks);
  if (!event.canPlan) return event.scope;
  if (!remaining.length) return added.length === 1 ? '已加入计划，查看安排' : '两项均已加入计划';
  if (event.eventId === modeling.eventId)
    return added.length ? '还可安排' + remaining[0].title.split(' · ').pop() : '报名与缴费分两步';
  if (event.eventId === exam.eventId) return '提交报名后 24 小时内缴费';
  if (event.eventId === exchange.eventId) return '核对项目报名与校内申请';
  return '请确认全日制本科生身份';
}

// Public dates stay in the right calendar day, even when students reschedule their plan.
export function AffairRows({ events, home = false }: { events: CampusAffair[]; home?: boolean }) {
  const { state, today } = useApp();
  const c = useColors();
  const open = useOpenAffair();
  const narrow = useSingleColumn();
  // Keep the full public title in the day view, including when text wraps at large font sizes.
  const compact = home && narrow;
  if (!events.length) return null;
  return (
    <Panel flat>
      {events.map((event, i) => {
        const step = event.steps[0];
        const day = step.due,
          time = step.time;
        const urgent = event.state === 'active' && (day === today || day === addDays(today, 1));
        const tint = urgent ? c.warmBg : c.soft;
        const when = day === today ? '今天' : day === addDays(today, 1) ? '明天' : '';
        const details =
          (compact && event.eventId === exam.eventId ? '主校区考点 · ' : '') +
          nextStepText(event, state.tasks);
        const deadline =
          event.state === 'unverified'
            ? '原日期待复核'
            : event.state === 'closed'
              ? '已截止'
              : event.state === 'upcoming'
                ? '尚未开放'
                : (time ? [when, time, '截止'].filter(Boolean).join(' ') : when + '截止') +
                  (!time && day === today ? '，时刻见原文' : '');
        const note = [deadline === '截止' ? '' : deadline, details === deadline ? '' : details]
          .filter(Boolean)
          .join(' · ');
        const short =
          event.eventId === modeling.eventId
            ? '2027 年美赛报名'
            : event.eventId === registration.eventId
              ? '程序设计校赛'
              : event.eventId === exam.eventId
                ? '计算机等级考试'
                : event.eventId === exchange.eventId
                  ? '牛津暑期课程'
                  : event.title;
        return (
          <React.Fragment key={event.eventId}>
            {i > 0 && <Line inset={78} />}
            <Tap
              testID={rowId(event, home)}
              onPress={() => open(event)}
              label={event.title + '，' + day + '，' + note}
              style={{ paddingHorizontal: 15, paddingVertical: 14, borderRadius: 16 }}
            >
              <Row gap={13}>
                <Stack
                  gap={1}
                  style={{
                    backgroundColor: tint,
                    borderRadius: 12,
                    minWidth: 50,
                    minHeight: 58,
                    padding: 6,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Txt size={12} weight="600" tone={urgent ? 'warm' : 'softInk'}>
                    {Number(day.slice(5, 7))} 月
                  </Txt>
                  <Txt size={22} weight="700" tone={urgent ? 'warm' : 'softInk'}>
                    {Number(day.slice(8))}
                  </Txt>
                </Stack>
                <Stack gap={5} style={{ flex: 1 }}>
                  <Txt size={16} weight="600" testID={home && i === 0 ? 'upcoming-title' : undefined}>
                    {compact ? short : event.title}
                  </Txt>
                  <Txt size={13} tone={event.state === 'unverified' ? 'warm' : 'muted'}>
                    {note}
                  </Txt>
                </Stack>
                <ChevronRight size={17} color={c.chevron} />
              </Row>
            </Tap>
          </React.Fragment>
        );
      })}
    </Panel>
  );
}
