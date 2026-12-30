import React, { useEffect, useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import SlidersHorizontal from 'lucide-react-native/icons/sliders-horizontal';
import Bookmark from 'lucide-react-native/icons/bookmark';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import ExternalLink from 'lucide-react-native/icons/external-link';
import Check from 'lucide-react-native/icons/check';
import { byHost, topics, type Area } from '@dut/content/src/notices/sources';
import {
  filter,
  noticeMatch,
  initialFilters,
  modes,
  mark,
  marked,
  stats,
  statusName,
  storyKey,
  toggle,
  type Filters,
  type Notice,
} from '@dut/content/src/notices/model';
import {
  dateLabel,
  focusFilter,
  important,
  metadata,
  noticeDay,
  planFor,
  watchSummary,
  linkLabel,
  stale,
} from '@dut/content/src/notices/actions';
import { useNav, useApp, type Routes } from '../runtime';
import {
  activeDue,
  isRegistration,
  registration,
  verifiedRegistration,
} from '@dut/content/src/notices/registration';
import { useRegistration } from '../competitions/useRegistration';
import { useSchoolTime } from '../competitions/useSchoolTime';
import {
  Button,
  Chip,
  Field,
  Item,
  Line,
  Message,
  Page,
  Panel,
  Row,
  SearchBox,
  Section,
  Stack,
  Sub,
  Tag,
  Tap,
  ToolbarButton,
  Txt,
  useColors,
  useListQuery,
  useSingleColumn,
} from '../ui';
import { matchNotice, sync, updatePrefs, useNotices } from './store';
import { visit } from './open';
import { StudentDates } from '../campus/StudentDates';
import { requestedCampus, studentIntent } from '../campus/help';
import { SearchHelp } from '../campus/SearchHelp';
import { holidayQuery, leaveScope, preferLeave } from '../campus/dates';

const areas: Area[] = ['全校', '凌水', '开发区', '盘锦'];
const batch = 15;
export function Notices({ route }: NativeStackScreenProps<Routes, 'Notices'>) {
  const { today, state, clock } = useApp(),
    nav = useNav(),
    c = useColors(),
    small = useSingleColumn();
  const { query, setQuery, scrollRef } = useListQuery(route.params?.query ?? '');
  const { items, prefs, feed, step, message } = useNotices();
  const [f, set] = useState<Filters>(() => ({
    ...initialFilters(),
    mode: route.params?.savedOnly ? '已收藏' : '最新',
  }));
  const [pick, picking] = useState(false),
    [source, findSource] = useState('');
  const [student, prioritize] = useState(true);
  const [limit, more] = useState(batch);
  const chosen = !!(f.area || f.host || f.grade || f.major);
  const selection = [
    f.area === '全校' ? '校级部门' : f.area,
    byHost.get(f.host),
    f.grade && f.grade + '级',
    f.major,
  ]
    .filter(Boolean)
    .join(' · ');
  const summary = useMemo(() => stats(feed), [feed]);
  const now = useSchoolTime();
  const following = useMemo(() => watchSummary(items, prefs, today, now), [items, prefs, today, now]);
  const preferred = f.mode === '最新' && !chosen && !query.trim() && !f.topic;
  const [titlesOnly, setTitlesOnly] = useState(false);
  const related = useMemo(
    () =>
      focusFilter(filter(items, { ...f, q: query }, prefs, today, now), preferred && student, prefs),
    [items, prefs, today, now, query, f, preferred, student],
  );
  const direct = useMemo(
    () => (query.trim() ? related.filter((n) => noticeMatch(n, query) === 'title') : related),
    [query, related],
  );
  const matches = titlesOnly ? direct : related;
  const holiday =
    f.mode === '最新' && !f.topic && !f.major && !f.grade && matches.some(leaveScope)
      ? holidayQuery(query, today)
      : null;
  const list = holiday
    ? preferLeave(matches, requestedCampus(query + f.area, state.profile.campus))
    : matches;
  useEffect(() => setTitlesOnly(false), [query, f]);
  useEffect(() => {
    void sync('auto', state.profile.faculty);
  }, [state.profile.faculty]);
  useEffect(() => {
    more(batch);
  }, [f, student, query]);
  const openSettings = () => nav.push('NoticeSettings');
  const intent = f.mode === '最新' ? studentIntent(query) : undefined;
  const offerSource = !!intent && !list.length;
  const patch = (change: Partial<Filters>) => set((prev) => ({ ...prev, ...change }));
  function clear() {
    set(initialFilters());
    findSource('');
    setQuery('');
    picking(false);
    prioritize(true);
  }
  const candidates = Array.from(byHost)
    .filter(([k, name]) => name.includes(source.trim()) || k.includes(source.trim().toLowerCase()))
    .sort(([k], [l]) => Number(prefs.follows.includes(l)) - Number(prefs.follows.includes(k)))
    .slice(0, source.trim() ? 15 : 5);
  const status = stale(feed, clock.now());
  return (
    <Page
      title="校园通知"
      scrollRef={scrollRef}
      right={
        <ToolbarButton
          label="筛选通知"
          caption={small ? undefined : '筛选'}
          testID="notices-filter"
          icon={SlidersHorizontal}
          selected={pick || chosen}
          onPress={() => picking(!pick)}
        />
      }
      banner={
        <Stack
          gap={9}
          style={{
            marginHorizontal: -16,
            paddingHorizontal: 16,
            backgroundColor: c.paper,
            paddingTop: 12,
          }}
        >
          <SearchBox
            value={query}
            onChange={setQuery}
            label="搜索校园通知"
            placeholder={small ? '搜标题、学院或部门' : '搜索标题、学院或部门'}
          />
          <Row gap={0} style={{ justifyContent: 'space-between' }}>
            {modes.map((mode) => (
              <Tap
                label={mode}
                selected={mode === f.mode}
                key={mode}
                testID={'notice-mode-' + mode}
                onPress={() => patch({ mode })}
                style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center', minWidth: 42 }}
              >
                <Txt
                  size={small ? 13 : 15}
                  weight={mode === f.mode ? '700' : '500'}
                  tone={mode === f.mode ? 'accent' : 'muted'}
                >
                  {mode}
                </Txt>
                {mode === f.mode && (
                  <View
                    style={{
                      position: 'absolute',
                      bottom: 0,
                      width: 25,
                      height: 3,
                      backgroundColor: c.accent,
                      borderRadius: 3,
                    }}
                  />
                )}
              </Tap>
            ))}
          </Row>
        </Stack>
      }
    >
      <Stack gap={8}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <Row gap={7}>
            <Chip label="全部主题" active={!f.topic} onPress={() => patch({ topic: '' })} />
            {topics.map((t) => (
              <Chip
                key={t}
                label={t}
                active={f.topic === t}
                onPress={() => patch({ topic: f.topic === t ? '' : t })}
              />
            ))}
          </Row>
        </ScrollView>
        {pick && (
          <Panel>
            <Txt weight="600">来源范围</Txt>
            <Row wrap gap={6}>
              {areas.map((a) => (
                <Chip
                  key={a}
                  active={a === f.area}
                  label={a === '全校' ? '校级部门' : a}
                  onPress={() => patch({ area: f.area === a ? '' : a })}
                />
              ))}
            </Row>
            <Field
              value={source}
              onChangeText={findSource}
              label="发布单位"
              placeholder="按学院或部门名称查找"
            />
            {f.host && (
              <Button
                kind="soft"
                label={'取消选择 · ' + byHost.get(f.host)}
                onPress={() => patch({ host: '' })}
              />
            )}
            <Row wrap gap={6}>
              {candidates.map(([h, name]) => (
                <Chip
                  key={h}
                  label={name}
                  active={f.host === h}
                  onPress={() => {
                    patch({ host: f.host === h ? '' : h });
                    findSource('');
                  }}
                />
              ))}
            </Row>
            {!candidates.length && <Sub>没有匹配的发布单位，试试更短的名称。</Sub>}
            <Field
              label="入学年级"
              value={f.grade}
              placeholder="例如 2024"
              keyboardType="number-pad"
              maxLength={4}
              onChangeText={(v) => patch({ grade: v.replace(/\D/g, '') })}
            />
            {!!state.profile.cohort && (
              <Button
                kind="link"
                label={'使用我的年级 · ' + state.profile.cohort + ' 级'}
                onPress={() => patch({ grade: String(state.profile.cohort) })}
              />
            )}
            <Field
              label="专业关键词"
              value={f.major}
              placeholder="例如 人工智能"
              maxLength={32}
              onChangeText={(v) => patch({ major: v })}
            />
            <Sub>
              按标题和来源匹配。校区指信息来源，具体适用范围请看原文。年级仅匹配标题写明的“某某级”。
            </Sub>
            {offerSource && <Sub>近期索引没有匹配的通知，仍可查校方公开页面。</Sub>}
            <Row>
              <Button label="重置" kind="border" grow onPress={clear} />
              <Button
                label={offerSource ? '查看校方入口' : '查看 ' + list.length + ' 条'}
                grow
                onPress={() => picking(false)}
              />
            </Row>
          </Panel>
        )}
        {!!selection && !pick && (
          <Tap label="清除来源筛选" onPress={() => patch({ host: '', area: '', grade: '', major: '' })}>
            <Txt size={14} tone="accent">
              {selection}　×
            </Txt>
          </Tap>
        )}
        <Row gap={8} style={{ justifyContent: 'space-between' }}>
          <Stack style={{ flex: 1 }} gap={3}>
            <Txt size={17} weight="700" heading testID="notice-count">
              {(preferred && student ? '学生相关' : f.mode === '最新' ? '通知' : '') +
                (f.mode !== '最新' ? f.mode : '')}{' '}
              · {list.length}
            </Txt>
            <Txt size={12} tone="muted">
              {summary.units} 个站点 · {noticeDay(summary.latest)} 索引
            </Txt>
          </Stack>
          <Button testID="notice-settings" label="来源与更新" kind="link" onPress={openSettings} />
        </Row>
        {!!step && (
          <Sub>
            正在更新公开栏目　{step.count} / {step.total}
          </Sub>
        )}
        {status && <Sub warn>部分来源未能更新或超过 7 天，打开原站可核对最新内容。</Sub>}
        {!!message && !step && <Sub>{message}</Sub>}
        {preferred && (
          <Row wrap gap={4} style={{ justifyContent: 'space-between' }}>
            <Tap
              label={student ? '查看全部通知' : '优先看学生相关'}
              onPress={() => prioritize(!student)}
            >
              <Txt tone="accent" size={13}>
                {student
                  ? '查看全部 ' + items.filter((x) => !x.archived).length + ' 条'
                  : '优先看学生相关'}
              </Txt>
            </Tap>
            {following.unread > 0 && (
              <Tap label="查看关注动态" onPress={() => patch({ mode: '关注' })}>
                <Txt size={13} tone="teal">
                  关注中 {following.unread} 条未读
                  {following.urgent ? ' · ' + following.urgent + ' 条重点' : ''}
                </Txt>
              </Tap>
            )}
          </Row>
        )}
        {f.mode === '快截止' && (
          <Sub>仅列出今天至 7 天后能识别到明确截止日的通知。活动开场时间请另查原文。</Sub>
        )}
        {direct.length < related.length && (
          <Row wrap gap={7}>
            <Chip
              label={'全部相关 ' + related.length}
              active={!titlesOnly}
              onPress={() => setTitlesOnly(false)}
            />
            <Chip
              label={'仅标题 ' + direct.length}
              active={titlesOnly}
              onPress={() => setTitlesOnly(true)}
            />
          </Row>
        )}
      </Stack>
      {holiday && (
        <StudentDates focus={holiday} view="board" panjin={f.host === 'panjin' || f.area === '盘锦'} />
      )}
      {intent && !pick && (
        <SearchHelp
          key={query + f.area + f.host}
          query={query}
          host={f.host}
          area={f.area}
          intent={intent}
          onQuery={setQuery}
        />
      )}
      {list.length > 0 ? (
        <Panel flat>
          {list.slice(0, limit).map((n, i) => (
            <React.Fragment key={n.key}>
              {!!i && <Line inset={16} />}
              <NoticeRow n={n} index={i} query={query} now={now} />
            </React.Fragment>
          ))}
        </Panel>
      ) : offerSource ? (
        !pick && <Button kind="link" label="查看最新通知" onPress={clear} />
      ) : (
        <Panel>
          <Txt size={17} weight="600">
            {f.mode === '关注' && !prefs.follows.length && !prefs.topics.length
              ? '还没有关注的来源或主题'
              : f.mode === '已收藏' && !prefs.saved.length
                ? '还没有收藏通知'
                : '当前条件下没有通知'}
          </Txt>
          <Sub>
            {f.mode === '关注'
              ? '关注院系或主题，集中查看你关心的消息。'
              : f.mode === '已收藏'
                ? '点开通知右上角的收藏，就能在这里找到它。'
                : '近期公开索引可能未覆盖该项，请减少关键词或到校方原站查阅。'}
          </Sub>
          {f.mode === '快截止' && studentIntent(query) === 'lecture' && (
            <Button label="按开讲时间找讲座" kind="soft" onPress={() => patch({ mode: '最新' })} />
          )}
          <Button
            label={f.mode === '关注' ? '管理关注' : '查看最新通知'}
            kind="soft"
            onPress={f.mode === '关注' ? openSettings : clear}
          />
        </Panel>
      )}
      {list.length > limit && (
        <Button
          kind="soft"
          label={'查看更多 · 还剩 ' + (list.length - limit) + ' 条'}
          onPress={() => more((n) => n + batch)}
        />
      )}
      <Sub>收录校方近期公开列表。班级定向消息仍在学院平台查看，登录后内容请到相应原站查阅。</Sub>
    </Page>
  );
}

function NoticeRow({ n, index, query, now }: { n: Notice; index: number; query: string; now: number }) {
  const { today } = useApp(),
    nav = useNav(),
    c = useColors(),
    { prefs } = useNotices();
  const read = marked(n, prefs.read),
    saved = marked(n, prefs.saved);
  const soon = activeDue(n, today, now);
  const reason = noticeMatch(n, query);
  const matchLabel = reason === 'source' ? '来源匹配 · ' : reason === 'topic' ? '主题相关 · ' : '';
  return (
    <Tap
      label={(read ? '已读，' : '未读，') + n.title + '，' + matchLabel + metadata(n)}
      testID={'notice-result-' + index}
      onPress={() => nav.push('NoticeDetail', { id: n.key })}
      style={{ paddingVertical: 15, paddingHorizontal: 16 }}
    >
      <Stack gap={7}>
        <Row gap={7}>
          {!read && (
            <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: c.accent }} />
          )}
          <Txt size={12} tone={read ? 'muted' : 'accent'} weight="500" style={{ flex: 1 }}>
            {metadata(n)}
          </Txt>
          {saved && <Bookmark size={14} fill={c.accent} color={c.accent} />}
          <Txt size={12} tone="muted">
            {dateLabel(n.date, today)}
          </Txt>
        </Row>
        <Row>
          <Txt
            size={16}
            tone={read ? 'muted' : 'ink'}
            style={{ flex: 1 }}
            weight={read ? '400' : '600'}
          >
            {n.title}
          </Txt>
          <ChevronRight size={16} color={c.chevron} />
        </Row>
        <Row gap={8} wrap>
          <Txt size={12} tone={read ? 'muted' : 'teal'}>
            {matchLabel}
            {n.topic}
          </Txt>
          {isRegistration(n) ? (
            <Txt size={12} tone={soon ? 'warm' : 'muted'}>
              {!verifiedRegistration(n)
                ? '报名日期待复核'
                : soon
                  ? dateLabel(registration.day, today) + ' ' + registration.time + ' 截止'
                  : '报名已截止'}
            </Txt>
          ) : soon ? (
            <Txt size={12} tone="warm">
              {dateLabel(n.due!, today)} 截止待核对
            </Txt>
          ) : important(n, today, now) && !n.due ? (
            <Txt size={12} tone="warm">
              重点关注
            </Txt>
          ) : null}
          {n.archived ? (
            <Txt size={12} tone="warm">
              收藏留存
            </Txt>
          ) : (
            n.refs.some((r) => r.state !== 'ok') && (
              <Txt size={12} tone="warm">
                上次记录
              </Txt>
            )
          )}
        </Row>
      </Stack>
    </Tap>
  );
}

