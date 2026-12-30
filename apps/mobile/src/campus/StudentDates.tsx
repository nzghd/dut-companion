import CalendarDays from 'lucide-react-native/icons/calendar-days';
import ExternalLink from 'lucide-react-native/icons/external-link';
import { useApp, useNav } from '../runtime';
import { isReturnPlan, returnDay, returnMilestone } from '@dut/content/src/notices/academic';
import { useAffairs } from './useAffairs';
import { Button, Panel, Row, Stack, Sub, Txt } from '../ui';
import { visit } from '../notices/open';
import { academicWinter, range, schoolLeaveURL, winter, type HolidayFocus } from './dates';

const labels = {
  newYear: '元旦',
  undergrad: '本科生寒假',
  registration: '报到注册',
  classes: '开始上课',
};
const details = {
  newYear: '元旦 · ' + range(winter.newYear, winter.newYearThrough),
  undergrad: '本科生寒假 · ' + range(winter.undergrad, winter.through),
  registration: '2 月 22 日报到注册，23 日开始上课和学业安排。',
  classes: '2 月 23 日开始上课和学业安排，22 日报到注册。',
};

export function StudentDates({
  focus,
  view,
  panjin,
}: {
  focus: HolidayFocus;
  view: 'home' | 'board' | 'detail' | 'calendar';
  panjin?: boolean;
}) {
  const nav = useNav();
  const { seed, state, notify, today } = useApp();
  const { events } = useAffairs();
  const milestone = events.find((e) => e.milestone);
  const suggested = returnDay(milestone?.notice, today);
  const saved = state.tasks.find(isReturnPlan);
  const pause = academicWinter(seed);
  const full = view === 'detail';
  const showWinter = focus === 'undergrad' || full;
  const places = full ? (['newYear', 'undergrad', 'registration'] as const) : [focus];
  const campusNote = panjin || state.profile.campus === 'panjin';
  function locate(k: HolidayFocus) {
    const next = { screen: 'Calendar' as const, params: { day: winter[k] } };
    if (view === 'home') nav.navigate('Tabs', next);
    else nav.popTo('Tabs', next);
  }
  return (
    <Panel>
      <Stack gap={7}>
        <Txt size={13} weight="600" tone="teal">
          2027 · 学校放假通知
        </Txt>
        <Txt size={17} weight="700" selectable testID="leave-answer">
          {details[focus]}
        </Txt>
        {full && (
          <Txt size={15} weight="600" selectable>
            {details.newYear}
          </Txt>
        )}
        {showWinter && <Sub>研究生由导师根据培养和课题安排确定假期。</Sub>}
        {full && <Sub>{details.registration}</Sub>}
        {showWinter && pause && pause.from !== winter.undergrad && (
          <Sub warn>
            校历从 {Number(pause.from.slice(5, 7))} 月 {Number(pause.from.slice(8))}{' '}
            日标注寒假。本科生放假日期按学校专项通知列出。
          </Sub>
        )}
        {campusNote && <Sub>盘锦校区另有通知，离校和返校安排请再看校区原文。</Sub>}
        {view !== 'calendar' && (
          <Row wrap gap={8}>
            {places.map((k) => (
              <Button
                key={k}
                testID={'locate-' + k}
                kind="soft"
                icon={CalendarDays}
                label={full ? labels[k] : '在日历中查看'}
                a11y={'在日历中查看' + labels[k]}
                onPress={() => locate(k)}
              />
            ))}
          </Row>
        )}
        {focus !== 'newYear' && view !== 'detail' && (!!suggested || saved) && (
          <Button
            kind="soft"
            label={saved ? '查看返校计划' : '安排返校复核'}
            testID="plan-return"
            onPress={() =>
              nav.push(
                'Editor',
                saved
                  ? { taskId: saved.id }
                  : {
                      milestone: 'return',
                      title: returnMilestone.title,
                      origin: returnMilestone.origin,
                      date: suggested,
                    },
              )
            }
          />
        )}
        <Button
          kind="link"
          icon={ExternalLink}
          label="校方原文 · 开发区校区综合办公室转发"
          onPress={() => void visit(schoolLeaveURL, notify, 'kfqxqzhb')}
        />
      </Stack>
    </Panel>
  );
}
