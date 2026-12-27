import React, { useMemo, useState } from 'react';
import { Image, View } from 'react-native';
import ChevronDown from 'lucide-react-native/icons/chevron-down';
import ChevronUp from 'lucide-react-native/icons/chevron-up';
import Plus from 'lucide-react-native/icons/plus';
import CalendarDays from 'lucide-react-native/icons/calendar-days';
import Bell from 'lucide-react-native/icons/bell';
import GraduationCap from 'lucide-react-native/icons/graduation-cap';
import Landmark from 'lucide-react-native/icons/landmark';
import LibraryBig from 'lucide-react-native/icons/library-big';
import Trophy from 'lucide-react-native/icons/trophy';
import Compass from 'lucide-react-native/icons/compass';
import BookOpen from 'lucide-react-native/icons/book-open';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import {
  calendarAt,
  addDays,
  applicability,
  nextAction,
  mondayIndex,
  search,
  type SearchHit,
} from '@dut/domain';
import { useApp, useNav } from '../runtime';
import {
  Button,
  Chip,
  Item,
  Line,
  Message,
  Panel,
  Page,
  Row,
  SearchBox,
  useListQuery,
  Section,
  Stack,
  Sub,
  Tap,
  Txt,
  useColors,
  useSingleColumn,
} from '../ui';
import { Entries, sortTasks, PlanRow } from './common';

