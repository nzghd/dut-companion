import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { AppState, View, type ScrollView } from 'react-native';
import { useApp, type Routes } from '../../runtime';
import { useRoute, type RouteProp } from '@react-navigation/native';
import { courses } from './courses';
import { Button, Line, Page, Panel, Row, Stack, Sub, Tag, Tap, Txt, useColors } from '../../ui';
import { letters } from './calculus';
import { banks, begin, choose, clockLabel, finish, result, tick, type Attempt } from './session';

export function MockPage() {
  const { clock, mock } = useApp();
  const { course } = useRoute<RouteProp<Routes, 'TimedMock'>>().params;
  const { title, tag, summary } = courses[course];
  const bank = banks[course];
  const c = useColors();
  const [paper, render] = useState<Attempt | null>(() => {
    const previous = mock.current[course];
    return previous ? tick(previous, clock.now()) : null;
  });
  const [time, setTime] = useState(() => clock.now());
  const [confirm, ask] = useState(false);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const done = paper?.finished !== undefined;
  const live = !!paper && !done;
  function update(next: Attempt | null) {
    if (next) mock.current[course] = next;
    else delete mock.current[course];
    render(next);
    ask(false);
    setTime(clock.now());
  }
  function top() {
    scroll.current?.scrollTo({ y: 0, animated: false });
  }
  function start(retry?: Attempt) {
    update(begin(clock.now(), retry, course));
    top();
  }
  useEffect(() => {
    if (!live) {
      // Re-entering a paper after its deadline must show the same frozen answers.
      if (paper && paper.started === mock.current[course]?.started) mock.current[course] = paper;
      return;
    }
    function sync() {
      const now = clock.now();
      const attempt = mock.current[course];
      if (!attempt) return;
      if (now >= attempt.deadline) {
        const closed = finish(attempt, now);
        mock.current[course] = closed;
        render(closed);
        ask(false);
        top();
      }
      setTime(now);
    }
    sync();
    const id = setInterval(sync, 1000);
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') sync();
    });
    return () => {
      clearInterval(id);
      sub.remove();
    };
  }, [live, clock, mock, course, paper?.started]);
  if (!paper)
    return (
      <Page
        title={title}
        footer={<Button label="开始计时" testID="mock-start" onPress={() => start()} />}
      >
        <Panel>
          <Row wrap>
            <Tag kind="blue">离线原创</Tag>
            <Tag>{tag}</Tag>
          </Row>
          <Txt size={24} weight="700">
            20 分钟，做完 10 道单选题
          </Txt>
          <Sub>{summary}练习由大工同行编写，与校方历年真题、考试范围和计分标准无关。</Sub>
          <Line />
          <Txt weight="600">先独立作答，再看解析</Txt>
          <Sub>
            每题 10 分，可跳题和改答。交卷后显示答案与思路，未作答计入错题。可以换一道同知识点的题再练。
          </Sub>
          <Sub>
            离开页面仍计时，时间到自动交卷。在本次应用会话内可返回继续，关闭应用、刷新网页或清除个人资料会丢失进度。作答只在内存中保留。
          </Sub>
        </Panel>
      </Page>
    );
  const { ids, position, answers, deadline, started, finished, form } = paper;
  const id = ids[position],
    pair = bank[id],
    item = pair[form];
  const picked = answers[id];
  const answered = Object.keys(answers).length;
  const score = done ? result(paper) : undefined;
  const later = ids.findIndex((value, i) => i > position && answers[value] === undefined);
  const nextUnanswered = later >= 0 ? later : ids.findIndex((value) => answers[value] === undefined);
  function move(index: number) {
    update(tick({ ...paper!, position: index }, clock.now()));
    top();
  }
  function submit() {
    update(finish(paper!, clock.now()));
    top();
  }
  return (
    <Page
      title={done ? '练习复盘' : title}
      scrollRef={scroll}
      right={
        live ? (
          <Txt
            testID="mock-clock"
            tone={deadline - time < 60000 ? 'warm' : 'accent'}
            weight="700"
            size={16}
          >
            {clockLabel(Math.min(deadline - started, deadline - time))}
          </Txt>
        ) : undefined
      }
      footer={
        score ? (
          <Row>
            <Button grow kind="soft" label="再做整卷" onPress={() => start()} />
            <Button
              grow
              label={score.missed.length ? '错题换练 · ' + score.missed.length : '换一组题'}
              onPress={() => start(paper)}
            />
          </Row>
        ) : confirm ? (
          <Stack gap={6}>
            <Sub>还有 {ids.length - answered} 题未答。交卷后不能改答。</Sub>
            <Row>
              <Button kind="soft" grow label="继续答题" onPress={() => ask(false)} />
              <Button grow label="确认交卷" testID="mock-confirm" onPress={submit} />
            </Row>
          </Stack>
        ) : (
          <Row>
            <Button
              kind="border"
              grow
              label="上一题"
              disabled={position === 0}
              onPress={() => move(position - 1)}
            />
            {position + 1 < ids.length ? (
              <Button grow label="下一题" onPress={() => move(position + 1)} />
            ) : nextUnanswered >= 0 && nextUnanswered !== position ? (
              <Button grow label="回到未答" onPress={() => move(nextUnanswered)} />
            ) : null}
            <Button
              label="交卷"
              testID="mock-submit"
              kind={answered === ids.length ? 'primary' : 'soft'}
              grow
              onPress={() => ask(true)}
            />
          </Row>
        )
      }
    >
      {score && (
        <Panel testID="mock-score">
          <Row wrap>
            <Tag kind="blue">{finished === deadline ? '时间到 · 已交卷' : '已交卷'}</Tag>
            <Sub>用时 {clockLabel(finished! - started)}</Sub>
          </Row>
          <Txt size={24} weight="700">
            {score.score} 分 · 答对 {score.correct} / {ids.length}
          </Txt>
          <Sub>本轮按百分制折算，未答 {ids.length - answered} 题。点下方题号核对解法。</Sub>
          {score.missed.length > 0 ? (
            <Sub warn>再练一下　{score.missed.map((i) => bank[i].topic).join('、')}</Sub>
          ) : (
            <Sub>本轮全对。换组题试试，不借助刚才的解法。</Sub>
          )}
        </Panel>
      )}
      <Stack gap={7}>
        <Row wrap style={{ justifyContent: 'space-between' }}>
          <Txt weight="600">
            {position + 1} / {ids.length}　{pair.topic}
          </Txt>
          <Sub>{done ? '查看解析' : '已答 ' + answered + ' 题'}</Sub>
        </Row>
        <Row wrap gap={6}>
          {ids.map((value, i) => {
            const responded = answers[value] !== undefined;
            const label = !responded
              ? '未答'
              : score
                ? score.missed.includes(value)
                  ? '答错'
                  : '答对'
                : '已答';
            const mark = score
              ? responded
                ? label === '答错'
                  ? '×'
                  : '✓'
                : '–'
              : responded
                ? '·'
                : '';
            return (
              <Tap
                key={value}
                testID={'mock-index-' + (i + 1)}
                selected={i === position}
                label={'第 ' + (i + 1) + ' 题，' + label}
                onPress={() => move(i)}
                style={{
                  minWidth: 44,
                  minHeight: 44,
                  justifyContent: 'center',
                  alignItems: 'center',
                  paddingHorizontal: 5,
                  borderRadius: 12,
                  backgroundColor: i === position ? c.accent : responded ? c.soft : c.paper,
                }}
              >
                <Txt
                  weight="600"
                  size={14}
                  tone={
                    i === position
                      ? 'selected'
                      : score?.missed.includes(value)
                        ? 'warm'
                        : responded
                          ? 'accent'
                          : 'muted'
                  }
                >
                  {i + 1}
                  {mark}
                </Txt>
              </Tap>
            );
          })}
        </Row>
      </Stack>
      <Panel>
        <Txt size={18} weight="600" selectable testID="mock-question">
          {item.prompt}
        </Txt>
        {item.options.map((opt, i) => {
          const selected = picked === i;
          return (
            <Tap
              label={letters[i] + '，' + opt}
              testID={'mock-choice-' + letters[i]}
              key={letters[i]}
              disabled={done}
              selected={selected}
              onPress={() => update(choose(paper, i, clock.now()))}
              style={{
                borderRadius: 14,
                borderWidth: 1,
                borderColor: selected ? c.accent : c.line,
                backgroundColor: selected ? c.soft : c.paper,
                padding: 13,
              }}
            >
              <Row gap={12}>
                <Txt weight="700" tone={selected ? 'accent' : 'muted'}>
                  {letters[i]}
                </Txt>
                <Txt style={{ flex: 1 }}>{opt}</Txt>
                {selected && (
                  <Txt tone="accent" size={13}>
                    已选
                  </Txt>
                )}
              </Row>
            </Tap>
          );
        })}
        {score && (
          <Stack gap={8}>
            <Line />
            <Txt weight="700" tone={score.missed.includes(id) ? 'warm' : 'teal'} testID="mock-answer">
              我的选择　{picked === undefined ? '未答' : letters[picked]}　·　正确答案 {item.answer}
            </Txt>
            <Txt selectable>{item.why}</Txt>
            {ids.length > 1 && (
              <Button
                label={position + 1 === ids.length ? '回到第一题' : '查看下一题解析'}
                kind="soft"
                onPress={() => move((position + 1) % ids.length)}
              />
            )}
          </Stack>
        )}
      </Panel>
      {score && (
        <View>
          <Button label="清除本次作答" kind="link" onPress={() => update(null)} />
        </View>
      )}
    </Page>
  );
}
