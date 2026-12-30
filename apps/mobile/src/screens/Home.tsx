import React, { useMemo, useState } from 'react';
import { View, useWindowDimensions } from 'react-native';
import MapPin from 'lucide-react-native/icons/map-pin';
import { CampusHeader } from '../CampusHeader';
import { registration } from '@dut/content/src/notices/registration';
import { useRegistration } from '../competitions/useRegistration';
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
  recommendationSearch,
  mondayIndex,
  search,
  type SearchHit,
} from '@dut/domain';
import { useApp, useNav } from '../runtime';
import { StudentDates } from '../campus/StudentDates';
import { holidayQuery, preferLeave } from '../campus/dates';
import { requestedCampus, studentIntent } from '../campus/help';
import { SearchHelp } from '../campus/SearchHelp';
import { Recommendation } from '../campus/Recommendation';
import { MockEntry } from '../materials/mock/MockEntry';
import { mockCourses } from '../materials/mock/courses';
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
  useKeyboardTop,
  useSingleColumn,
  useWorkspaceLayout,
} from '../ui';
import { Entries, PlanRow } from './common';
import { introGuides, resumeStep } from '../guideProgress';
import { homePlans, pendingDays, plansOn } from '../schedule';

const labels = { course: '课程资料', guide: '成长指南', source: '通知与入口' };