const labels = { course: '课程资料', guide: '成长指南', source: '通知与入口' };
export function Results({ query, reset }: { query: string; reset: () => void }) {
  const { seed, state, today } = useApp();
  const nav = useNav();
  const [filter, setFilter] = useState('全部');
  const [limit, setLimit] = useState(10);
  React.useEffect(() => setLimit(10), [query, filter]);
  const hits = useMemo(() => search(seed, query), [seed, query]);
  const shown = hits.filter((h) => {
    if (filter === '全部') return true;
    if (filter === '已收藏') return state.favorites.includes(h.type + ':' + h.id);
    if (h.type !== 'source') return false;
    const s = seed.sources.find((s) => s.id === h.id)!;
    const ds = seed.deadlines.filter((d) => d.sourceId === h.id);
    if (filter === '历史通知')
      return s.historicalExample || (ds.length > 0 && ds.every((d) => d.deadlineDate < today));
    return ds.some((d) => applicability(s, state.profile, today, d).eligible);
  });
  const groups = new Map<SearchHit['type'], string[]>();
  const reasons = new Map<string, string>();
  for (const h of shown.slice(0, limit)) {
    if (h.reason) reasons.set(h.type + ':' + h.id, h.reason);
    if (!groups.has(h.type)) groups.set(h.type, []);
    groups.get(h.type)!.push(h.type + ':' + h.id);
  }
  return (
    <Stack gap={14}>
      <Row wrap gap={6}>
        {['全部', '可加入计划', '历史通知', '已收藏'].map((f) => (
          <Chip label={f} active={filter === f} key={f} onPress={() => setFilter(f)} />
        ))}
      </Row>
      <Sub>
        {shown.length} 条本地结果{filter === '可加入计划' ? ' · 只显示符合范围且未过期的截止事项' : ''}
      </Sub>
      {Array.from(groups.entries(), ([type, entries]) => (
        <Section title={labels[type]} key={type}>
          <Entries entries={entries} query={query} reasons={reasons} />
        </Section>
      ))}
      {shown.length > limit && (
        <Button
          label={'加载更多（还剩 ' + (shown.length - limit) + ' 条）'}
          kind="soft"
          onPress={() => setLimit((n) => n + 20)}
        />
      )}
      {!shown.length && (
        <Panel>
          <Txt weight="600">没有找到匹配内容</Txt>
          <Sub>试试课程简称，或清除筛选后再查。尚未收录的比赛可到竞赛专栏核对。</Sub>
          <Button
            kind="soft"
            label="清空搜索和筛选"
            onPress={() => {
              setFilter('全部');
              reset();
            }}
          />
          <Button
            label="查看竞赛专栏"
            kind="link"
            onPress={() => nav.push('Entry', { entry: 'source:competitions' })}
          />
        </Panel>
      )}
    </Stack>
  );
}
export function Home() {
  const { seed, state, today, warning, dark } = useApp();
  const c = useColors();
  const nav = useNav();
  const { query, setQuery, scrollRef } = useListQuery();
  const [weekOpen, setWeekOpen] = useState(false);
  const [selection, setSelection] = useState<string | null>(null);
  const { profile, tasks, recent } = state;
  const term = calendarAt(seed, today);
  const campus = profile.campus === 'unknown' ? '选择校区' : seed.campusLabels[profile.campus] + '校区';
  const [year, m, d] = today.split('-');
  const next = tasks
    .filter((t) => !t.done && t.date && t.date >= today && t.date <= addDays(today, 7))
    .sort(sortTasks);
  const pending = tasks.filter((t) => !t.done && (!t.date || t.date < today)).sort(sortTasks);
  const due = useMemo(() => nextAction(seed, profile, today, tasks), [seed, profile, today, tasks]);
  const quick = [
    ['校园门户', 'source:portal', Landmark],
    ['教务处', 'source:teach', GraduationCap],
    ['图书馆', 'source:library', LibraryBig],
    ['找比赛', 'contest', Trophy],
  ] as const;
  const active =
    weekOpen && selection && selection >= today && selection <= addDays(today, 6) ? selection : null;
  const selected = active ? tasks.filter((t) => t.date === active).sort(sortTasks) : next.slice(0, 4);
  const dayName = (date: string) => Number(date.slice(5, 7)) + ' 月 ' + Number(date.slice(8)) + ' 日';
  const lastGuide = recent.find((k) => k.startsWith('guide:'));
  const guide = seed.guides.find((g) => g.id === lastGuide?.slice(6));
  const guideCount = guide?.steps.filter((step) => state.steps.includes(step.id)).length || 0;
  const source = due && seed.sources.find((s) => s.id === due.sourceId);
  const singleColumn = useSingleColumn();
  const campusButton = (
    <Tap
      label={'修改校区，' + campus}
      testID="campus"
      onPress={() => nav.push('Profile')}
      style={{ paddingHorizontal: 2 }}
    >
      <Row gap={2}>
        <Txt size={14} weight="600" tone="accent">
          {campus}
        </Txt>
        <ChevronDown color={c.accent} size={14} />
      </Row>
    </Tap>
  );
  return (
    <Page root testID="home-scroll" scrollRef={scrollRef}>
      <Stack gap={8}>
        <Row gap={2} style={{ minHeight: 96 }}>
          <Stack gap={1} style={{ flex: 1 }}>
            <Row gap={5} wrap>
              <Txt size={28} weight="700" heading>
                大工同行
              </Txt>
              {!singleColumn && campusButton}
            </Row>
            <Txt size={14} tone="muted" testID="today">
              {year} 年 {+m} 月 {+d} 日 周{'一二三四五六日'[mondayIndex(today)]}
            </Txt>
            <Txt size={14} weight="600" tone="accent">
              {term.label}
            </Txt>
          </Stack>
          <Stack
            gap={0}
            style={{ width: singleColumn ? '31%' : '39%', maxWidth: 184, alignItems: 'center' }}
          >
            {singleColumn && campusButton}
            <Image
              testID="coast-art"
              accessible={false}
              source={
                dark ? require('../../assets/bay-dark.png') : require('../../assets/bay-light.png')
              }
              resizeMode="contain"
              style={{ height: singleColumn ? 62 : 92, width: '100%' }}
            />
          </Stack>
        </Row>
        <SearchBox value={query} onChange={setQuery} />
      </Stack>
      {warning ? <Message warn>{warning}</Message> : null}
      {query.trim() ? (
        <Results query={query} reset={() => setQuery('')} />
      ) : (
        <>
          <Stack gap={3}>
            <Row style={{ justifyContent: 'space-between', paddingLeft: 2 }}>
              <Txt weight="700" size={18} heading>
                {active ? dayName(active) + '的安排' : '近期安排'}
              </Txt>
              <Tap
                label="新建计划"
                onPress={() => nav.push('Editor', { date: active || undefined })}
                style={{ paddingHorizontal: 4 }}
              >
                <Row gap={3}>
                  <Plus size={17} color={c.accent} strokeWidth={2.1} />
                  <Txt size={15} tone="accent" weight="600">
                    新建
                  </Txt>
                </Row>
              </Tap>
            </Row>
            <Panel flat>
              {weekOpen && (
                <>
                  <Row
                    gap={0}
                    style={{
                      paddingVertical: 14,
                      paddingHorizontal: 3,
                      justifyContent: 'space-between',
                    }}
                  >
                    {Array.from({ length: 7 }, (_, i) => {
                      const date = addDays(today, i);
                      const isSelected = date === (active || today);
                      const has = tasks.some((t) => t.date === date && !t.done);
                      const dot = seed.deadlines.some(
                        (d) =>
                          d.deadlineDate === date &&
                          applicability(
                            seed.sources.find((s) => s.id === d.sourceId)!,
                            profile,
                            today,
                            d,
                          ).eligible,
                      );
                      return (
                        <Tap
                          key={date}
                          label={
                            dayName(date) + (has ? '，有个人待办' : '') + (dot ? '，有公开事项' : '')
                          }
                          selected={isSelected}
                          onPress={() => setSelection(active === date ? null : date)}
                          style={{ flex: 1, alignItems: 'center', minWidth: 0 }}
                        >
                          <Stack style={{ alignItems: 'center' }} gap={4}>
                            <Txt size={13} tone={isSelected ? 'accent' : 'muted'} weight="500">
                              {i === 0 ? '今' : '一二三四五六日'[mondayIndex(date)]}
                            </Txt>
                            <View
                              style={{
                                minHeight: 35,
                                minWidth: 35,
                                borderRadius: 25,
                                alignItems: 'center',
                                justifyContent: 'center',
                                backgroundColor: isSelected ? c.accent : 'transparent',
                              }}
                            >
                              <Txt
                                size={17}
                                weight={isSelected ? '600' : '500'}
                                tone={isSelected ? 'selected' : 'ink'}
                              >
                                {Number(date.slice(8))}
                              </Txt>
                            </View>
                            <View
                              style={{
                                height: 5,
                                width: 5,
                                borderRadius: 4,
                                backgroundColor: has ? c.accent : dot ? c.warm : 'transparent',
                              }}
                            />
                          </Stack>
                        </Tap>
                      );
                    })}
                  </Row>

                  <Line inset={18} />
                </>
              )}
              {selected.length ? (
                selected.map((t, i) => (
                  <React.Fragment key={t.id}>
                    {i > 0 && <Line inset={53} />}
                    <PlanRow task={t} compact />
                  </React.Fragment>
                ))
              ) : (
                <Tap
                  label={active ? '为当天添加计划' : '添加第一项计划'}
                  onPress={() => nav.push('Editor', { date: active || undefined })}
                  style={{ paddingHorizontal: 16, paddingVertical: 12, borderRadius: 16 }}
                >
                  <Row gap={12}>
                    <View
                      style={{
                        width: 40,
                        height: 44,
                        backgroundColor: c.soft,
                        borderRadius: 11,
                        justifyContent: 'center',
                        alignItems: 'center',
                      }}
                    >
                      <CalendarDays color={c.accent} size={23} strokeWidth={1.8} />
                    </View>
                    <Stack gap={2} style={{ flex: 1 }}>
                      <Txt size={17} weight="500">
                        {active ? '当天没有个人安排' : '未来七天暂无待办'}
                      </Txt>
                      <Sub>{active ? '为这一天添加计划' : '安排复习、报名等事项'}</Sub>
                    </Stack>
                    <ChevronRight size={18} strokeWidth={2} color={c.chevron} />
                  </Row>
                </Tap>
              )}
              <Line inset={18} />
              <Row gap={3} style={{ paddingHorizontal: 11, paddingVertical: 1 }}>
                <Tap
                  label={weekOpen ? '收起一周日期' : '展开一周日期'}
                  onPress={() => {
                    setWeekOpen(!weekOpen);
                    setSelection(null);
                  }}
                  style={{ flex: 1, paddingHorizontal: 5 }}
                >
                  <Row gap={10}>
                    <Txt size={15} weight="500">
                      {weekOpen ? '收起日期' : '一周安排'}
                    </Txt>
                    {weekOpen ? (
                      <ChevronUp size={16} color={c.muted} />
                    ) : (
                      <ChevronDown size={16} color={c.muted} />
                    )}
                  </Row>
                </Tap>
                <Tap
                  label={active ? '查看这一天' : '查看日历'}
                  onPress={() =>
                    nav.navigate('Tabs', {
                      screen: 'Calendar',
                      params: active ? { day: active } : { showAll: true },
                    })
                  }
                  style={{ flexShrink: 1 }}
                >
                  <Row gap={3}>
                    <Txt size={15} tone="muted">
                      {active ? '查看这一天' : '查看日历'}
                    </Txt>
                    <ChevronRight size={17} strokeWidth={2.5} color={c.chevron} />
                  </Row>
                </Tap>
              </Row>
            </Panel>
            {!active && next.length > 4 && <Sub>另有 {next.length - 4} 项，去日历查看完整安排。</Sub>}
            {pending.length > 0 && (
              <Button
                kind="link"
                label={'查看 ' + pending.length + ' 项逾期或未定日期的计划'}
                onPress={() => nav.navigate('Tabs', { screen: 'Calendar', params: { showAll: true } })}
              />
            )}
          </Stack>
          {source && due && (
            <Section title="即将截止">
              <Panel flat>
                <Tap
                  testID="recommend"
                  label={
                    '可加入的通知，' +
                    source.title +
                    '，' +
                    due.deadlineDate +
                    ' 截止，' +
                    source.publisher
                  }
                  onPress={() => nav.push('Entry', { entry: 'source:' + source.id })}
                  style={{ paddingHorizontal: 15, paddingVertical: 12, borderRadius: 16 }}
                >
                  <Row gap={9}>
                    <Stack gap={5} style={{ flex: 1 }}>
                      <Row gap={5} wrap style={{ justifyContent: 'space-between' }}>
                        <Row gap={4} style={{ maxWidth: '100%' }}>
                          <Bell color={c.muted} size={14} />
                          <Txt size={13} tone="muted" weight="500">
                            {source.publisher}
                          </Txt>
                        </Row>
                        {due.deadlineDate !== today && (
                          <View
                            style={{
                              backgroundColor: c.warmBg,
                              borderRadius: 7,
                              paddingHorizontal: 7,
                              paddingVertical: 1,
                            }}
                          >
                            <Txt size={13} weight="600" tone="warm">
                              {dayName(due.deadlineDate)}
                            </Txt>
                          </View>
                        )}
                      </Row>
                      <Txt size={17} weight="600" testID="upcoming-title">
                        {source.title}
                      </Txt>
                      {due.deadlineDate === today && (
                        <Txt size={14} tone="danger" weight="600">
                          今日截止，具体时间见原文
                        </Txt>
                      )}
                    </Stack>
                    <ChevronRight size={17} strokeWidth={2.6} color={c.chevron} />
                  </Row>
                </Tap>
              </Panel>
            </Section>
          )}
          <Section title="常用入口" action="全部服务" onPress={() => nav.push('Services')}>
            <Panel flat>
              <Row gap={0} style={{ paddingVertical: 6, paddingHorizontal: 4, alignItems: 'stretch' }}>
                {quick.map(([title, key, Icon], index) => (
                  <Tap
                    label={title}
                    key={key}
                    onPress={() =>
                      key === 'contest' ? nav.push('Competitions') : nav.push('Entry', { entry: key })
                    }
                    style={{ flex: 1, paddingVertical: 5 }}
                  >
                    <Stack gap={6} style={{ alignItems: 'center' }}>
                      <View
                        style={{
                          width: 36,
                          height: 36,
                          borderRadius: 12,
                          backgroundColor: [c.soft, c.tealBg, c.blueBg, c.warmBg][index],
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Icon
                          size={21}
                          strokeWidth={1.8}
                          color={[c.accent, c.teal, c.blue, c.warm][index]}
                        />
                      </View>
                      <Txt center size={14} weight="500">
                        {title}
                      </Txt>
                    </Stack>
                  </Tap>
                ))}
              </Row>
            </Panel>
          </Section>
          {guide && guideCount < guide.steps.length && (
            <Section title="继续上次的指南">
              <Panel flat>
                <Item
                  icon={Compass}
                  title={guide.title}
                  description={
                    '已完成 ' +
                    guideCount +
                    ' / ' +
                    guide.steps.length +
                    ' · ' +
                    guide.steps.find((t) => !state.steps.includes(t.id))?.task
                  }
                  onPress={() => nav.push('Entry', { entry: 'guide:' + guide.id })}
                />
              </Panel>
            </Section>
          )}
          {recent.length > 0 && (
            <Section
              title="最近读过"
              action="全部记录"
              onPress={() => nav.push('Collection', { list: 'recent' })}
            >
              <Entries entries={recent.slice(0, 3)} />
            </Section>
          )}
          {recent.length === 0 && (
            <Section title="初来大工">
              <Panel flat>
                <Item
                  icon={Compass}
                  title="入学前后，先办好三件事"
                  description="报到、校园网与常用入口"
                  onPress={() => nav.push('Entry', { entry: 'guide:start' })}
                />
                <Line inset={52} />
                <Item
                  icon={BookOpen}
                  title="线性代数"
                  description="原创复习卡与两份资料目录"
                  onPress={() => nav.push('Entry', { entry: 'course:linear' })}
                />
              </Panel>
            </Section>
          )}
          <Txt center size={13} tone="muted">
            学生维护 · 本地资料核对至 {seed.asOf}
          </Txt>
        </>
      )}
    </Page>
  );
}
export function Competitions() {
  const { seed, state, today } = useApp();
  const { query: q, setQuery: setQ, scrollRef } = useListQuery();
  const [status, setStatus] = useState('全部');
  const [only, setOnly] = useState(false);
  const ids = q.trim()
    ? new Set(
        search(seed, q)
          .filter((h) => h.type === 'source')
          .map((h) => h.id),
      )
    : null;
  const matches = seed.sources
    .filter(
      (s) =>
        s.category === 'notice' &&
        s.eventYear &&
        (!ids || ids.has(s.id)) &&
        (!only || state.favorites.includes('source:' + s.id)),
    )
    .map((s) => {
      const deadlines = seed.deadlines
        .filter((d) => d.sourceId === s.id)
        .sort((a, b) => a.deadlineDate.localeCompare(b.deadlineDate));
      const available = deadlines.filter((d) => applicability(s, state.profile, today, d).eligible);
      const group =
        s.historicalExample || (deadlines.length && deadlines.every((d) => d.deadlineDate < today))
          ? '历史通知'
          : available.length
            ? '可加入计划'
            : '待核对';
      return { s, group, date: available[0]?.deadlineDate || deadlines[0]?.deadlineDate || '9999' };
    })
    .filter((x) => status === '全部' || x.group === status)
    .sort(
      (a, b) =>
        Number(b.group === '可加入计划') - Number(a.group === '可加入计划') ||
        a.date.localeCompare(b.date),
    );
  return (
    <Page title="找比赛" scrollRef={scrollRef}>
      <Stack gap={8}>
        <Txt size={24} weight="700" heading>
          竞赛通知
        </Txt>
        <Sub>按校区和北京时间核对。收录至 {seed.asOf}，新通知请看校方专栏。</Sub>
      </Stack>
      <SearchBox label="比赛搜索" value={q} onChange={setQ} placeholder="比赛名称、主办方或关键词" />
      <Row wrap>
        {['全部', '可加入计划', '待核对', '历史通知'].map((s) => (
          <Chip label={s} active={s === status} onPress={() => setStatus(s)} key={s} />
        ))}
        <Chip label="只看收藏" active={only} onPress={() => setOnly(!only)} />
      </Row>
      <Section
        title={matches.length + ' 条通知'}
        action="清除筛选"
        onPress={() => {
          setOnly(false);
          setQ('');
          setStatus('全部');
        }}
      >
        <Entries
          query={q}
          entries={matches.map(({ s }) => 'source:' + s.id)}
          empty="暂无匹配通知，试试清除筛选或查看校方专栏。"
        />
      </Section>
      <Section title="查新与准备">
        <Entries entries={['source:competitions', 'guide:contest']} />
      </Section>
    </Page>
  );
}
