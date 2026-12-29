import { CampusHeader } from '../CampusHeader';
import { MockEntry } from '../materials/mock/MockEntry';
import { mockCourses } from '../materials/mock/courses';
import { useState } from 'react';
import { View } from 'react-native';
import BookOpen from 'lucide-react-native/icons/book-open';
import Bookmark from 'lucide-react-native/icons/bookmark';
import ChevronDown from 'lucide-react-native/icons/chevron-down';
import ChevronUp from 'lucide-react-native/icons/chevron-up';
import SlidersHorizontal from 'lucide-react-native/icons/sliders-horizontal';
import ExternalLink from 'lucide-react-native/icons/external-link';
import Copy from 'lucide-react-native/icons/copy';
import Plus from 'lucide-react-native/icons/plus';
import Calculator from 'lucide-react-native/icons/calculator';
import Network from 'lucide-react-native/icons/network';
import Atom from 'lucide-react-native/icons/atom';
import Cpu from 'lucide-react-native/icons/cpu';
import { normalizeQuery, type Course } from '@dut/domain';
import { useApp, useNav } from '../runtime';
import {
  Favorite,
  useSingleColumn,
  useWorkspaceLayout,
  Panel,
  Page,
  Row,
  Stack,
  Sub,
  Line,
  Button,
  Tag,
  Tap,
  Chip,
  SearchBox,
  useListQuery,
  Txt,
  ToolbarButton,
  Section,
  useColors,
} from '../ui';
import { hasCard, getCard } from '../materials/model';
import { FileActions } from '../materials/Pdf';
import { LibraryLinks } from '../materials/catalog/Shelf';
import {
  findFolder,
  findMaterials,
  searchMaterials,
  isSubject,
  studyKey,
  type StudyFilters,
} from '../materials/catalog';
import { Entries } from './common';
import { launcher } from '../platform/browse';