export function Results({ query, reset }: { query: string; reset: () => void }) {
  const { seed, state, today } = useApp();
  const nav = useNav();
  const [filter, setFilter] = useState('全部');
  const [limit, setLimit] = useState(10);
  React.useEffect(() => setLimit(10), [query, filter]);
  const hits = useMemo(() => search(seed, query), [seed, query]);
  const recommend = filter === '全部' ? recommendationSearch(query, state.profile) : undefined;
  const shown = hits.filter((h) => {
    if (recommend && h.type === 'source') {
      const scope = seed.sources.find((s) => s.id === h.id)?.facultyScope;
      if (scope && scope !== recommend.faculty) return false;
    }
    if (filter === '全部') return true;
    if (filter === '已收藏') return state.favorites.includes(h.type + ':' + h.id);
    if (h.type !== 'source') return false;
    const s = seed.sources.find((s) => s.id === h.id)!;
    const ds = seed.deadlines.filter((d) => d.sourceId === h.id);
    if (filter === '历史通知')
      return s.historicalExample || (ds.length > 0 && ds.every((d) => d.deadlineDate < today));
    return ds.some((d) => applicability(s, state.profile, today, d).eligible);
  });
  const { study, studyHint } = useMemo(() => {
    if (!query.trim() || !['全部', '已收藏'].includes(filter))
      return { study: [], studyHint: undefined };
    const { searchMaterials, studyKey } =
      require('../materials/catalog') as typeof import('../materials/catalog');
    const { items, hint } = searchMaterials({ query, savedOnly: filter === '已收藏' }, state.favorites);
    return { study: items.map(studyKey), studyHint: hint };
  }, [query, filter, state.favorites]);
  const races = useMemo(() => {
    if (!query.trim() || filter === '可加入计划' || filter === '历史通知') return [];
    const { all, matchesContest, sortRows } =
      require('../competitions/catalogue') as typeof import('../competitions/catalogue');
    return sortRows(
      all.filter(
        (c) =>
          matchesContest(c, query) &&
          (filter !== '已收藏' || state.favorites.includes('contest:' + c.id)),
      ),
      '先看近期',
      today,
      state.competitions,
    );
  }, [filter, query, state.competitions, state.favorites, today]);
  const review = useRegistration();
  const compactResults = useSingleColumn();
  const campusRaces = useMemo(() => {
    if (!query.trim() || filter === '已收藏') return [];
    const { schoolMatches, programming } =
      require('../competitions/school') as typeof import('../competitions/school');
    return schoolMatches(query).filter((item) => {
      if (item === programming && today < registration.publishedOn) return false;
      if (filter === '可加入计划') return item === programming && review.status === 'candidate';
      if (filter === '历史通知') return item === programming && review.status === 'closed';
      return true;
    });
  }, [filter, query, today, review.status]);
  const singleReview = campusRaces.length === 1 && campusRaces[0].source.id === registration.eventId;
  const matchingNotices =
    query.trim() && ['全部', '已收藏'].includes(filter)
      ? (require('../notices/store') as typeof import('../notices/store')).searchNotices(
          query,
          today,
          filter === '已收藏',
        )
      : [];
  const holiday = filter === '全部' ? holidayQuery(query, today) : null;
  const notices = holiday
    ? preferLeave(matchingNotices, requestedCampus(query, state.profile.campus))
    : matchingNotices;
  const intent = filter === '全部' ? studentIntent(query) : undefined;
  const mocks = filter === '全部' ? mockCourses({ query }) : [];
  const mock = mocks.length > 0;
  const resultCount = shown.length + races.length + campusRaces.length + study.length + notices.length;
  // Keep the first filtered hit above tall suggestions without counting or paging it twice.
  const candidate = shown[0];
  const source =
    recommend && candidate?.type === 'source'
      ? seed.sources.find((s) => s.id === candidate.id)
      : undefined;
  // Receiving-school notices and another cohort's rules must not preempt local guidance.
  const guidanceFirst =
    source && (!source.facultyScope || (source.cohort && source.cohort !== recommend?.cohort));
  const first =
    !guidanceFirst && (holiday || recommend || intent || mock || notices.length)
      ? candidate
      : undefined;
  const groups = new Map<SearchHit['type'], string[]>();
  const reasons = new Map<string, string>();
  for (const h of shown.slice(0, limit)) {
    const key = h.type + ':' + h.id;
    if (h.reason) reasons.set(key, h.reason);
    if (h === first) continue;
    if (!groups.has(h.type)) groups.set(h.type, []);
    groups.get(h.type)!.push(key);
  }
  // The filter buttons wrap at larger font sizes. Let the count share their last line.
  const inlineCount = useSingleColumn() && filter !== '可加入计划';
  const summary = (
    <Sub>
      {resultCount + Number(!!holiday) + Number(!!intent) + Number(!!recommend) + mocks.length}{' '}
      条本地结果
      {filter === '可加入计划' ? ' · 只显示符合范围且未过期的截止事项' : ''}
    </Sub>
  );
  return (
    <Stack gap={14}>
      <Row wrap gap={6}>
        {['全部', '可加入计划', '历史通知', '已收藏'].map((f) => (
          <Chip label={f} active={filter === f} key={f} onPress={() => setFilter(f)} />
        ))}
        {inlineCount && summary}
      </Row>
      {!inlineCount && summary}
      {first && <Entries entries={[first.type + ':' + first.id]} query={query} reasons={reasons} />}
      {holiday && <StudentDates focus={holiday} view="home" panjin={query.includes('盘锦')} />}
      {recommend && <Recommendation compact profile={recommend} key={query} />}
      {intent && <SearchHelp key={query} query={query} intent={intent} />}
      {mock && studyHint && <Sub>{studyHint}</Sub>}
      {mocks.map((course) => (
        <MockEntry course={course} key={course} />
      ))}
      {!!notices.length && (
        <Panel flat>
          <Item
            icon={Bell}
            title={'校园通知 · ' + notices.length}
            description={notices[0].title}
            testID="results-notices"
            onPress={() => nav.push('Notices', { query, savedOnly: filter === '已收藏' })}
          />
        </Panel>
      )}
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
      {!!study.length && (
        <Section
          title={'学习资料 · ' + study.length}
          action="查看全部"
          onPress={() => nav.push('StudyLibrary', { query, savedOnly: filter === '已收藏' })}
        >
          {studyHint && !mock && <Sub>{studyHint}</Sub>}
          <Entries entries={study.slice(0, 3)} query={query} />
        </Section>
      )}
      {!!races.length && (
        <Section
          title={'赛事库 · ' + races.length}
          action="进入找比赛"
          onPress={() => nav.push('Competitions', { query })}
        >
          <Entries entries={races.slice(0, 3).map((r) => 'contest:' + r.id)} query={query} />
        </Section>
      )}
      {!!campusRaces.length && (
        <Panel flat>
          <Item
            title={campusRaces[0].source.title}
            // Keep the cutoff above the keyboard at large text sizes. The accessible name stays full.
            emphasis={compactResults && singleReview ? registration.compactTitle : undefined}
            testID="results-campus"
            description={
              singleReview
                ? review.status === 'candidate'
                  ? '报名截止 ' + registration.deadlineLabel
                  : review.scope
                : '相关校方通知 ' + campusRaces.length + ' 份'
            }
            onPress={() =>
              nav.push('CampusRaces', {
                query,
                only: filter === '全部' ? undefined : campusRaces.map((item) => item.source.id),
              })
            }
          />
        </Panel>
      )}
      {!holiday && !intent && !recommend && !mock && !resultCount && (
        <Panel>
          <Txt weight="600">没有找到匹配内容</Txt>
          <Sub>试试更短的关键词，或清除筛选后再查。本地索引只收录部分公开信息。</Sub>
          <Button
            kind="soft"
            label="清空搜索和筛选"
            onPress={() => {
              setFilter('全部');
              reset();
            }}
          />
          {/竞赛|比赛|大赛|赛题|校赛/.test(query) && (
            <Button
              label="查看竞赛专栏"
              kind="link"
              onPress={() => nav.push('Entry', { entry: 'source:competitions' })}
            />
          )}
        </Panel>
      )}
    </Stack>
  );
}
export function Home() {
  const { split } = useWorkspaceLayout();
  const { height, fontScale } = useWindowDimensions();
  const keyboardTop = useKeyboardTop();
  const readableHeight = Math.min(height, keyboardTop ?? height) / Math.max(1, fontScale);
  const { seed, state, today, warning } = useApp();
  const c = useColors();
  const nav = useNav();
  const { query, setQuery, scrollRef } = useListQuery();
  const [weekChoice, setWeekOpen] = useState<boolean>();
  const weekOpen = weekChoice ?? split;
  const [selection, setSelection] = useState<string | null>(null);
  const { profile, tasks, recent } = state;
  const term = calendarAt(seed, today);
  const campus = profile.campus === 'unknown' ? '选择校区' : seed.campusLabels[profile.campus] + '校区';
  const [year, m, d] = today.split('-');
  const { next, pending } = useMemo(() => homePlans(tasks, today), [tasks, today]);
  const marked = useMemo(() => pendingDays(tasks), [tasks]);
  const due = useMemo(() => nextAction(seed, profile, today, tasks), [seed, profile, today, tasks]);
  const review = useRegistration(today <= registration.day && registration.day <= addDays(today, 7));
  const available = review.status === 'candidate';
  const suggestReview = available && !review.existing && (!due || registration.day < due.deadlineDate);
  const quick = [
    ['校园门户', 'source:portal', Landmark],
    ['教务处', 'source:teach', GraduationCap],
    ['图书馆', 'source:library', LibraryBig],
    ['找比赛', 'contest', Trophy],
  ] as const;
  const active =
    weekOpen && selection && selection >= today && selection <= addDays(today, 6) ? selection : null;
  const selected = active ? plansOn(tasks, active) : next.slice(0, 4);
  const dayName = (date: string) => Number(date.slice(5, 7)) + ' 月 ' + Number(date.slice(8)) + ' 日';
  const lastGuide = recent.find((k) => k.startsWith('guide:'));
  const guide = seed.guides.find((g) => g.id === lastGuide?.slice(6));
  const guideCount = guide?.steps.filter((step) => state.steps.includes(step.id)).length || 0;
  const suggested = recent.length ? [] : introGuides(seed, profile.cohort, today);
  const source = due && seed.sources.find((s) => s.id === due.sourceId);
  const singleColumn = useSingleColumn();
  const reviewCard = (
    <Section title="即将截止">
      <Panel flat>
        <Item
          testID="recommend-programming"
          title={registration.title}
          description={'报名截止 ' + registration.deadlineLabel + ' · 请核对全日制本科生身份'}
          onPress={() => nav.push('CampusRaces', { only: [registration.eventId] })}
        />
      </Panel>
    </Section>
  );
  const seedCard = source && due && (
    <Section title="即将截止">
      <Panel flat>
        <Tap
          testID="recommend"
          label={
            '可加入的通知，' + source.title + '，' + due.deadlineDate + ' 截止，' + source.publisher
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
  );
  const deadlineCard = suggestReview ? reviewCard : seedCard;
  const campusButton = (
    <Tap
      label={'修改校区，' + campus}
      testID="campus"
      onPress={() => nav.push('Profile')}
      style={{ paddingHorizontal: 2 }}
    >
      <Row gap={4}>
        <MapPin color={c.accent} size={16} strokeWidth={1.9} />
        <Txt size={14} weight="500" tone="accent">
          {campus}
        </Txt>
        <ChevronDown color={c.accent} size={14} />
      </Row>
    </Tap>
  );
  return (
    <Page
      root
      testID="home-scroll"
      scrollRef={scrollRef}
      banner={
        <CampusHeader
          scene="home"
          compact={!!query.trim() && readableHeight < 620}
          title="大工同行"
          action={
            <Tap
              label="校园通知"
              testID="home-notices"
              style={{
                backgroundColor: c.soft,
                paddingHorizontal: 10,
                borderRadius: 13,
                minHeight: 40,
                justifyContent: 'center',
              }}
              onPress={() => nav.push('Notices')}
            >
              <Row gap={5}>
                <Bell size={17} color={c.accent} />
                {!singleColumn && (
                  <Txt size={14} tone="accent" weight="600">
                    通知
                  </Txt>
                )}
              </Row>
            </Tap>
          }
          subtitle={
            <Stack gap={0} style={{ alignItems: 'flex-start' }}>
              {campusButton}
              <Row gap={singleColumn ? 5 : 10} wrap style={{ maxWidth: singleColumn ? '90%' : '63%' }}>
                <Txt size={14} testID="today">
                  {+m === 1 && +d === 1
                    ? year + ' 年 1 月 1 日'
                    : +m + '月' + +d + '日 周' + '一二三四五六日'[mondayIndex(today)]}
                </Txt>
                <View style={{ height: 14, width: 1, backgroundColor: c.border }} />
                <Txt size={14} weight="600" tone="accent">
                  {term.label.split(' · ').at(-1)}
                </Txt>
              </Row>
            </Stack>
          }
          control={<SearchBox value={query} onChange={setQuery} />}
        >
          {!query.trim() ? (
            <Row
              gap={0}
              style={{
                paddingTop: 10,
                paddingBottom: 11,
                paddingHorizontal: 16,
                alignItems: 'stretch',
              }}
            >
              {quick.map(([title, key, Icon], index) => (
                <Tap
                  label={title}
                  key={key}
                  onPress={() =>
                    key === 'contest' ? nav.push('Competitions') : nav.push('Entry', { entry: key })
                  }
                  style={{ flex: 1, paddingVertical: 5, minWidth: 0 }}
                >
                  <Stack gap={6} style={{ alignItems: 'center' }}>
                    <View
                      style={{
                        width: 41,
                        height: 40,
                        borderRadius: 12,
                        backgroundColor: [c.soft, c.tealBg, c.blueBg, c.warmBg][index],
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Icon
                        size={22}
                        strokeWidth={1.8}
                        color={[c.accent, c.teal, c.blue, c.warm][index]}
                      />
                    </View>
                    <Txt center size={13} weight="500">
                      {title}
                    </Txt>
                  </Stack>
                </Tap>
              ))}
            </Row>
          ) : (
            <View style={{ height: 14 }} />
          )}
        </CampusHeader>
      }
    >
      {warning ? <Message warn>{warning}</Message> : null}
      {query.trim() ? (
        <Results query={query} reset={() => setQuery('')} />
      ) : (
        <>
          <Stack
            gap={split ? 22 : 16}
            style={split ? { flexDirection: 'row', alignItems: 'flex-start' } : undefined}
          >
            <Stack gap={16} style={split ? { flex: 1.12, minWidth: 0 } : undefined}>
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
                          const has = marked.has(date);
                          const dot =
                            (available && date === registration.day) ||
                            seed.deadlines.some(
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
                                dayName(date) +
                                (has ? '，有个人待办' : '') +
                                (dot ? '，有公开事项' : '')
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
                      <Row gap={5}>
                        <CalendarDays size={16} color={c.accent} strokeWidth={1.8} />
                        <Txt size={14} tone="muted" weight="500">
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
                        <Txt size={14} tone="accent">
                          {active ? '查看这一天' : '查看日历'}
                        </Txt>
                        <ChevronRight size={17} strokeWidth={2} color={c.accent} />
                      </Row>
                    </Tap>
                  </Row>
                </Panel>
                {!active && next.length > 4 && (
                  <Sub>另有 {next.length - 4} 项，去日历查看完整安排。</Sub>
                )}
                {pending > 0 && (
                  <Button
                    kind="link"
                    label={'查看 ' + pending + ' 项逾期或未定日期的计划'}
                    onPress={() =>
                      nav.navigate('Tabs', { screen: 'Calendar', params: { showAll: true } })
                    }
                  />
                )}
              </Stack>
              {split && deadlineCard}
            </Stack>
            <Stack gap={16} style={split ? { flex: 1, minWidth: 0 } : undefined}>
              {recent.length > 0 && (
                <Section
                  title="最近读过"
                  action="全部记录"
                  onPress={() => nav.push('Collection', { list: 'recent' })}
                >
                  <Entries entries={recent.slice(0, 3)} />
                </Section>
              )}
              {!split && deadlineCard}
              {guide && guideCount < guide.steps.length && (
                <Section title="继续上次的指南">
                  <Panel flat>
                    <Item
                      icon={Compass}
                      title={guide.title}
                      testID="resume-guide"
                      description={
                        '已完成 ' +
                        guideCount +
                        ' / ' +
                        guide.steps.length +
                        ' · ' +
                        resumeStep(guide, state).task
                      }
                      onPress={() => nav.push('Entry', { entry: 'guide:' + guide.id })}
                    />
                  </Panel>
                </Section>
              )}
              {recent.length === 0 &&
                (suggested.length ? (
                  <Section title="推荐指南">
                    <Panel flat>
                      {suggested.map((item, i) => (
                        <React.Fragment key={item.id}>
                          {!!i && <Line inset={52} />}
                          <Item
                            icon={i ? BookOpen : Compass}
                            title={item.title}
                            description={resumeStep(item, state).task}
                            onPress={() => nav.push('Entry', { entry: 'guide:' + item.id })}
                          />
                        </React.Fragment>
                      ))}
                    </Panel>
                  </Section>
                ) : (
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
                ))}
              <Tap
                label="全部服务"
                onPress={() => nav.push('Services')}
                style={{ paddingHorizontal: 12, backgroundColor: c.paper, borderRadius: 14 }}
              >
                <Row>
                  <Txt size={15} weight="600" style={{ flex: 1 }}>
                    常用入口
                  </Txt>
                  <Txt size={14} tone="accent">
                    全部服务
                  </Txt>
                  <ChevronRight size={16} color={c.chevron} />
                </Row>
              </Tap>
            </Stack>
          </Stack>
          <Txt center size={13} tone="muted">
            学生维护 · 本地资料核对至 {seed.asOf}
          </Txt>
        </>
      )}
    </Page>
  );
}
