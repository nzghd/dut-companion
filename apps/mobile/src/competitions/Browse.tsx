import School from 'lucide-react-native/icons/school';
import Megaphone from 'lucide-react-native/icons/megaphone';
import { useEffect, useMemo, useState } from 'react';
import { View, ScrollView } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import SlidersHorizontal from 'lucide-react-native/icons/sliders-horizontal';
import FileSearch from 'lucide-react-native/icons/file-search';
import Bookmark from 'lucide-react-native/icons/bookmark';
import ExternalLink from 'lucide-react-native/icons/external-link';
import { applicability, daysBetween, deadlineFor, search } from '@dut/domain';
import { useApp, useNav, type Routes } from '../runtime';
import {
  Page,
  Button,
  Stack,
  Panel,
  Field,
  Sub,
  Txt,
  Line,
  Section,
  Tag,
  Row,
  Item,
  ToolbarButton,
  Tap,
  SearchBox,
  Chip,
  useListQuery,
  useColors,
} from '../ui';
import { Entries } from '../screens/common';
import { launcher } from '../platform/browse';
import { activeList, type Contest, type ContestPreferences } from './model';
import {
  all,
  updated,
  sortRows,
  filterContest,
  phase,
  matchesContest,
  toggleFilter,
  sorts,
  fit,
  type Order,
  type Filter,
} from './catalogue';
import { summaryFor, visibleScope } from './policy';
import { directory, programming, programmingStatus, schoolResults, signUpEnds } from './school';
import { useSchoolTime } from './useSchoolTime';
const groups = [
  ['报名', ['报名候选', '7 天内截止', '预告', '需晋级', '时间待核', '练习评测', '已截止']],
  ['赛事条件', ['有奖金', '新手友好', '实习机会', '提供算力', '已核验', '只看收藏']],
  ['地区与形式', ['国内', '国际', '线上', '线下']],
] as const;
function Controls({
  active,
  setActive,
  order,
  setOrder,
  close,
}: {
  active: Filter[];
  setActive: (v: Filter[]) => void;
  order: Order;
  setOrder: (o: Order) => void;
  close: () => void;
}) {
  const { state, commit } = useApp();
  const prefs = state.competitions;
  const [interests, setInterests] = useState(prefs.interests);
  const [focus, setFocus] = useState(prefs.focus);
  const c = useColors();
  const [selection, setSelection] = useState(active),
    [sort, setSort] = useState(order);
  const [saving, setSaving] = useState(false);

  async function apply() {
    if (saving) return;
    setSaving(true);
    if (
      (interests !== prefs.interests || focus !== prefs.focus) &&
      !(await commit({ type: 'competitions', value: { ...prefs, interests: interests.trim(), focus } }))
    ) {
      setSaving(false);
      return;
    }
    setActive(selection);
    setOrder(sort);
    close();
  }
  return (
    <Stack gap={17}>
      {groups.map(([label, items]) => (
        <Stack key={label} gap={8}>
          <Txt size={16} weight="600">
            {label}
          </Txt>
          <Row wrap gap={7}>
            {items.map((f) => (
              <Chip
                label={f}
                key={f}
                active={selection.includes(f)}
                onPress={() => setSelection(toggleFilter(selection, f))}
              />
            ))}
          </Row>
        </Stack>
      ))}
      <Stack gap={8}>
        <Txt weight="600">排序</Txt>
        <Row wrap>
          {sorts.map((o) => (
            <Chip key={o} label={o} active={sort === o} onPress={() => setSort(o)} />
          ))}
        </Row>
      </Stack>
      <Panel>
        <Field
          label="我的兴趣（仅本机）"
          value={interests}
          maxLength={100}
          onChangeText={(v) => {
            setInterests(v);
            setSort('按偏好');
          }}
          placeholder="如 大模型、医学、计算机视觉"
          style={{ backgroundColor: c.tint }}
        />
        <Row wrap gap={6}>
          {(['均衡', '方向', '奖金', '实习', '名额'] as ContestPreferences['focus'][]).map((f) => (
            <Chip
              label={f}
              active={f === focus}
              key={f}
              onPress={() => {
                setFocus(f);
                setSort('按偏好');
              }}
            />
          ))}
        </Row>
        <Sub>
          按偏好排序先区分报名状态，再比较已知指标。均衡时四项各占 25%，选择侧重点后该项占 55%，其余各
          15%。
        </Sub>
        <Sub>
          奖金按已核的 10 万元封顶，名额比按 10%
          封顶且只用当日榜单。实习按公开权益分级，入门与算力是来源标签。
        </Sub>
      </Panel>
      <Row>
        <Button
          label="重置条件"
          kind="border"
          grow
          onPress={() => {
            setSelection([]);
            setSort('先看近期');
            setFocus('均衡');
            setInterests('');
          }}
        />
        <Button label={'应用筛选'} disabled={saving} grow onPress={() => void apply()} />
      </Row>
    </Stack>
  );
}
function ContestResult({ row, linked, order }: { row: Contest; linked: boolean; order: Order }) {
  const { state, today } = useApp();
  const c = useColors(),
    nav = useNav();
  const status = phase(row, today);
  const left = row.deadline ? daysBetween(today, row.deadline) : null;
  const soon = status === '报名候选' && left !== null && left <= 7;
  const marked = state.favorites.includes('contest:' + row.id);
  const score = order === '按偏好' ? fit(row, state.competitions, today) : null;
  const byline = [row.org || row.category, row.mode].join(' · ');
  const meta = [
    linked ? '目录关联' : null,
    row.checked ? '附核验' : null,
    row.cny ? '¥' + row.cny : null,
    row.job?.note.includes('实习') ? '实习机会' : null,
    row.compute === 'provided' ? '提供算力' : null,
    row.awarded != null ? row.awarded + ' 队获奖' : null,
    row.beginner ? '入门线索' : null,
  ].filter(Boolean);
  return (
    <Tap
      testID={'race-' + row.id}
      label={row.title + '，' + status + '，' + byline + '，' + meta.join('，')}
      onPress={() => nav.push('Entry', { entry: 'contest:' + row.id })}
      style={{ padding: 16 }}
    >
      <Stack gap={7}>
        <Row wrap gap={8} style={{ justifyContent: 'space-between' }}>
          <Tag
            kind={
              status === '报名候选' ? 'teal' : status === '已截止' ? 'muted' : soon ? 'warn' : 'blue'
            }
          >
            {status}
          </Tag>
          {row.deadline ? (
            <Txt size={13} tone={soon ? 'warm' : 'muted'}>
              {row.deadline} 截止{soon ? ' · ' + (left === 0 ? '今天' : left + ' 天后') : ''}
            </Txt>
          ) : null}
          {marked && <Bookmark size={14} fill={c.accent} color={c.accent} />}
        </Row>
        <Row gap={8}>
          <Txt size={17} weight="600" style={{ flex: 1 }}>
            {row.title}
          </Txt>
          <ChevronRight size={17} color={c.chevron} />
        </Row>
        <Txt tone="muted" size={13}>
          {[byline, ...meta.slice(0, 3)].join(' · ')}
        </Txt>
        {score && (
          <Sub>
            {score.known
              ? '偏好范围 ' + score.lower + '–' + score.upper + ' · 已知 ' + score.known + '%'
              : '偏好线索不足'}
          </Sub>
        )}
      </Stack>
    </Tap>
  );
}
export function Browse({ route }: NativeStackScreenProps<Routes, 'Competitions'>) {
  const { state, seed, today, notify } = useApp(),
    nav = useNav(),
    c = useColors();
  const { query: q, setQuery: setQ, scrollRef } = useListQuery();
  const [active, setActive] = useState<Filter[]>([]);
  const [status, setStatus] = useState('全部');
  const [order, setOrder] = useState<Order>('先看近期');
  const [options, setOptions] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [limit, setLimit] = useState(14);
  const [localOnly, setLocalOnly] = useState(false);
  const pref = state.competitions;
  const policy = activeList(pref);
  const linked = useMemo(
    () => (policy ? summaryFor(policy, pref.certificate) : null),
    [policy, pref.certificate],
  );
  useEffect(() => {
    if (route.params?.query) setQ(route.params.query);
  }, [route.params?.query, setQ]);
  useEffect(() => {
    const routed = route.params?.query;
    setLocalOnly(!!policy && !routed);
    if (policy && !routed) {
      setQ('');
      setStatus('全部');
      setActive([]);
      setOrder('先看近期');
    }
  }, [policy?.id, pref.certificate, setQ, route.params?.query, route.params?.picked]);
  useEffect(() => {
    setLimit(14);
  }, [active, q, order, status, localOnly]);
  const lookup = useMemo(
    () =>
      q.trim()
        ? new Set(
            search(seed, q)
              .filter((h) => h.type === 'source')
              .map((h) => h.id),
          )
        : null,
    [seed, q],
  );
  const campus = seed.sources
    .filter(
      (s) =>
        s.category === 'notice' &&
        s.eventYear &&
        (!lookup || lookup.has(s.id)) &&
        (!active.includes('只看收藏') || state.favorites.includes('source:' + s.id)) &&
        (!localOnly || linked?.ids.has('source:' + s.id)),
    )
    .map((s) => {
      const deadlines = seed.deadlines.filter((d) => d.sourceId === s.id);
      const group =
        s.historicalExample || (deadlines.length && deadlines.every((d) => d.deadlineDate < today))
          ? '历史通知'
          : deadlines.some((d) => applicability(s, state.profile, today, d).eligible)
            ? '可加入计划'
            : '待核对';
      const upcoming = deadlines.some(
        (d) =>
          applicability(s, state.profile, today, d).eligible && daysBetween(today, d.deadlineDate) <= 7,
      );
      return { s, group, upcoming };
    })
    .filter(
      (r) =>
        (status === '全部' || r.group === status) &&
        (!active.includes('已截止') || r.group === '历史通知') &&
        (!active.includes('报名候选') || r.group === '可加入计划') &&
        (!active.includes('7 天内截止') || r.upcoming),
    );
  const rows = useMemo(
    () =>
      sortRows(
        all.filter(
          (r) =>
            (!localOnly || linked?.ids.has('contest:' + r.id)) &&
            matchesContest(r, q) &&
            filterContest(r, active, today, state.favorites),
        ),
        order,
        today,
        pref,
      ),
    [localOnly, linked, active, order, pref, q, state.favorites, today],
  );
  const shortcuts: Filter[] = ['报名候选', '7 天内截止', '有奖金'];
  const now = useSchoolTime();
  const { matches: campusRefs, needsProfile } = schoolResults(q, {
    profile: state.profile,
    now,
    active,
    status,
    rules: localOnly ? (linked?.rows ?? []) : undefined,
  });
  const showSchool =
    active.every((f) => ['只看收藏', '报名候选', '7 天内截止', '已截止'].includes(f)) &&
    (needsProfile || !!campus.length || !!campusRefs.length || !!q || status !== '全部');
  const schoolCount = showSchool ? campus.length + campusRefs.length : 0;
  const hasSchoolNotice = schoolCount > 0 || needsProfile;
  const narrowed = localOnly || active.length > 0 || status !== '全部';
  const programmingOnly = campusRefs.length === 1 && campusRefs[0] === programming;
  function reset() {
    setExpanded(false);
    setActive([]);
    setQ('');
    setStatus('全部');
    setLocalOnly(false);
    setOrder('先看近期');
  }
  function flip() {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
    setOptions(!options);
  }
  const showRows = status === '全部';
  const selected = active.length > 0 || order !== '先看近期';
  const overview = !q && !active.length && status === '全部' && !localOnly;
  const featured = campus.find((r) => r.group === '可加入计划') ?? campus[0];
  const deadline = featured && deadlineFor(seed, featured.s.id, today);
  const when =
    deadline && deadline.deadlineDate < today
      ? deadline.deadlineDate + ' 已截止'
      : deadline
        ? Number(deadline.deadlineDate.slice(5, 7)) +
          ' 月 ' +
          Number(deadline.deadlineDate.slice(8, 10)) +
          ' 日截止'
        : '';
  const schoolRow =
    campusRefs.length > 0 ? (
      <Item
        title={q || programmingOnly ? campusRefs[0].source.title : '校内选拔与报名'}
        description={
          programmingOnly
            ? {
                closed: '报名已截止 · 查看校方原文',
                outside: '入学年级不符 · 查看校方原文',
                incomplete: '1 月 8 日 12:00 截止 · 还需确认校区或入学年级',
                candidate: '1 月 8 日 12:00 截止 · 需核对全日制本科生身份',
              }[programmingStatus(state.profile, now)]
            : q
              ? '相关校方资料 ' + campusRefs.length + ' 份'
              : (now < signUpEnds && campusRefs.includes(programming) ? '含程序设计校赛等 ' : '共 ') +
                campusRefs.length +
                ' 份校方通知'
        }
        label="校方赛事通知"
        icon={School}
        iconTone="teal"
        onPress={() =>
          nav.push('CampusRaces', {
            query: q,
            only: narrowed ? campusRefs.map((r) => r.source.id) : undefined,
          })
        }
      />
    ) : null;
  const summary =
    localOnly && !active.length && !q && rows.length > 0
      ? (['报名候选', '需晋级', '预告', '时间待核', '练习评测', '已截止'] as const)
          .map((label) => {
            const n = rows.filter((r) => phase(r, today) === label).length;
            return n ? n + ' 条' + label : '';
          })
          .filter(Boolean)
          .join(' · ')
      : '';
  const candidateTotal = all.filter((r) => phase(r, today) === '报名候选').length;
  return (
    <Page
      onBack={options ? flip : undefined}
      title={options ? '筛选与偏好' : '找比赛'}
      scrollRef={scrollRef}
      right={
        <ToolbarButton
          label={options ? '取消筛选' : '竞赛筛选'}
          icon={SlidersHorizontal}
          caption={options ? '收起' : active.length ? String(active.length) : '筛选'}
          selected={!!selected}
          onPress={flip}
        />
      }
    >
      {options ? (
        <Controls
          active={active}
          setActive={(v) => {
            setStatus('全部');
            setActive(v);
          }}
          order={order}
          setOrder={setOrder}
          close={flip}
        />
      ) : (
        <>
          <Stack gap={12}>
            <SearchBox
              label="比赛搜索"
              value={q}
              onChange={(v) => {
                setQ(v);
                setStatus('全部');
              }}
              placeholder="搜比赛、主办方、方向或赛题"
            />
            <Panel flat>
              <Tap
                label={policy ? '管理我的竞赛目录' : '按 PDF 找比赛'}
                onPress={() => nav.push('Policies')}
                style={{ padding: 15 }}
              >
                <Row gap={12}>
                  <View style={{ padding: 10, backgroundColor: c.soft, borderRadius: 13 }}>
                    <FileSearch color={c.accent} size={23} strokeWidth={1.65} />
                  </View>
                  <Stack gap={4} style={{ flex: 1 }}>
                    <Txt weight="600" size={16}>
                      {policy ? policy.label : '按 PDF 找比赛'}
                    </Txt>
                    <Sub>
                      {policy && linked
                        ? linked.distinct +
                          ' 个赛事 · ' +
                          linked.ids.size +
                          ' 条相关记录 · ' +
                          policy.purpose
                        : '导入学院推免或奖学金目录'}
                    </Sub>
                  </Stack>
                  <ChevronRight size={18} color={c.chevron} />
                </Row>
              </Tap>
              {policy && linked && (
                <>
                  <Line inset={16} />
                  <Stack style={{ paddingHorizontal: 15, paddingVertical: 10 }} gap={7}>
                    <Sub warn={visibleScope(policy, state.profile).includes('不符')}>
                      {visibleScope(policy, state.profile)}
                    </Sub>
                    <Sub>
                      {policy.rows.some((r) => r.from || r.through)
                        ? (pref.certificate ? '证书 ' + pref.certificate : '含两个证书时期') + ' · '
                        : ''}
                      按名称关联，赛道和计分请查原文
                    </Sub>
                    <Row wrap>
                      <Chip
                        active={localOnly}
                        label="只看目录关联"
                        onPress={() => setLocalOnly(true)}
                      />
                      <Chip
                        active={!localOnly}
                        label="看全部赛事"
                        onPress={() => setLocalOnly(false)}
                      />
                    </Row>
                  </Stack>
                </>
              )}
            </Panel>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 7, paddingRight: 12 }}
            >
              <Chip
                label="全部"
                active={!active.length && status === '全部'}
                onPress={() => {
                  setActive([]);
                  setStatus('全部');
                }}
              />
              {[...new Set([...active, ...shortcuts])].map((f) => (
                <Chip
                  key={f}
                  label={f}
                  active={active.includes(f)}
                  onPress={() => {
                    setActive(toggleFilter(active, f));
                    setStatus('全部');
                  }}
                />
              ))}
            </ScrollView>
          </Stack>
          {policy && localOnly && (
            <Panel flat>
              <Tap
                label="查看目录和校方参考"
                onPress={() => nav.push('CampusRaces', { directory: true, query: q })}
                style={{ paddingHorizontal: 15, paddingVertical: 13 }}
              >
                <Row>
                  <Txt style={{ flex: 1 }} tone="accent" weight="500">
                    查看目录和校方参考
                  </Txt>
                  <Sub>{linked?.rows.length} 条</Sub>
                  <ChevronRight size={16} color={c.chevron} />
                </Row>
              </Tap>
            </Panel>
          )}

          {overview && (featured || schoolRow) ? (
            <Section
              title="竞赛通知"
              action={expanded ? '收起通知' : '全部通知'}
              onPress={() => setExpanded(!expanded)}
            >
              {expanded ? (
                <Stack gap={8}>
                  <Sub>
                    {campus.length} 条通知
                    {campusRefs.length ? ' · ' + campusRefs.length + ' 份校方参考' : ''}
                  </Sub>
                  <Row wrap gap={7}>
                    {['可加入计划', '待核对', '历史通知'].map((v) => (
                      <Chip key={v} active={false} label={v} onPress={() => setStatus(v)} />
                    ))}
                  </Row>
                  {campus.length > 0 && <Entries entries={campus.map(({ s }) => 'source:' + s.id)} />}
                  {schoolRow && <Panel flat>{schoolRow}</Panel>}
                </Stack>
              ) : (
                <Panel flat>
                  {featured && (
                    <Item
                      icon={Megaphone}
                      iconTone="accent"
                      testID={'link-source:' + featured.s.id}
                      title={featured.s.title}
                      description={[
                        featured.group === '可加入计划' ? featured.s.publisher : featured.group,
                        when,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                      onPress={() => nav.push('Entry', { entry: 'source:' + featured.s.id })}
                    />
                  )}
                  {featured && schoolRow && <Line inset={64} />}
                  {schoolRow}
                </Panel>
              )}
            </Section>
          ) : (
            <>
              {showSchool && (
                <Stack gap={8}>
                  <Row wrap style={{ justifyContent: 'space-between' }}>
                    <Txt heading weight="700" size={18}>
                      竞赛通知
                    </Txt>
                    <Sub>
                      {[
                        schoolCount || !needsProfile ? schoolCount + ' 条通知' : '',
                        needsProfile ? '校赛待核对' : '',
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </Sub>
                  </Row>
                  {(!!q || status !== '全部') && (
                    <Row wrap gap={7}>
                      {['可加入计划', '待核对', '历史通知'].map((v) => (
                        <Chip
                          label={v}
                          key={v}
                          active={status === v}
                          onPress={() => setStatus(status === v ? '全部' : v)}
                        />
                      ))}
                    </Row>
                  )}
                  {(campus.length > 0 || !hasSchoolNotice) && (
                    <Entries
                      entries={campus.map(({ s }) => 'source:' + s.id)}
                      query={q}
                      empty="暂无匹配通知，试试清除筛选或查看校方专栏。"
                    />
                  )}
                  {localOnly && campus.length > 0 && (
                    <Sub>校内通知与主赛事名称关联。报名以校区要求为准。</Sub>
                  )}
                </Stack>
              )}
              {showSchool && schoolRow && <Panel flat>{schoolRow}</Panel>}
              {needsProfile && (
                <Panel flat>
                  <Item
                    title={programming.source.title}
                    description="1 月 8 日 12:00 截止 · 还需确认校区或入学年级"
                    label="待核对的校赛"
                    icon={School}
                    iconTone="teal"
                    onPress={() => nav.push('CampusRaces', { query: q, only: [programming.source.id] })}
                  />
                  <Line inset={16} />
                  <Row wrap style={{ paddingHorizontal: 16, paddingVertical: 8 }}>
                    <Sub>暂不计入报名候选</Sub>
                    <Button kind="link" label="补充校园偏好" onPress={() => nav.push('Profile')} />
                  </Row>
                </Panel>
              )}
            </>
          )}
          <Stack gap={7}>
            <Row wrap style={{ justifyContent: 'space-between' }}>
              {showRows && hasSchoolNotice && !rows.length ? (
                <Sub>{schoolCount ? '已匹配校方通知，暂无其他赛题' : '暂无其他匹配的赛题'}</Sub>
              ) : (
                <Txt heading weight="700" size={18}>
                  {showRows ? '赛事库 · ' + rows.length : '校内通知筛选'}
                </Txt>
              )}
              {overview && !selected ? (
                <Button kind="link" label={order} onPress={flip} />
              ) : (
                <Button kind="link" label="清除筛选" onPress={reset} />
              )}
            </Row>
            {showRows && (!hasSchoolNotice || !!rows.length) && (
              <Sub>
                {updated} 索引 ·{' '}
                {active.length || q || localOnly ? order : '全库 ' + candidateTotal + ' 条报名候选'}
              </Sub>
            )}
            {showRows && !!summary && <Sub>{summary}</Sub>}
            {showRows && rows.length > 0 ? (
              <Stack gap={12} style={{ marginTop: 6 }}>
                {rows.slice(0, limit).map((r) => (
                  <Panel flat key={r.id}>
                    <ContestResult
                      row={r}
                      order={order}
                      linked={!!linked?.ids.has('contest:' + r.id)}
                    />
                  </Panel>
                ))}
              </Stack>
            ) : null}
            {showRows && !rows.length && !hasSchoolNotice && (
              <Panel>
                <Txt weight="600">未找到匹配的赛题</Txt>
                <Sub>
                  {localOnly
                    ? '可能是名称不同，或收录的赛季已结束。可以查看原目录或放宽条件。'
                    : '可试试更短的赛事名，或到校方专栏查找。'}
                </Sub>
                {localOnly ? (
                  <Button label="查看原目录" kind="soft" onPress={() => nav.push('Policies')} />
                ) : null}
              </Panel>
            )}
            {showRows && rows.length > limit && (
              <Button
                label={'加载更多（还剩 ' + (rows.length - limit) + ' 条）'}
                kind="soft"
                onPress={() => setLimit(limit + 18)}
              />
            )}
          </Stack>
          <Section title="校方目录与准备">
            <Panel>
              <Txt weight="600">{directory.title}</Txt>
              <Sub>供学院参考。推免、奖学金请分别查本院、本专业、对应入学年级的认定文件。</Sub>
              <Button
                label="查看校级建议目录"
                icon={ExternalLink}
                kind="soft"
                onPress={() => void launcher.open(directory, true).then(notify)}
              />
            </Panel>
            <Entries entries={['source:competitions', 'guide:contest']} />
          </Section>
          <Sub>
            赛事索引参考 AI Contest Hub · 加速科学（Accelerated Science）·
            算法空间站。学院目录由你在本机选择。
          </Sub>
        </>
      )}
    </Page>
  );
}
