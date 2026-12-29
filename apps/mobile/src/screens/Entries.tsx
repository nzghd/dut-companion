import { WebAccess } from '../platform/WebAccess';
import { CampusHeader } from '../CampusHeader';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import React, { useCallback, useState } from 'react';
import { View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { type NativeStackScreenProps } from '@react-navigation/native-stack';
import BookText from 'lucide-react-native/icons/book-text';
import Bookmark from 'lucide-react-native/icons/bookmark';
import History from 'lucide-react-native/icons/rotate-ccw-clock';
import FolderDown from 'lucide-react-native/icons/folder-down';
import School from 'lucide-react-native/icons/school';
import ShieldCheck from 'lucide-react-native/icons/shield-check';
import MessageSquareText from 'lucide-react-native/icons/message-square-text';
import MapPin from 'lucide-react-native/icons/map-pin';
import Settings from 'lucide-react-native/icons/settings';
import Copy from 'lucide-react-native/icons/copy';
import { useApp, useNav, type Routes, entryTitle } from '../runtime';
import {
  Page,
  Panel,
  Item,
  Sub,
  Txt,
  Button,
  Line,
  Stack,
  Section,
  Message,
  Field,
  Segment,
  Row,
  Tap,
  useColors,
  ToolbarButton,
} from '../ui';
import { Entries } from './common';
import { SourcePage } from './Source';
import { CoursePage } from './Library';
import { GuidePage } from './Guides';
import { useNoticeHistory } from '../notices/store';
import { facultyLabel } from './Profile';
import { launcher } from '../platform/browse';
import { hasCard, fileSize } from '../materials/model';
import { formatFileSize } from '../materials/fileLabel';
import { FileActions } from '../materials/Pdf';

export function Entry({ route }: NativeStackScreenProps<Routes, 'Entry'>) {
  const { seed, commit } = useApp();
  const { entry } = route.params;
  useFocusEffect(
    useCallback(() => {
      if (entryTitle(seed, entry)) void commit({ type: 'visit', key: entry });
    }, [commit, entry, seed]),
  );
  const [type, id] = entry.split(':');
  const source = seed.sources.find((x) => x.id === id);
  const course = seed.courses.find((x) => x.id === id);
  const guide = seed.guides.find((x) => x.id === id);
  if (type === 'study' && entry === 'study:' + id) {
    const { StudyPage } =
      require('../materials/catalog/StudyPage') as typeof import('../materials/catalog/StudyPage');
    return <StudyPage id={id} />;
  }
  if (type === 'contest') {
    const Detail = (require('../competitions/Detail') as typeof import('../competitions/Detail'))
      .Detail;
    return <Detail id={id} />;
  }
  if (type === 'source' && source) return <SourcePage source={source} />;
  if (type === 'guide' && guide) return <GuidePage guide={guide} />;
  if (type === 'course' && course) return <CoursePage course={course} />;
  return (
    <Page title="条目已撤下">
      <Message warn>原条目已撤下。既有计划仍保留原有信息，不再跳转外链。</Message>
    </Page>
  );
}

export function Services() {
  const { seed } = useApp();
  const nav = useNav();
  const groups = [
    ['常用服务', ['idut', 'portal', 'webvpn', 'services']],
    ['学习与资源', ['teach', 'calendar', 'library', 'writing', 'noteexpress', 'software']],
    ['入学与升学', ['welcome', 'faculty', 'graduate']],
    ['竞赛', ['competitions']],
    ['社区经验', ['manual', 'libdlut', 'ssdut']],
  ] as const;
  return (
    <Page title="校园服务">
      <Panel flat>
        <Item
          icon={School}
          title="校园通知"
          description="查找校内各部门与学院的公开通知"
          onPress={() => nav.push('Notices')}
        />
      </Panel>
      <Message>原站需要联网。登录、选课、查分或缴费时，请在系统浏览器或 i大工自行操作。</Message>
      {groups.map(([title, ids]) => (
        <Section title={title} key={title}>
          <Panel flat>
            {ids.map((id, i) => {
              const s = seed.sources.find((s) => s.id === id);
              if (!s) return null;
              return (
                <React.Fragment key={id}>
                  {i > 0 && (
                    <View style={{ marginLeft: 18 }}>
                      <Line />
                    </View>
                  )}
                  <Item
                    title={s.title}
                    description={
                      new URL(s.url).hostname +
                      (s.openMode === 'systemBrowser'
                        ? ' · 系统浏览器'
                        : s.kind === 'community'
                          ? ' · 社区'
                          : ' · 校方')
                    }
                    testID={'service-' + id}
                    onPress={() => nav.push('Entry', { entry: 'source:' + id })}
                  />
                </React.Fragment>
              );
            })}
          </Panel>
        </Section>
      ))}
    </Page>
  );
}
export function Mine() {
  const { state, seed, commit } = useApp();
  const nav = useNav();
  const { profile } = state;
  const c = useColors();
  const history = useNoticeHistory();
  const saved = [
    ['我的收藏', state.favorites.length + history.saved.length, 'favorites', Bookmark],
    ['最近浏览', state.recent.length + history.read.length, 'recent', History],
    ['下载管理', state.files.length, 'files', FolderDown],
  ] as const;
  const themes = { system: '跟随系统', light: '浅色', dark: '深色' } as const;
  return (
    <Page
      root
      testID="mine-scroll"
      banner={
        <CampusHeader
          scene="mine"
          title="我的"
          subtitle="校园与个人设置"
          action={
            <ToolbarButton inline icon={Settings} label="偏好" onPress={() => nav.push('Profile')} />
          }
        />
      }
    >
      <Panel flat>
        <Tap
          label="校园偏好"
          onPress={() => nav.push('Profile')}
          style={{ paddingHorizontal: 16, paddingVertical: 16 }}
        >
          <Row gap={13}>
            <View
              style={{
                backgroundColor: c.soft,
                width: 42,
                height: 42,
                borderRadius: 13,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <MapPin color={c.accent} strokeWidth={1.8} size={23} />
            </View>
            <Stack gap={2} style={{ flex: 1 }}>
              <Txt weight="700" size={17}>
                {profile.campus === 'unknown' ? '选择校区' : seed.campusLabels[profile.campus] + '校区'}
              </Txt>
              <Sub>
                {facultyLabel(profile.faculty) +
                  ' · ' +
                  (profile.cohort ? profile.cohort + ' 级' : '年级未选')}
              </Sub>
            </Stack>
            <ChevronRight size={17} color={c.chevron} strokeWidth={1.8} />
          </Row>
        </Tap>
        <Line inset={16} />
        <Row gap={0} style={{ alignItems: 'stretch', paddingHorizontal: 4, paddingVertical: 5 }}>
          {saved.map(([name, count, list, Icon], index) => (
            <Tap
              key={list}
              label={name}
              onPress={() => nav.push('Collection', { list })}
              style={{ flex: 1, alignItems: 'center', gap: 6, paddingVertical: 9 }}
            >
              {index > 0 && (
                <View
                  style={{
                    position: 'absolute',
                    left: 0,
                    height: 42,
                    width: 1,
                    backgroundColor: c.line,
                  }}
                />
              )}
              <Row gap={7}>
                <Icon size={19} color={c.accent} strokeWidth={1.8} />
                <Txt weight="600" size={19}>
                  {count}
                </Txt>
              </Row>
              <Txt size={13} tone="muted">
                {name}
              </Txt>
            </Tap>
          ))}
        </Row>
      </Panel>
      <Panel flat>
        <Item
          icon={School}
          iconTone="accent"
          style={{ paddingVertical: 11 }}
          title="校园服务"
          onPress={() => nav.push('Services')}
        />
        <Line inset={64} />
        <Item
          icon={MessageSquareText}
          iconTone="teal"
          style={{ paddingVertical: 11 }}
          title="内容纠错"
          onPress={() => nav.push('Correct', {})}
        />
        <Line inset={64} />
        <Item
          icon={ShieldCheck}
          iconTone="accent"
          style={{ paddingVertical: 11 }}
          title="隐私与数据清除"
          onPress={() => nav.push('Privacy')}
        />
        <Line inset={64} />
        <Item
          icon={BookText}
          iconTone="blue"
          style={{ paddingVertical: 11 }}
          title="许可与致谢"
          onPress={() => nav.push('Licenses')}
        />
      </Panel>
      <Section title="外观">
        <Segment
          items={['跟随系统', '浅色', '深色']}
          value={themes[state.theme]}
          onChange={(mode) =>
            void commit({
              type: 'theme',
              theme: mode === '跟随系统' ? 'system' : mode === '浅色' ? 'light' : 'dark',
            })
          }
        />
      </Section>
      <WebAccess />
      <Stack gap={7} style={{ paddingTop: 10 }}>
        <Txt weight="600" size={14} center tone="muted">
          大工同行 {(require('../../package.json') as { version: string }).version}
        </Txt>
        <Txt size={13} center tone="muted">
          学生维护的非官方校园工具
        </Txt>
        <Txt size={13} center tone="muted">
          离线内容 {seed.asOf} · 校务以原文为准
        </Txt>
      </Stack>
    </Page>
  );
}

export function Collection({ route }: NativeStackScreenProps<Routes, 'Collection'>) {
  const { state, seed, commit } = useApp();
  const { list } = route.params;
  const nav = useNav();
  const history = useNoticeHistory();
  const messages = list === 'favorites' ? history.saved : history.read;
  return (
    <Page title={{ favorites: '我的收藏', recent: '最近浏览', files: '下载管理' }[list]}>
      {list === 'files' ? (
        <>
          <Sub>这里只保存团队原创 PDF。删除下载不会取消收藏，随应用提供的原版仍可再次保存。</Sub>
          {!state.files.length && (
            <Panel>
              <Sub>暂无已保存文件。可从课程详情保存复习卡。</Sub>
            </Panel>
          )}
          {state.files.map((id) =>
            hasCard(id) ? (
              <Panel key={id}>
                <Txt size={18} weight="600">
                  {seed.courses.find((c) => c.id === id)?.title || id}
                </Txt>
                <Sub>原创 PDF · {formatFileSize(fileSize(id))}</Sub>
                <FileActions id={id} manager />
              </Panel>
            ) : null,
          )}
        </>
      ) : (
        <>
          {!!messages.length && (
            <Section
              title={'校园通知 · ' + messages.length}
              action={list === 'favorites' ? '所有收藏' : '查看通知'}
              onPress={() => nav.push('Notices', { savedOnly: list === 'favorites' })}
            >
              <Panel flat>
                {messages.slice(0, list === 'favorites' ? 4 : 30).map((n, i) => (
                  <React.Fragment key={n.key}>
                    {i > 0 && <Line inset={16} />}
                    <Item
                      title={n.title}
                      description={n.refs[0].source.name}
                      testID={'saved-notice-' + i}
                      onPress={() => nav.push('NoticeDetail', { id: n.key })}
                    />
                  </React.Fragment>
                ))}
              </Panel>
            </Section>
          )}
          {(!messages.length || state[list].length > 0) && (
            <Entries
              entries={state[list].filter((k) => entryTitle(seed, k))}
              empty={
                list === 'favorites'
                  ? '还没有收藏。打开课程、指南或校方通知，轻点右上角的收藏。'
                  : '最近阅读的指南、课程与来源会出现在这里。'
              }
            />
          )}
          {state[list]
            .filter((k) => !entryTitle(seed, k))
            .map((k) => (
              <Panel key={k}>
                <Sub>此条目已撤下，编号 {k}。相关计划保留原始快照。</Sub>
                {list === 'favorites' && (
                  <Button
                    label="移除收藏"
                    kind="border"
                    onPress={() => void commit({ type: 'favorite', key: k, value: false })}
                  />
                )}
              </Panel>
            ))}
        </>
      )}
    </Page>
  );
}

export function Correct({ route }: NativeStackScreenProps<Routes, 'Correct'>) {
  const { seed, notify } = useApp();
  const requested = route.params.entry;
  const [description, setDescription] = useState('');
  const [manual, setManual] = useState('');
  const term = manual.trim();
  function findEntry() {
    if (requested) return requested;
    if (!term) return undefined;
    for (const [kind, rows] of [
      ['source', seed.sources],
      ['guide', seed.guides],
      ['course', seed.courses],
    ] as const) {
      const matched = rows.filter(
        (x) => x.id === term || kind + ':' + x.id === term || x.title === term,
      );
      if (matched.length === 1) return kind + ':' + matched[0].id;
    }
    const { allMaterials, studyKey } =
      require('../materials/catalog') as typeof import('../materials/catalog');
    const selected = allMaterials.filter(
      (m) => m.id === term || studyKey(m) === term || m.title === term,
    );
    if (selected.length === 1) return studyKey(selected[0]);
  }
  const entry = findEntry();
  const [type, id] = entry?.split(':') || [];
  const sourceIds =
    type === 'source'
      ? [id]
      : type === 'course'
        ? seed.courses.find((s) => s.id === id)?.sourceFolders.map((x) => x.sourceId)
        : type === 'guide'
          ? seed.guides.find((g) => g.id === id)?.steps.flatMap((s) => s.sourceIds)
          : [];
  const publicUrls = seed.sources.filter((s) => sourceIds?.includes(s.id)).map((s) => s.url);
  if (type === 'contest') {
    const url = (
      require('../competitions/catalogue') as typeof import('../competitions/catalogue')
    ).findContest(id)?.url;
    if (url) publicUrls.push(url);
  }
  const study =
    type === 'study'
      ? (require('../materials/catalog') as typeof import('../materials/catalog'))
      : undefined;
  if (study) {
    const url = study.materialUrl(id);
    if (url) publicUrls.push(url);
  }
  const general = seed.sources.find((s) => s.id === 'services');
  const body = [
    '大工同行 · 内容纠错',
    '条目 ID　' + (entry || manual.trim() || 'general'),
    '条目名称　' + (entry ? entryTitle(seed, entry) : '综合反馈'),
    '公开来源　' + (publicUrls.join('\n') || (study ? '大工同行原创练习' : general?.url) || '无'),
    study
      ? '资料索引　' + study.checkedOn
      : type === 'contest'
        ? '赛事索引　' +
          (require('../competitions/catalogue') as typeof import('../competitions/catalogue')).updated
        : '内容版本　v' + seed.schemaVersion + ' / ' + seed.asOf,
    '问题描述　' + (description.trim() || '待补充'),
  ].join('\n');
  return (
    <Page
      title="内容纠错"
      footer={
        <Button
          label="复制纠错模板"
          icon={Copy}
          onPress={async () => notify(await launcher.copyText(body))}
        />
      }
    >
      <Sub>
        请只填写公开信息，不要写学号、密码或带登录凭据的网址。应用仅生成模板，由你自行交给维护者。
      </Sub>
      {!requested && (
        <Field
          label="条目编号或名称"
          placeholder="如 source:mcm27"
          maxLength={100}
          value={manual}
          onChangeText={setManual}
        />
      )}
      <Field
        label="问题描述"
        multiline
        value={description}
        maxLength={600}
        onChangeText={setDescription}
        placeholder="哪一处需要修改？"
        style={{ minHeight: 115, textAlignVertical: 'top' }}
      />
      <Section title="复制预览">
        <Panel>
          <Txt size={15} selectable>
            {body}
          </Txt>
        </Panel>
      </Section>
    </Page>
  );
}
