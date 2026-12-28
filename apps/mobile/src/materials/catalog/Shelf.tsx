import React, { useState } from 'react';
import { View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import LibraryBig from 'lucide-react-native/icons/library-big';
import School from 'lucide-react-native/icons/school';
import GraduationCap from 'lucide-react-native/icons/graduation-cap';
import Pencil from 'lucide-react-native/icons/pencil';
import SlidersHorizontal from 'lucide-react-native/icons/sliders-horizontal';
import { useApp, useNav, type Routes } from '../../runtime';
import {
  useListQuery,
  Page,
  Panel,
  Section,
  Sub,
  Tap,
  Txt,
  Row,
  Stack,
  Button,
  Chip,
  Item,
  Line,
  SearchBox,
  ToolbarButton,
  Segment,
  useColors,
  useSingleColumn,
} from '../../ui';
import { Entries } from '../../screens/common';
import {
  findMaterials,
  studyKey,
  subjects,
  subjectIds,
  sections,
  channels,
  categories,
  type Channel,
  type Category,
  type StudyFilters,
} from './index';
import { useTutor } from '../tutor/session';

export function LibraryLinks() {
  const nav = useNav(),
    c = useColors(),
    narrow = useSingleColumn();
  const links = [
    ['资料库', LibraryBig, c.accent, c.soft, { directory: true }],
    ['校方资料', School, c.teal, c.tealBg, { channel: '校方' }],
    ['公开课', GraduationCap, c.blue, c.blueBg, { category: '网课', channel: '开放' }],
    ['练习室', Pencil, c.warm, c.warmBg, { practice: true }],
  ] as const;
  return (
    <Panel flat>
      <Row gap={0} wrap style={{ paddingVertical: 6, paddingHorizontal: 4, alignItems: 'stretch' }}>
        {links.map(([title, Icon, ink, bg, params]) => (
          <Tap
            key={title}
            testID={'material-' + title}
            label={title}
            onPress={() => nav.push('StudyLibrary', params)}
            style={{ width: narrow ? '50%' : '25%', paddingVertical: 6, alignItems: 'center' }}
          >
            <Stack gap={6} style={{ alignItems: 'center' }}>
              <View
                style={{
                  height: 36,
                  width: 36,
                  borderRadius: 12,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: bg,
                }}
              >
                <Icon color={ink} size={21} strokeWidth={1.8} />
              </View>
              <Txt size={14} weight="500" center>
                {title}
              </Txt>
            </Stack>
          </Tap>
        ))}
      </Row>
    </Panel>
  );
}

export function StudyLibrary({ route }: NativeStackScreenProps<Routes, 'StudyLibrary'>) {
  const nav = useNav(),
    { state } = useApp(),
    initial = route.params;
  const practice = !!initial?.practice,
    tutor = useTutor();
  const { query, setQuery, scrollRef } = useListQuery(initial?.query);
  const [subject, setSubject] = useState(initial?.subject);
  const [category, setCategory] = useState<Category | '全部'>(initial?.category || '全部');
  const [channel, setChannel] = useState<Channel | '全部'>(initial?.channel || '全部');
  const [softwareOnly, setSoftware] = useState(!!initial?.softwareOnly);
  const [savedOnly, setSaved] = useState(!!initial?.savedOnly);
  const [directory, setDirectory] = useState(!!initial?.directory);
  const [filters, setFilters] = useState(false);
  const [limit, setLimit] = useState(12);
  const narrow = useSingleColumn();
  const params: StudyFilters = {
    query,
    subject,
    channel: practice ? '原创' : channel === '全部' ? undefined : channel,
    category: category === '全部' ? undefined : category,
    softwareOnly,
    savedOnly,
  };
  const list = findMaterials(params, state.favorites);
  const active = [
    subject && subjects[subject].title,
    category !== '全部' && category,
    softwareOnly && '软件学院',
    savedOnly && '已收藏',
  ]
    .filter(Boolean)
    .join(' · ');
  const browse = directory && !active && !query.trim() && channel === '全部' && !practice;
  function reset() {
    setQuery('');
    setSubject(undefined);
    setCategory('全部');
    setChannel('全部');
    setSoftware(false);
    setSaved(false);
    setFilters(false);
    setLimit(12);
  }
  function changeChannel(v: Channel | '全部') {
    setChannel(v);
    setLimit(12);
    if (v !== '社区') setSoftware(false);
  }
  return (
    <Page
      title={practice ? '练习室' : '资料库'}
      scrollRef={scrollRef}
      testID="study-scroll"
      right={
        practice ? (
          <ToolbarButton
            label="AI 辅导设置"
            caption="AI 辅导"
            icon={Pencil}
            selected={!!tutor}
            onPress={() => nav.push('TutorSettings')}
          />
        ) : (
          <ToolbarButton
            label="资料库筛选"
            caption="筛选"
            icon={SlidersHorizontal}
            selected={filters || !!active}
            onPress={() => setFilters(!filters)}
          />
        )
      }
    >
      {practice && (
        <Stack gap={5}>
          <Txt weight="600">每个主题一组例题与自测</Txt>
          <Sub>
            离线可做。
            {tutor ? '已启用 ' + tutor.label + '，发送前会请你确认。' : 'AI 辅导已关闭，可按需开启。'}
          </Sub>
        </Stack>
      )}
      <SearchBox
        label={practice ? '搜索练习' : '资料库搜索'}
        value={query}
        onChange={(v) => {
          setQuery(v);
          setLimit(12);
        }}
        placeholder={practice ? '搜索练习或知识点' : '搜课程、知识点或文件名'}
      />
      {practice ? (
        <Segment
          items={['全部练习', '已收藏'] as const}
          value={savedOnly ? '已收藏' : '全部练习'}
          onChange={(v) => {
            setSaved(v === '已收藏');
            setLimit(12);
          }}
        />
      ) : narrow ? (
        <Row wrap gap={4}>
          {channels.map((v) => (
            <Chip key={v} label={v} active={channel === v} onPress={() => changeChannel(v)} />
          ))}
        </Row>
      ) : (
        <Segment items={channels} value={channel} onChange={changeChannel} />
      )}
      {filters && (
        <Panel>
          <Row style={{ justifyContent: 'space-between' }}>
            <Txt weight="600">资料类型</Txt>
            <Button kind="link" label="清除筛选" onPress={reset} />
          </Row>
          <Row wrap gap={5}>
            {categories.map((v) => (
              <Chip
                key={v}
                label={v}
                active={category === v}
                onPress={() => {
                  setCategory(v);
                  setLimit(12);
                }}
              />
            ))}
          </Row>
          <Line />
          <Row wrap gap={5}>
            <Chip
              label="只看收藏"
              active={savedOnly}
              onPress={() => {
                setSaved(!savedOnly);
                setLimit(12);
              }}
            />
            <Chip
              label="软件学院"
              active={softwareOnly}
              onPress={() => {
                if (!softwareOnly) setChannel('社区');
                setSoftware(!softwareOnly);
                setLimit(12);
              }}
            />
          </Row>
          <Sub>软件学院按 ssdut 历史目录筛选，请另核对教学班。</Sub>
          <Button label={'查看 ' + list.length + ' 条资料'} onPress={() => setFilters(false)} />
        </Panel>
      )}
      {!filters && !!active && !practice && (
        <Row style={{ justifyContent: 'space-between' }} wrap>
          <Txt weight="600" size={15} tone="accent">
            {active}
          </Txt>
          <Button label="清除条件" kind="link" onPress={reset} />
        </Row>
      )}
      {browse ? (
        <>
          <Row wrap style={{ justifyContent: 'space-between' }}>
            <Sub>
              {subjectIds.length} 个主题 · {list.length} 条{narrow ? '' : '资料'}
            </Sub>
            <Button
              label={narrow ? '全部条目' : '按条目查看'}
              kind="link"
              onPress={() => setDirectory(false)}
            />
          </Row>
          {sections.map((group) => (
            <Section key={group} title={group}>
              <Panel flat>
                {subjectIds
                  .filter((id) => subjects[id].group === group)
                  .map((id, i) => {
                    const count = list.filter((m) => m.subject === id).length;
                    return (
                      <React.Fragment key={id}>
                        {!!i && <Line inset={18} />}
                        <Item
                          title={subjects[id].title}
                          testID={'subject-' + id}
                          label={subjects[id].title + '，' + count + ' 条资料'}
                          detail={
                            <Txt size={14} tone="muted">
                              {count} 条
                            </Txt>
                          }
                          onPress={() => nav.push('StudyLibrary', { subject: id })}
                        />
                      </React.Fragment>
                    );
                  })}
              </Panel>
            </Section>
          ))}
        </>
      ) : list.length ? (
        <>
          <Section
            title={list.length + (practice ? ' 组练习' : ' 条资料')}
            action={practice ? undefined : '按主题查看'}
            onPress={() => {
              reset();
              setDirectory(true);
            }}
          >
            <Entries entries={list.slice(0, limit).map(studyKey)} query={query} />
          </Section>
          {list.length > limit && (
            <Button
              label={'继续加载 · 还剩 ' + (list.length - limit) + ' 条'}
              kind="soft"
              onPress={() => setLimit((n) => n + 12)}
            />
          )}
          <Sub>
            {practice
              ? '练习由大工同行编写。收藏后可从这里再练。'
              : '校方链接来自大工网站，社区资料由学生整理，开放课程由原平台提供。外部附件按原站规则访问。'}
          </Sub>
        </>
      ) : (
        <Panel>
          <Txt weight="600">{savedOnly ? '没有符合条件的收藏' : '没有匹配的资料'}</Txt>
          <Sub>
            {savedOnly
              ? '打开条目点收藏，随时回来继续学习。'
              : '试试「线代」「计网 IP」「实验报告」或清除条件。'}
          </Sub>
          <Button kind="soft" label="重置全部条件" onPress={reset} />
        </Panel>
      )}
    </Page>
  );
}
