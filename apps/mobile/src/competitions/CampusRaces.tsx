import React, { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import ExternalLink from 'lucide-react-native/icons/external-link';
import ChevronDown from 'lucide-react-native/icons/chevron-down';
import ChevronUp from 'lucide-react-native/icons/chevron-up';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useApp, useNav, type Routes } from '../runtime';
import {
  Button,
  Chip,
  Item,
  Line,
  Page,
  Panel,
  Row,
  SearchBox,
  Stack,
  Sub,
  Tag,
  Tap,
  Txt,
  useListQuery,
  useColors,
} from '../ui';
import { Entries } from '../screens/common';
import { launcher } from '../platform/browse';
import { useSchoolTime } from './useSchoolTime';
import { activeList, compact, type Rule } from './model';
import { ruleLabel, summaryFor, visibleScope } from './policy';
import {
  programming,
  programmingScope,
  schoolLinks,
  schoolMatches,
  signUpEnds,
  type CampusReference,
} from './school';

function Official({ item }: { item: CampusReference }) {
  const { clock, state, notify } = useApp();
  const nav = useNav();
  const { source } = item;
  const isCpc = item === programming;
  const now = useSchoolTime(isCpc);
  const scope = programmingScope(state.profile, now);
  return (
    <Stack gap={8}>
      <Row wrap>
        <Tag kind={!isCpc || now >= signUpEnds ? 'muted' : 'accent'}>
          {item.historical ? '往期安排' : now >= signUpEnds ? '报名已截止' : '校内报名'}
        </Tag>
        <Sub>{source.publishedOn} 发布</Sub>
      </Row>
      <Txt weight="600" size={17} selectable>
        {source.title}
      </Txt>
      {isCpc && (
        <>
          <Txt weight="500" tone="accent">
            报名截止 2027-01-08 12:00（北京时间）
          </Txt>
          <Sub>凌水、开发区、盘锦 · 2024 至 2026 级全日制本科生</Sub>
          <Sub warn={!scope.startsWith('校区和年级')}>{scope}</Sub>
        </>
      )}
      <Sub>{source.note}</Sub>
      <Row wrap gap={12}>
        <Button
          icon={ExternalLink}
          kind="link"
          label="校方原文"
          a11y={'查看' + source.title + '原文'}
          onPress={() => void launcher.open(source, true).then(notify)}
        />
        {isCpc && now < signUpEnds && scope.startsWith('校区和年级') && (
          <Button
            label="安排复核"
            kind="soft"
            onPress={() => {
              if (clock.now() >= signUpEnds) {
                notify('报名已截止');
                return;
              }
              nav.push('Editor', {
                title: '程序设计校赛 · 复核报名（1 月 8 日中午截止）',
                date: '2027-01-07',
              });
            }}
          />
        )}
        <Button
          label="复制链接"
          kind="link"
          a11y={'复制' + source.title + '链接'}
          onPress={() => void launcher.copyLink(source).then(notify)}
        />
      </Row>
    </Stack>
  );
}
function RowDetails({ rule, ids }: { rule: Rule; ids: string[] }) {
  const c = useColors();
  const { notify } = useApp();
  const nav = useNav();
  const [open, setOpen] = useState(false);
  const links = schoolLinks(rule);
  const Chevron = open ? ChevronUp : ChevronDown;
  return (
    <Stack gap={0}>
      <Tap
        label={'展开 ' + rule.title + '，' + ruleLabel(rule)}
        selected={open}
        onPress={() => setOpen(!open)}
        style={{ padding: 16 }}
      >
        <Row>
          <Stack style={{ flex: 1 }} gap={6}>
            <Txt size={16} weight="600">
              {rule.title}
            </Txt>
            <Sub>{ruleLabel(rule)}</Sub>
            <Row wrap gap={6}>
              {!!ids.length && <Tag>{ids.length} 条相关记录</Tag>}
              {!!links.length && <Tag kind="blue">校方参考</Tag>}
              {!ids.length && !links.length && (
                <Txt size={13} tone="muted">
                  暂缺对应赛题
                </Txt>
              )}
            </Row>
          </Stack>
          <Chevron size={18} color={c.chevron} />
        </Row>
      </Tap>
      {open && (
        <Stack gap={10} style={{ paddingHorizontal: 16, paddingBottom: 16 }}>
          {ids.length > 0 && <Entries entries={ids} />}
          {links.map((item) => (
            <React.Fragment key={item.source.id}>
              <Line />
              <Official item={item} />
            </React.Fragment>
          ))}
          {!ids.length && !links.length && (
            <Sub>本机索引尚无对应记录。可复制赛事名称，或查看学校最新竞赛专栏。</Sub>
          )}
          <Row wrap>
            <Button
              label="复制赛事名"
              kind="soft"
              onPress={() => void launcher.copyText(rule.title).then(notify)}
            />
            <Button
              label="校方竞赛专栏"
              kind="link"
              onPress={() => nav.push('Entry', { entry: 'source:competitions' })}
            />
          </Row>
        </Stack>
      )}
    </Stack>
  );
}
export function CampusRaces({ route }: NativeStackScreenProps<Routes, 'CampusRaces'>) {
  const { state } = useApp();
  const nav = useNav(),
    c = useColors();
  const pref = state.competitions;
  const policy = route.params?.directory ? activeList(pref) : undefined;
  const result = useMemo(
    () => (policy ? summaryFor(policy, pref.certificate) : null),
    [policy, pref.certificate],
  );
  const { query, setQuery, scrollRef } = useListQuery();
  const [limit, setLimit] = useState(14);
  const [filter, setFilter] = useState('全部');
  useEffect(() => {
    setQuery(route.params?.query || '');
  }, [route.params?.query, setQuery]);
  const [only, setOnly] = useState(route.params?.only);
  const pages = schoolMatches(query).filter((r) => !only || only.includes(r.source.id));
  const priority = (r: Rule) => (result?.linked.has(r) ? 0 : schoolLinks(r).length ? 1 : 2);
  const records = (result?.rows || [])
    .filter((r) => {
      const refs = schoolLinks(r);
      const hit = !!result?.linked.has(r);
      if (
        (filter === '校方参考' && !refs.length) ||
        (filter === '有关联' && !hit) ||
        (filter === '待查找' && (hit || refs.length))
      )
        return false;
      return compact(r.title).includes(compact(query)) || refs.some((ref) => pages.includes(ref));
    })
    .sort((a, b) => priority(a) - priority(b));
  const officialCount =
    policy && result
      ? new Set(result.rows.flatMap((r) => schoolLinks(r).map((x) => x.source.id))).size
      : 0;
  return (
    <Page title={policy ? '查我的目录' : '校方赛事通知'} scrollRef={scrollRef}>
      <Stack gap={9}>
        <Txt size={21} weight="700" heading>
          {policy ? policy.label : '校内选拔与报名'}
        </Txt>
        {policy && (
          <Sub warn={visibleScope(policy, state.profile).includes('不符')}>
            {visibleScope(policy, state.profile)}
          </Sub>
        )}
        <Sub>
          {policy
            ? '有 ' + officialCount + ' 份相关校方资料，可展开查看。'
            : '摘录自大工创新创业学院公开通知。'}
          校赛和赛道可作准备参考，最终认定请核对学院细则。
        </Sub>
        <SearchBox
          label="搜索校方赛事与目录"
          placeholder="试试 蓝桥杯、华为、建模"
          value={query}
          onChange={(value) => {
            setLimit(14);
            setQuery(value);
          }}
        />
        {only && <Button kind="link" label="取消上页筛选" onPress={() => setOnly(undefined)} />}
        {policy && (
          <Row wrap gap={6}>
            {['全部', '有关联', '校方参考', '待查找'].map((f) => (
              <Chip
                key={f}
                active={filter === f}
                label={f}
                onPress={() => {
                  setLimit(14);
                  setFilter(f);
                }}
              />
            ))}
          </Row>
        )}
      </Stack>
      {policy && result ? (
        <Stack gap={10}>
          <Sub>{records.length} 条目录记录 · 同一比赛可能分属多个证书时期</Sub>
          <Panel flat>
            {records.slice(0, limit).map((rule, i) => (
              <React.Fragment key={rule.page + '-' + rule.title + '-' + i}>
                {i > 0 && <Line inset={16} />}
                <RowDetails rule={rule} ids={result.refs.get(rule) || []} />
              </React.Fragment>
            ))}
            {!records.length && (
              <View style={{ padding: 16, backgroundColor: c.paper, borderRadius: 16 }}>
                <Sub>这个范围暂时没有记录，试试其他关键词。</Sub>
              </View>
            )}
          </Panel>
          {records.length > limit && (
            <Button label="继续查看" kind="soft" onPress={() => setLimit(limit + 20)} />
          )}
          <Button label="修改目录与日期" kind="link" onPress={() => nav.push('Policies')} />
        </Stack>
      ) : (
        <>
          {pages.map((item) => (
            <Panel key={item.source.id}>
              <Official item={item} />
            </Panel>
          ))}
          {!pages.length && (
            <Panel>
              <Sub>暂未收录。可以到学校专栏核对。</Sub>
            </Panel>
          )}
        </>
      )}
      <Panel flat>
        <Item
          title="学校竞赛专栏"
          icon={ExternalLink}
          onPress={() => nav.push('Entry', { entry: 'source:competitions' })}
        />
      </Panel>
    </Page>
  );
}
