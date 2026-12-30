import { useAffairs, liveAffairs } from '../campus/useAffairs';
import { booking, type CampusAffair } from '@dut/content/src/notices/affairs';
import { PolicyEvidence } from '../competitions/Detail';
import React, { useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import ExternalLink from 'lucide-react-native/icons/external-link';
import Copy from 'lucide-react-native/icons/copy';
import Plus from 'lucide-react-native/icons/plus';
import Check from 'lucide-react-native/icons/check';
import LinkIcon from 'lucide-react-native/icons/link';
import CalendarCheck from 'lucide-react-native/icons/calendar-check';
import {
  applicability,
  beijingDate,
  deadlinesFor,
  deadlineFor,
  browserMode,
  type Source,
  type Deadline,
} from '@dut/domain';
import { useApp, useNav } from '../runtime';
import { launcher } from '../platform/browse';
import {
  Page,
  Favorite,
  Panel,
  Section,
  Line,
  Stack,
  Row,
  Sub,
  Txt,
  Button,
  Message,
  Tag,
  useColors,
} from '../ui';
import { Entries, SourceBadge } from './common';

function Action({
  source,
  deadline,
  event,
}: {
  source: Source;
  deadline: Deadline;
  event?: CampusAffair;
}) {
  const { state, commit, today, clock, notify, seed } = useApp();
  const nav = useNav();
  const existing = state.tasks.find((t) => t.sourceId === source.id && t.actionId === deadline.id);
  const scope = applicability(source, state.profile, today, deadline);
  const allowed = scope.eligible && (!event || event.canPlan);
  async function add() {
    if (existing || !allowed) return;
    const latest =
      event && liveAffairs(seed, state.profile, clock.now()).find((e) => e.eventId === event.eventId);
    const step = latest?.steps.find((s) => s.id === deadline.id);
    if (event && (!latest?.canPlan || !step)) {
      notify(latest?.scope || '事项已变更，请先核对原文');
      return;
    }
    const now = applicability(source, state.profile, beijingDate(clock.now()), deadline);
    if (!now.eligible) {
      notify(now.label);
      return;
    }
    await commit(
      {
        type: 'add',
        task: {
          title: deadline.title,
          date: deadline.deadlineDate,
          ...(latest && step
            ? booking(latest, step)
            : {
                origin: 'source:' + source.id,
                sourceId: source.id,
                sourceTitle: source.title,
                actionId: deadline.id,
                sourceDate: deadline.deadlineDate,
              }),
        },
      },
      '已加入个人计划，办理请看原文',
    );
  }
  return (
    <Stack gap={8} testID={'action-' + deadline.id}>
      <Row wrap>
        <Txt weight="600" style={{ flexGrow: 1 }}>
          {deadline.title}
        </Txt>
        <Txt size={14} tone={scope.expired ? 'warm' : 'muted'}>
          {deadline.deadlineDate} {event?.state === 'unverified' ? '原记录' : '截止'}
        </Txt>
      </Row>
      {existing ? (
        <Button
          label={existing.done ? '已完成 · 查看计划' : '已加入 · 查看计划'}
          kind="soft"
          icon={Check}
          onPress={() => nav.push('Editor', { taskId: existing.id })}
          a11y={'查看计划，' + deadline.title}
        />
      ) : (
        <Button
          disabled={!allowed}
          kind={allowed ? 'soft' : 'border'}
          label={
            allowed ? '加入计划' : scope.expired ? '已归档，不能加入截止日' : '当前范围不可直接加入'
          }
          icon={allowed ? Plus : undefined}
          a11y={'加入计划，' + deadline.title}
          testID={'add-' + deadline.id}
          onPress={() => void add()}
        />
      )}
      {event?.state !== 'unverified' && deadline.deadlineDate === today ? (
        <Sub warn>今日截止，具体时间见原文</Sub>
      ) : null}
    </Stack>
  );
}
export function SourcePage({ source: s }: { source: Source }) {
  const { state, seed, today, notify } = useApp();
  const nav = useNav();
  const c = useColors();
  const ref = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const position = useRef(0);
  const entry = 'source:' + s.id;
  const deadlines = deadlinesFor(seed, s.id);
  const earliest = deadlineFor(seed, s.id, today);
  const scope = applicability(s, state.profile, today, earliest);
  const { events } = useAffairs(deadlines.length > 0);
  const event = events.find((e) => e.eventId === s.id);
  const unverified = event?.state === 'unverified';
  const available = event
    ? event.canPlan
    : deadlines.some((d) => applicability(s, state.profile, today, d).eligible);
  const missing = deadlines.some(
    (d) =>
      applicability(s, state.profile, today, d).eligible &&
      !state.tasks.some((t) => t.sourceId === s.id && t.actionId === d.id),
  );
  const external = browserMode(s) === 'systemBrowser';
  const [webMessage, setWebMessage] = useState('');
  const host = new URL(s.url).hostname;
  async function browse(force = false) {
    const m = await launcher.open(s, force);
    setWebMessage(m);
    notify(m);
  }
  function review() {
    const old = state.tasks.find(
      (t) =>
        !t.actionId &&
        (t.origin === entry || (s.category === 'policy' && t.origin === 'notice:' + s.url.slice(8))),
    );
    if (old) {
      nav.push('Editor', { taskId: old.id });
      return;
    }
    nav.push('Editor', { title: '复核 · ' + s.title, origin: entry });
  }
  function plan() {
    if (!available) {
      review();
      return;
    }
    if (!missing) {
      nav.popTo('Tabs', { screen: 'Calendar', params: { showAll: true } });
      return;
    }
    ref.current?.scrollTo({ y: Math.max(0, position.current - 10), animated: true });
  }
  return (
    <Page
      scrollRef={ref}
      title={s.category === 'notice' ? '通知详情' : s.kind === 'community' ? '社区资料' : '来源详情'}
      right={<Favorite entry={entry} />}
      footer={
        <Row>
          <Button
            grow
            kind="border"
            icon={ExternalLink}
            label="查看原文"
            onPress={() => void browse()}
          />
          <Button
            grow
            icon={available && !missing ? CalendarCheck : Plus}
            label={available ? (missing ? '加入计划' : '查看计划') : '个人复核'}
            onPress={plan}
          />
        </Row>
      }
    >
      <Stack gap={9}>
        <Row wrap>
          <SourceBadge source={s} />
          {s.historicalExample || scope.expired ? <Tag kind="warn">历史资料</Tag> : null}
          {s.eventYear && <Tag kind="blue">{s.eventYear} 年赛事</Tag>}
          {s.admissionYear && <Tag kind="blue">{s.admissionYear} 招生年度</Tag>}
          {s.cohort && <Tag kind="blue">{s.cohort} 级入学</Tag>}
        </Row>
        <Txt size={24} weight="700" heading selectable>
          {s.title}
        </Txt>
        <Txt weight="500" size={15}>
          {s.publisher}
        </Txt>
        <Row wrap gap={14} style={{ rowGap: 2 }}>
          {s.publishedOn && <Sub>发布于 {s.publishedOn}</Sub>}
          <Sub>核对日期 {s.checkedAt}</Sub>
        </Row>
      </Stack>
      <Panel>
        <Stack gap={5}>
          <Txt weight="600">适用范围</Txt>
          <Txt>{s.scopeNote}</Txt>
        </Stack>
        {(deadlines.length > 0 ||
          s.historicalExample ||
          s.facultyScope ||
          s.cohort ||
          s.campuses ||
          s.separateNotice) && (
          <Message warn={unverified || !scope.eligible}>
            {unverified ? event.scope + '。已有计划保持不变。' : scope.label}
          </Message>
        )}
        {scope.code === 'unknown' && s.campuses && (
          <Button label="确认校区" kind="link" onPress={() => nav.push('Profile')} />
        )}
        <Line />
        <Stack gap={5}>
          <Txt size={14} tone="muted" weight="600">
            编辑摘要
          </Txt>
          <Txt selectable>{s.note}</Txt>
        </Stack>
        {s.id === 'recommend23' && (
          <Message warn>本院推荐与目标院校接收分开核对。不能据此计算本人综合成绩、排名或资格。</Message>
        )}
        {s.id === 'receive27' && (
          <Message>这是目标院校接收端的历史示例，推荐资格请看本院文件。</Message>
        )}
      </Panel>
      {deadlines.length > 0 && (
        <View
          onLayout={(event) => {
            position.current = event.nativeEvent.layout.y;
          }}
          style={{ gap: 10 }}
        >
          <Row>
            <Txt size={18} weight="700" heading>
              可选事项
            </Txt>
            <Tag kind="muted">{unverified ? '原记录 · 待复核' : '只公布日期'}</Tag>
          </Row>

          <Sub>办理请看原文，勾选只记录本人进度。提醒时间由你在计划里选择。</Sub>
          <Panel>
            {deadlines.map((d, i) => (
              <React.Fragment key={d.id}>
                {i > 0 && <Line />}
                <Action source={s} deadline={d} event={event} />
              </React.Fragment>
            ))}
          </Panel>
          {!available && <Sub warn>可另建不带官方截止日期的个人复核计划，已有安排会保留。</Sub>}
        </View>
      )}
      {s.eventYear && s.id !== 'competitions' && <Entries entries={['source:competitions']} />}
      {s.id === 'recommend23' && (
        <Entries entries={['source:faculty', 'source:graduate', 'source:receive27']} />
      )}
      {s.id === 'receive27' && <Entries entries={['source:graduate', 'guide:recommend']} />}
      {s.id === 'noteexpress' && (
        <Section title="引用练习">
          <Panel>
            <Txt>
              从一篇论文中记录作者、题名、发表年份和 DOI，导入后逐项核对，再与本院格式要求对照。
            </Txt>
            <Button
              label="安排检查引用格式"
              kind="soft"
              onPress={() => nav.push('Editor', { origin: entry, title: '检查引用格式' })}
            />
          </Panel>
        </Section>
      )}
      {s.id === 'idut' && <Entries entries={['source:portal']} />}
      {s.id === 'mcm27' && <PolicyEvidence contest="mcm27" />}
      <Section title="原文与访问方式">
        <Panel>
          <Row>
            <LinkIcon size={18} color={c.accent} />
            <Txt weight="600" size={15} selectable>
              {host}
            </Txt>
          </Row>
          <Sub selectable>{s.url}</Sub>
          <Sub>
            {external
              ? '通过系统浏览器访问，在原站自行登录或办理。'
              : '原文需要联网。登录、缴费或受限页面请改用系统浏览器。'}
          </Sub>
          {s.evidence === 'officialReference' && (
            <Message>仅根据校方目录收录，未验证登录后的功能。</Message>
          )}
          {s.referenceUrl && <Sub selectable>入口出处 {s.referenceUrl}</Sub>}
          <Button
            label="用系统浏览器打开"
            kind="soft"
            icon={ExternalLink}
            onPress={() => void browse(true)}
          />
          <Button
            label="复制原始公开链接"
            kind="border"
            icon={Copy}
            onPress={async () => notify(await launcher.copyLink(s))}
          />
          {webMessage ? <Message warn>{webMessage}</Message> : null}
        </Panel>
      </Section>
      <Button label="反馈此条目的问题" kind="link" onPress={() => nav.push('Correct', { entry })} />
    </Page>
  );
}
