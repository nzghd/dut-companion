import { CampusHeader } from '../CampusHeader';
import CircleCheck from 'lucide-react-native/icons/circle-check';
import React, { useRef, useState } from 'react';
import { View, ScrollView } from 'react-native';
import BookOpen from 'lucide-react-native/icons/book-open';
import Compass from 'lucide-react-native/icons/compass';
import GraduationCap from 'lucide-react-native/icons/graduation-cap';
import FilePenLine from 'lucide-react-native/icons/file-pen-line';
import Trophy from 'lucide-react-native/icons/trophy';
import MonitorDown from 'lucide-react-native/icons/monitor-down';
import Flag from 'lucide-react-native/icons/flag';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import ChevronDown from 'lucide-react-native/icons/chevron-down';
import ChevronUp from 'lucide-react-native/icons/chevron-up';
import Check from 'lucide-react-native/icons/check';
import Plus from 'lucide-react-native/icons/plus';
import ExternalLink from 'lucide-react-native/icons/external-link';
import { guideSources, type Guide } from '@dut/domain';
import { Recommendation } from '../campus/Recommendation';
import { WordCitation } from '../campus/WordCitation';
import { useApp, useNav } from '../runtime';
import { resumeStep, stepPlan } from '../guideProgress';
import {
  Favorite,
  CatalogItem,
  Panel,
  Page,
  Row,
  Stack,
  Sub,
  Line,
  Button,
  Tag,
  Tap,
  Tick,
  Txt,
  Message,
  useColors,
} from '../ui';