const styles = {
  linear: Calculator,
  os: Cpu,
  net: Network,
  physics: Atom,
} as const;
export function Library() {
  const { seed, state } = useApp();
  const c = useColors();
  const singleColumn = useSingleColumn();
  const { split } = useWorkspaceLayout();
  const nav = useNav();
  const { query, setQuery, scrollRef } = useListQuery();
  const [type, setType] = useState('全部');
  const [range, setRange] = useState('不限范围');
  const [expanded, setExpanded] = useState(false);
  const q = normalizeQuery(query);
  const courses = seed.courses.filter((course) => {
    const card = getCard(course.id);
    const text = [
      course.title,
      ...course.aliases,
      course.exercise,
      card?.tag,
      card?.topic,
      ...course.sourceFolders.map((f) => f.folder),
    ].join(' ');
    return (
      normalizeQuery(text).includes(q) &&
      (type === '全部' || type === '课程包' || (type === '复习笔记' && card)) &&
      (range === '不限范围' ||
        (range === '团队原创' && card) ||
        (range === '软件学院' && course.sourceFolders.some((f) => f.sourceId === 'ssdut')) ||
        (range === '社区目录' && course.sourceFolders.length))
    );
  });
  const resources = seed.sources.filter(
    (s) =>
      s.category === 'resource' &&
      (type === '全部' ||
        (type === '正版软件' && s.id === 'software') ||
        (type === '写作与文献' && s.id !== 'software')) &&
      (range === '不限范围' || range === '校方说明') &&
      normalizeQuery([s.title, s.publisher, s.note, ...s.keywords].join(' ')).includes(q),
  );
  const count = Number(type !== '全部') + Number(range !== '不限范围');
  const filter: StudyFilters = {
    query,
    channel:
      range === '校方说明'
        ? '校方'
        : range === '团队原创'
          ? '原创'
          : range === '社区目录'
            ? '社区'
            : undefined,
    softwareOnly: range === '软件学院',
    category: range === '社区目录' ? '目录' : undefined,
  };
  const browse = !q && !count;
  const mocks = type === '全部' && !!q ? mockCourses(filter) : [];
  const { items: results, hint } =
    !browse && type === '全部' ? searchMaterials(filter) : { items: [], hint: undefined };
  function reset() {
    setQuery('');
    setType('全部');
    setRange('不限范围');
  }
  return (
    <Page
      root
      testID="library-scroll"
      scrollRef={scrollRef}
      banner={
        <CampusHeader
          scene="library"
          title="资料"
          subtitle="课程包与学习工具"
          action={
            <ToolbarButton
              inline
              label={count ? '筛选 · ' + count : '筛选'}
              caption={count ? '筛选 · ' + count : '筛选'}
              selected={expanded || count > 0}
              icon={SlidersHorizontal}
              onPress={() => setExpanded(!expanded)}
            />
          }
          control={
            <SearchBox
              value={query}
              onChange={setQuery}
              placeholder="搜索课程、知识点或工具"
              label="资料搜索"
            />
          }
        />
      }
    >
      {expanded && (
        <Panel>
          <Row style={{ justifyContent: 'space-between' }}>
            <Txt weight="600">资料类型</Txt>
            <Button kind="link" label="清除筛选" onPress={reset} />
          </Row>
          <Row wrap gap={5}>
            {['全部', '课程包', '复习笔记', '写作与文献', '正版软件'].map((s) => (
              <Chip key={s} label={s} active={type === s} onPress={() => setType(s)} />
            ))}
          </Row>
          <Line />
          <Txt weight="600">学院与适用范围</Txt>
          <Row wrap gap={5}>
            {['不限范围', '软件学院', '社区目录', '团队原创', '校方说明'].map((s) => (
              <Chip key={s} label={s} active={range === s} onPress={() => setRange(s)} />
            ))}
          </Row>
          <Sub>软件学院按 ssdut 历史目录筛选，不能据此确认教学班。</Sub>
          <Button label="查看筛选结果" onPress={() => setExpanded(false)} />
        </Panel>
      )}
      {count > 0 && !expanded && (
        <Row style={{ justifyContent: 'space-between' }}>
          <Sub>
            {type} · {range}
          </Sub>
          <Button label="清除筛选" kind="link" onPress={reset} />
        </Row>
      )}
      {browse && !expanded && <LibraryLinks />}
      {!!mocks.length && hint && <Sub>{hint}</Sub>}
      {mocks.map((course) => (
        <MockEntry key={course} course={course} />
      ))}
      {results.length > 0 && (
        <Section
          title={'学习资料 · ' + results.length}
          action="查看全部"
          onPress={() => nav.push('StudyLibrary', filter)}
        >
          {!mocks.length && hint && <Sub>{hint}</Sub>}
          <Entries entries={results.slice(0, 4).map(studyKey)} query={query} />
        </Section>
      )}
      {courses.length > 0 && (
        <Section title={type === '复习笔记' ? '复习笔记' : '课程包'}>
          <Row gap={10} wrap style={{ justifyContent: 'space-between', alignItems: 'stretch' }}>
            {courses.map((course) => {
              const card = getCard(course.id);
              const saved = state.favorites.includes('course:' + course.id);
              const Icon = styles[course.id as keyof typeof styles] || BookOpen;
              const [ink, paper] = (
                {
                  linear: [c.accent, c.soft],
                  os: [c.teal, c.tealBg],
                  net: [c.blue, c.blueBg],
                  physics: [c.warm, c.warmBg],
                } as Record<string, string[]>
              )[course.id] || [c.accent, c.soft];
              const category = range === '软件学院' ? '软件学院目录' : card ? 'PDF 复习卡' : '社区目录';
              return (
                <Tap
                  key={course.id}
                  label={
                    course.title +
                    '，' +
                    (card?.tag || '学习练习') +
                    '，' +
                    category +
                    (saved ? '，已收藏' : '')
                  }
                  testID={'course-' + course.id}
                  onPress={() => nav.push('Entry', { entry: 'course:' + course.id })}
                  style={{
                    width: singleColumn ? '100%' : split ? '23.85%' : '48.35%',
                    padding: 14,
                    borderRadius: 16,
                    backgroundColor: c.paper,
                  }}
                >
                  <Stack
                    gap={singleColumn ? 12 : 9}
                    style={singleColumn ? { flexDirection: 'row', alignItems: 'center' } : undefined}
                  >
                    <Row gap={7} style={{ justifyContent: 'space-between' }}>
                      <View
                        style={{
                          height: 37,
                          width: 32,
                          borderTopLeftRadius: 4,
                          borderBottomLeftRadius: 4,
                          borderTopRightRadius: 7,
                          borderBottomRightRadius: 7,
                          backgroundColor: paper,
                          alignItems: 'center',
                          justifyContent: 'center',
                          paddingLeft: 3,
                        }}
                      >
                        <View
                          style={{
                            position: 'absolute',
                            left: 0,
                            top: 0,
                            bottom: 0,
                            width: 2,
                            backgroundColor: ink,
                            opacity: 1,
                          }}
                        />
                        <Icon color={ink} size={18} strokeWidth={1.75} />
                      </View>
                      {!singleColumn && (
                        <Row gap={3} style={{ flexShrink: 1 }}>
                          {saved && <Bookmark color={c.accent} fill={c.accent} size={14} />}
                          <Txt size={12} tone="muted">
                            {category}
                          </Txt>
                        </Row>
                      )}
                    </Row>
                    <Stack gap={3} style={singleColumn ? { flex: 1 } : undefined}>
                      <Row gap={5}>
                        <Txt weight="700" size={16}>
                          {course.title}
                        </Txt>
                        {saved && singleColumn && (
                          <Bookmark color={c.accent} fill={c.accent} size={15} />
                        )}
                      </Row>
                      <Txt tone="muted" size={13} testID="catalog-description">
                        {card?.tag || '学习练习'}
                        {singleColumn ? ' · ' + (card && range !== '软件学院' ? 'PDF' : category) : ''}
                      </Txt>
                    </Stack>
                  </Stack>
                </Tap>
              );
            })}
          </Row>
        </Section>
      )}
      {resources.length > 0 && (
        <Section title="写作与正版软件">
          <Entries entries={resources.map((s) => 'source:' + s.id)} />
        </Section>
      )}
      {!resources.length && !courses.length && !results.length && !mocks.length && (
        <Panel>
          <Txt weight="600">没有匹配的资料</Txt>
          <Sub>试试「线代」「计网」等简称，或换一个资料类型。</Sub>
          <Button kind="soft" label="重置全部条件" onPress={reset} />
        </Panel>
      )}
    </Page>
  );
}
export function CoursePage({ course }: { course: Course }) {
  const { seed, notify } = useApp();
  const nav = useNav();
  const card = getCard(course.id);
  const [show, setShow] = useState(false);
  const [answer, setAnswer] = useState(false);
  const entry = 'course:' + course.id;
  const subject = isSubject(course.id) ? course.id : undefined;
  const related = subject ? findMaterials({ subject }) : [];
  const selected = [
    related.find((m) => !!m.exercise),
    related.find((m) => m.channel === '校方' || m.channel === '开放'),
    related.find((m) => !!m.format),
  ].flatMap((m) => (m ? [studyKey(m)] : []));
  return (
    <Page
      title="课程资料"
      right={<Favorite entry={entry} />}
      footer={
        <Row>
          <Button
            grow
            label="全部资料"
            icon={BookOpen}
            kind="border"
            onPress={() => nav.push('StudyLibrary', { subject })}
          />
          <Button
            grow
            label="加入计划"
            icon={Plus}
            onPress={() =>
              nav.push('Editor', {
                title: '复习' + course.title + (card ? ' · ' + card.tag : ''),
                origin: entry,
              })
            }
          />
        </Row>
      }
    >
      <Stack gap={7}>
        <Txt size={27} weight="700" heading>
          {course.title}
        </Txt>
        <Sub>检索别名　{course.aliases.join('、')}</Sub>
        <Sub>按本学期课程代码、教师与教材版本核对。名称相近不代表同一教学班。</Sub>
      </Stack>
      {card && hasCard(course.id) && (
        <Panel>
          <Row wrap>
            <Tag>团队原创</Tag>
            <Sub>复习卡 · 第 1 版</Sub>
          </Row>
          <Txt size={21} weight="700" heading>
            {card.topic}
          </Txt>
          <Txt selectable>{card.concept}</Txt>
          <Line />
          <Txt tone="accent" weight="600">
            例题
          </Txt>
          <Txt selectable>{card.question}</Txt>
          <Button
            label={show ? '收起解答' : '查看答案要点'}
            kind="border"
            icon={show ? ChevronUp : ChevronDown}
            onPress={() => setShow(!show)}
          />
          {show && <Txt selectable>{card.answer}</Txt>}
          <Line />
          <Txt tone="accent" weight="600">
            自测
          </Txt>
          <Txt selectable>{card.self}</Txt>
          <Button
            label={answer ? '收起自测答案' : '核对自测答案'}
            kind="border"
            icon={answer ? ChevronUp : ChevronDown}
            onPress={() => setAnswer(!answer)}
          />
          {answer && <Txt selectable>{card.check}</Txt>}
          <Sub>团队学习笔记，不代表大工教学大纲。PDF 可保存到应用私有目录，供个人学习与分享。</Sub>
          <FileActions id={course.id} />
        </Panel>
      )}
      <Section title="再练一次">
        <Panel>
          <Txt selectable>{course.exercise}</Txt>
        </Panel>
      </Section>
      {!!selected.length && (
        <Section
          title="相关资料"
          action={'全部 ' + related.length + ' 条'}
          onPress={() => nav.push('StudyLibrary', { subject })}
        >
          <Entries entries={selected} />
        </Section>
      )}
      <Section title="资料目录">
        <Sub>学生社区的历史目录可直接打开。如原路径失效，请复制目录名到资料库中查找。</Sub>
        {course.sourceFolders.map(({ sourceId, folder }) => {
          const s = seed.sources.find((item) => item.id === sourceId)!;
          const directory = findFolder(course.id, sourceId, folder);
          return (
            <Panel key={sourceId + folder}>
              <Row wrap>
                <Tag kind="blue">学生社区</Tag>
                <Sub>
                  {s.publisher} · {new URL(s.url).hostname}
                </Sub>
              </Row>
              <Txt size={17} weight="600">
                {s.title}
              </Txt>
              <Txt selectable>目录名　{folder}</Txt>
              <Sub>{s.scopeNote}</Sub>
              {directory && (
                <Button
                  label="打开课程目录"
                  testID={'course-' + directory.id}
                  a11y={'打开课程目录，' + folder}
                  icon={ExternalLink}
                  kind="soft"
                  onPress={async () => notify(await launcher.study(directory.id))}
                />
              )}
              <Row wrap>
                <Button
                  grow
                  label="复制目录名"
                  a11y={'复制目录名，' + folder}
                  kind="border"
                  icon={Copy}
                  onPress={async () => notify(await launcher.copyText(folder))}
                />
                <Button
                  grow
                  label="打开资料库"
                  a11y={'打开资料库，' + s.title}
                  kind="soft"
                  onPress={async () => notify(await launcher.open(s))}
                />
              </Row>
              <Button
                label="来源与访问说明"
                kind="link"
                onPress={() => nav.push('Entry', { entry: 'source:' + s.id })}
              />
            </Panel>
          );
        })}
      </Section>
      <Button kind="link" label="反馈这门课的问题" onPress={() => nav.push('Correct', { entry })} />
    </Page>
  );
}