export function NoticeDetail({ route }: NativeStackScreenProps<Routes, 'NoticeDetail'>) {
  const { today, notify, state, seed } = useApp(),
    nav = useNav(),
    small = useSingleColumn();
  const { prefs, feed } = useNotices();
  const n = matchNotice(route.params.id);
  const school = !!n && isRegistration(n);
  const review = useRegistration(school);
  useEffect(() => {
    if (n && !marked(n, prefs.read)) updatePrefs(mark(prefs, n, 'read', true));
  }, [n, prefs]);
  if (!n)
    return (
      <Page title="通知详情">
        <Message warn>当前索引已不包含这条通知。已有计划仍保留记录。</Message>
        <Button kind="soft" label="查找原站" onPress={() => nav.push('NoticeSettings')} />
      </Page>
    );
  const stored = marked(n, prefs.saved);
  const scope = leaveScope(n);
  const entry = seed.sources.find(
    (s) =>
      s.kind === 'official' &&
      n.refs.some((r) => r.row.url === s.url) &&
      seed.deadlines.some((d) => d.sourceId === s.id),
  );
  const existing = school
    ? review.existing
    : state.tasks.find((t) => n.refs.some((r) => t.origin === 'notice:' + storyKey(r.row.url)));
  const first = n.refs[0];
  const past = school ? review.status === 'closed' : n.due && n.due < today;
  const showContest = () => nav.push('CampusRaces', { only: [registration.eventId] });
  const watch = prefs.topics.includes(n.topic);
  function go() {
    if (!n) return;
    if (existing) {
      nav.push('Editor', { taskId: existing.id });
      return;
    }
    if (school) {
      if (review.status === 'candidate') review.openReview();
      else showContest();
      return;
    }
    if (entry) {
      nav.push('Entry', { entry: 'source:' + entry.id });
      return;
    }
    nav.push('Editor', planFor(n, today));
  }
  return (
    <Page
      title="通知详情"
      right={
        <ToolbarButton
          icon={Bookmark}
          label={stored ? '取消收藏通知' : '收藏通知'}
          caption={small ? undefined : stored ? '已收藏' : '收藏'}
          selected={stored}
          testID="notice-star"
          onPress={() => {
            if (updatePrefs(mark(prefs, n, 'saved', !stored)))
              notify(stored ? '已取消收藏' : '已加入通知收藏');
          }}
        />
      }
      footer={
        <Row gap={9}>
          <Button
            label="查看原文"
            kind="soft"
            testID="notice-original"
            grow
            onPress={() => void visit(first.row.url, notify, first.source.id)}
          />
          <Button
            label={
              existing
                ? '查看计划'
                : school
                  ? review.status === 'candidate'
                    ? '安排复核'
                    : '查看校赛'
                  : entry
                    ? '核对并加入'
                    : '加入计划'
            }
            testID="notice-plan"
            grow
            onPress={go}
          />
        </Row>
      }
    >
      <Stack gap={10} style={{ paddingHorizontal: 3 }}>
        <Row wrap>
          <Tag>校方来源</Tag>
          <Tag kind="blue">{n.topic}</Tag>
          {past && !school ? <Tag kind="warn">日期已过</Tag> : null}
        </Row>
        <Txt weight="700" size={22} heading selectable testID="notice-heading">
          {n.title}
        </Txt>
        <Sub>
          {metadata(n)}　
          {n.date ? (n.refs.length > 1 ? '最近发布 ' : '发布于 ') + n.date : '发布日期待核实'}
        </Sub>
      </Stack>
      {school ? (
        <Panel flat>
          <Item
            title={review.verified ? '报名截止 ' + registration.deadlineLabel : '校赛报名信息待核实'}
            description={review.scope}
            onPress={showContest}
          />
        </Panel>
      ) : scope ? (
        <StudentDates focus="undergrad" view="detail" panjin={scope === 'panjin'} />
      ) : entry ? (
        <Panel flat>
          <Item
            title="已核对的校方事项"
            description="查看适用校区、各项截止日和现有计划"
            onPress={() => nav.push('Entry', { entry: 'source:' + entry.id })}
          />
        </Panel>
      ) : (
        <Panel>
          <Txt weight="600" size={16}>
            {n.multiple ? '来源日期不一致' : n.due ? '候选截止日　' + n.due : '请在原文核对时间'}
          </Txt>
          <Sub warn={!!past || n.multiple}>
            {n.multiple
              ? '不同来源的截止日期不一致，创建计划时会留空。'
              : past
                ? '该日期已过，只能新建个人复核计划。'
                : n.due
                  ? '日期由公开文字提取，可能只对应某个环节。加入计划前请核对具体时刻和适用范围。'
                  : '没有识别到明确截止日。可自行设定个人提醒，提醒不代表报名或办理。'}
          </Sub>
        </Panel>
      )}
      <Section title={n.refs.length === 1 ? '发布来源' : '合并来源 · ' + n.refs.length}>
        <Panel flat>
          {n.refs.map(({ source: s, row, state: condition }, i) => {
            const followed = prefs.follows.includes(s.host);
            return (
              <React.Fragment key={s.id + row.url}>
                {i > 0 && <Line inset={16} />}
                <Stack style={{ padding: 16 }} gap={9}>
                  <Row style={{ justifyContent: 'space-between' }}>
                    <Txt size={16} style={{ flex: 1 }} weight="600">
                      {s.name}
                    </Txt>
                    <Button
                      testID={'notice-follow-' + i}
                      label={followed ? '已关注' : '关注'}
                      kind="link"
                      icon={followed ? Check : undefined}
                      a11y={(followed ? '取消关注' : '关注') + s.name}
                      onPress={() => updatePrefs({ ...prefs, follows: toggle(prefs.follows, s.host) })}
                    />
                  </Row>
                  <Sub>
                    {s.section} · {row.date || '日期待核实'}
                  </Sub>
                  {n.archived ? (
                    <Sub warn>已离开近期列表，保留收藏时的标题与原文链接，请在原站核实。</Sub>
                  ) : (
                    condition !== 'ok' && (
                      <Sub warn>
                        {statusName[condition]} · 上次收录 {noticeDay(feed.channels[s.id]?.seen || '')}
                      </Sub>
                    )
                  )}
                  <Txt size={13} tone="muted" selectable>
                    {row.url}
                  </Txt>
                  <Row wrap gap={4}>
                    <Button
                      icon={ExternalLink}
                      label={linkLabel(row.url)}
                      kind="link"
                      onPress={() => void visit(row.url, notify, s.id)}
                    />
                    <Button
                      label="栏目列表"
                      kind="link"
                      onPress={() => void visit(s.url, notify, s.id)}
                    />
                  </Row>
                </Stack>
              </React.Fragment>
            );
          })}
        </Panel>
      </Section>
      <Button
        label={(watch ? '取消关注' : '关注') + '主题 · ' + n.topic}
        kind="soft"
        onPress={() =>
          updatePrefs({
            ...prefs,
            topics: watch ? prefs.topics.filter((t) => t !== n.topic) : [n.topic, ...prefs.topics],
          })
        }
      />
      <Sub>仅收录公开标题、时间与出处。原文在外部打开，附件、变更和实际办理要求以发布单位为准。</Sub>
    </Page>
  );
}