const kinds = {
  start: ['新生入学', Compass],
  recommend: ['保研', GraduationCap],
  exam: ['考研', Flag],
  contest: ['竞赛', Trophy],
  papers: ['科研写作', FilePenLine],
  study: ['课程学习', BookOpen],
  'software-use': ['正版软件', MonitorDown],
} as const;
// Keep the original search and detail titles while short summaries fit the guide list.
const summaries: Record<string, string> = {
  保研要分别查哪两类文件: '查推荐与接收两类文件',
  考研先核对招生年度和报考要求: '核对招生年度和报考要求',
  从找到第一篇论文到插入引用: '从第一篇论文到正确引用',
};
export function Guides() {
  const { seed, state } = useApp();
  const nav = useNav();
  const c = useColors();
  const guides = [...seed.guides].sort(
    (a, b) => Object.keys(kinds).indexOf(a.id) - Object.keys(kinds).indexOf(b.id),
  );
  const total = guides.flatMap((g) => g.steps);
  const finished = total.filter((step) => state.steps.includes(step.id)).length;
  return (
    <Page
      root
      testID="guides-scroll"
      banner={<CampusHeader scene="guides" title="成长指南" subtitle="记录自己的每一步" />}
    >
      <Panel style={{ padding: 16, gap: 12 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Txt size={15} weight="700">
            自查进度
          </Txt>
          <Txt tone="accent" size={15} weight="600" testID="progress-count">
            {finished} / {total.length} 步
          </Txt>
        </Row>
        <View
          style={{ height: 7, backgroundColor: c.field, borderRadius: 6, overflow: 'hidden' }}
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel="成长指南自查进度"
          accessibilityValue={{ min: 0, max: total.length, now: finished }}
        >
          <View
            style={{
              height: 7,
              borderRadius: 6,
              width: ((total.length ? (100 * finished) / total.length : 0) + '%') as `${number}%`,
              backgroundColor: c.accent,
            }}
          />
        </View>
      </Panel>
      <Panel flat>
        {guides.map((g, i) => {
          const [tag, Icon] = kinds[g.id as keyof typeof kinds] ?? ['指南', Compass];
          const done = g.steps.filter((s) => state.steps.includes(s.id)).length;
          const step = state.cursors[g.id] || done ? resumeStep(g, state) : undefined;
          const all = done === g.steps.length;
          return (
            <React.Fragment key={g.id}>
              {i > 0 && (
                <View style={{ marginLeft: 63, marginRight: 15 }}>
                  <Line />
                </View>
              )}
              <Tap
                label={tag + '，' + g.title + '，已完成 ' + done + ' / ' + g.steps.length}
                onPress={() => nav.push('Entry', { entry: 'guide:' + g.id })}
                testID={'guide-' + g.id}
                style={{ paddingHorizontal: 15, paddingVertical: 12, minHeight: 71, borderRadius: 16 }}
              >
                <CatalogItem
                  title={tag}
                  tone={(['accent', 'blue', 'teal', 'warm', 'accent', 'teal', 'blue'] as const)[i % 7]}
                  icon={Icon}
                  description={step && !all ? '继续 · ' + step.task : (summaries[g.title] ?? g.title)}
                  detail={
                    <Row gap={7}>
                      {all ? (
                        <CircleCheck size={16} color={c.teal} strokeWidth={1.8} />
                      ) : (
                        <Row gap={3}>
                          {g.steps.map((s) => (
                            <View
                              key={s.id}
                              style={{
                                width: 7,
                                height: 7,
                                borderRadius: 4,
                                backgroundColor: state.steps.includes(s.id) ? c.teal : c.border,
                              }}
                            />
                          ))}
                        </Row>
                      )}
                      <Txt size={13} tone={done ? 'teal' : 'muted'} weight="500">
                        {all ? '已完成' : done + ' / ' + g.steps.length}
                      </Txt>
                    </Row>
                  }
                />
              </Tap>
            </React.Fragment>
          );
        })}
      </Panel>
    </Page>
  );
}
export function GuidePage({ guide: g }: { guide: Guide }) {
  const { state, commit, seed } = useApp();
  const nav = useNav();
  const c = useColors();
  const pos = useRef<Record<string, number>>({});
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [current, setCurrent] = useState(() => resumeStep(g, state).id);
  const [kept, setKept] = useState<string[]>([]);
  const [savingPlan, setSavingPlan] = useState(false);
  const entry = 'guide:' + g.id;
  const selected = g.steps.find((s) => s.id === current) ?? g.steps[0];
  const selectedIndex = g.steps.indexOf(selected);
  const primary = guideSources(selected, state.profile)[0];
  const doneCount = g.steps.filter((s) => state.steps.includes(s.id)).length;
  const existing = stepPlan(state.tasks, g.id, selected.id);
  async function completePlan(id: string) {
    if (savingPlan) return;
    setSavingPlan(true);
    try {
      await commit({ type: 'done', id, done: true }, '已完成关联计划');
    } finally {
      setSavingPlan(false);
    }
  }
  function select(stepId: string, move = true) {
    setCurrent(stepId);
    void commit({ type: 'cursor', guideId: g.id, stepId });
    if (move)
      requestAnimationFrame(() =>
        requestAnimationFrame(() =>
          scroll.current?.scrollTo({ y: Math.max(0, (pos.current[stepId] || 0) - 12), animated: true }),
        ),
      );
  }
  async function add() {
    if (existing) {
      nav.push('Editor', { taskId: existing.id });
      return;
    }
    const source = seed.sources.find((s) => s.id === primary)!;
    await commit(
      {
        type: 'add',
        task: {
          origin: entry,
          title: selected.task,
          sourceTitle: source.title,
          sourceId: source.id,
          actionId: 'step-' + selected.id,
        },
      },
      '已加入个人计划，日期可在日历中设置',
    );
  }
  return (
    <Page
      title="成长指南"
      scrollRef={scroll}
      right={<Favorite entry={entry} />}
      footer={
        <Row>
          <Button
            grow
            icon={ExternalLink}
            label="查看原文"
            kind="border"
            onPress={() => nav.push('Entry', { entry: 'source:' + primary })}
          />
          <Button
            grow
            icon={existing ? Check : Plus}
            label={existing ? '查看计划' : '加入计划'}
            onPress={() => void add()}
          />
        </Row>
      }
    >
      <Stack gap={10}>
        <Row wrap>
          <Tag>学生经验</Tag>
          <Sub>
            个人自查 · 已完成 {doneCount} / {g.steps.length}
          </Sub>
        </Row>
        <Txt size={25} heading weight="700">
          {g.title}
        </Txt>
        <View style={{ height: 5, borderRadius: 5, backgroundColor: c.border }}>
          <View
            style={{
              width: ((100 * doneCount) / g.steps.length + '%') as `${number}%`,
              borderRadius: 5,
              backgroundColor: c.accent,
              height: 5,
            }}
          />
        </View>
        <Sub>当前第 {selectedIndex + 1} 步 · 自查仅供个人记录，关联计划需单独确认。</Sub>
      </Stack>
      {g.id === 'recommend' && <Recommendation profile={state.profile} />}
      {g.steps.map((step, i) => {
        const active = step.id === current;
        const done = state.steps.includes(step.id);
        return (
          <View
            key={step.id}
            onLayout={(e) => {
              pos.current[step.id] = e.nativeEvent.layout.y;
            }}
          >
            <Panel flat testID={'step-' + step.id}>
              <Row gap={2} style={{ paddingHorizontal: 7, paddingVertical: 6 }}>
                <Tick
                  title={step.task}
                  done={done}
                  onPress={() => {
                    setCurrent(step.id);
                    if (done) {
                      const plan = stepPlan(state.tasks, g.id, step.id);
                      if (plan) setKept((ids) => ids.filter((id) => id !== plan.id));
                    }
                    void commit({ type: 'step', stepId: step.id, guideId: g.id, done: !done });
                  }}
                />
                <Tap
                  label={'第 ' + (i + 1) + ' 步，' + step.task}
                  selected={active}
                  onPress={() => select(step.id, false)}
                  style={{ flex: 1, paddingRight: 6, paddingVertical: 9 }}
                >
                  <Row>
                    <Stack gap={2} style={{ flex: 1 }}>
                      <Txt size={13} weight="500" tone={active ? 'accent' : 'muted'}>
                        第 {i + 1} 步{done ? ' · 已完成' : ''}
                        {active ? ' · 当前' : ''}
                      </Txt>
                      <Txt size={17} weight="600">
                        {step.task}
                      </Txt>
                    </Stack>
                    {active ? (
                      <ChevronUp color={c.off} size={18} />
                    ) : (
                      <ChevronDown color={c.off} size={18} />
                    )}
                  </Row>
                </Tap>
              </Row>
              {active && (
                <Stack gap={13} style={{ paddingHorizontal: 16, paddingBottom: 15 }}>
                  <Line />
                  {done && existing && !existing.done && !kept.includes(existing.id) && (
                    <Stack gap={6}>
                      <Txt weight="600">同时完成关联计划“{existing.title}”吗？</Txt>
                      {existing.remindAt !== null && (
                        <Sub>完成计划会取消它的提醒。撤销自查不会重新开启提醒。</Sub>
                      )}
                      <Row wrap gap={6}>
                        <Button
                          kind="soft"
                          label="同时完成计划"
                          disabled={savingPlan}
                          onPress={() => void completePlan(existing.id)}
                        />
                        <Button
                          kind="link"
                          label="保留待办"
                          disabled={savingPlan}
                          onPress={() => setKept((ids) => [...ids, existing.id])}
                        />
                      </Row>
                    </Stack>
                  )}
                  {existing?.done && <Sub>关联计划已完成，可在“查看计划”中单独撤销。</Sub>}
                  <Txt>{step.hint}</Txt>
                  {step.id === 'papers-2' && <WordCitation />}
                  {step.id === 'recommend-1' && (
                    <Sub>推荐看入学年级，接收看招生年度。先找本院计分细则，拟推免名单只公布结果。</Sub>
                  )}
                  <Txt weight="600" size={15}>
                    核对出处
                  </Txt>
                  {guideSources(step, state.profile).map((sid) => {
                    const source = seed.sources.find((s) => s.id === sid)!;
                    return (
                      <Tap
                        key={sid}
                        label={'查看出处，' + source.title}
                        testID={'step-source-' + sid}
                        onPress={() => nav.push('Entry', { entry: 'source:' + sid })}
                        style={{ padding: 12, backgroundColor: c.tint, borderRadius: 12 }}
                      >
                        <Row>
                          <Stack gap={3} style={{ flex: 1 }}>
                            <Sub warn={source.historicalExample}>
                              {source.kind === 'official' ? '校方' : '社区'} · {source.publisher}
                              {source.historicalExample ? ' · 历史示例' : ''}
                            </Sub>
                            <Txt tone="accent" weight="500">
                              {source.title}
                            </Txt>
                          </Stack>
                          <ChevronRight size={17} color={c.off} />
                        </Row>
                      </Tap>
                    );
                  })}
                  {i + 1 < g.steps.length && (
                    <Button label="继续下一步" kind="soft" onPress={() => select(g.steps[i + 1].id)} />
                  )}
                </Stack>
              )}
            </Panel>
          </View>
        );
      })}
      {doneCount === g.steps.length && (
        <Message>这份指南已全部自查。需要重新核对时，点选对应步骤即可撤销。</Message>
      )}
      <Button kind="link" label="反馈这份指南的问题" onPress={() => nav.push('Correct', { entry })} />
    </Page>
  );
}
