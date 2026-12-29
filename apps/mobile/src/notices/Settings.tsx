import React, { useMemo, useState } from 'react';
import { Switch } from 'react-native';
import ExternalLink from 'lucide-react-native/icons/external-link';
import { channels, directory, publicRoot, topics, byHost } from '@dut/content/src/notices/sources';
import { stats, statusName, toggle } from '@dut/content/src/notices/model';
import { noticeDay, subscriptionIds } from '@dut/content/src/notices/actions';
import { useApp } from '../runtime';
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
  Section,
  Stack,
  Sub,
  Txt,
  useColors,
} from '../ui';
import { clearNotices, cancel, mirror, sync, updatePrefs, useNotices } from './store';
import { available } from './local';
import { visit } from './open';

export function NoticeSettings() {
  const { state, notify } = useApp(),
    c = useColors();
  const { prefs, feed, items, step, message } = useNotices();
  const [query, find] = useState(''),
    [limit, more] = useState(8),
    [confirm, ask] = useState(false);
  const [problem, only] = useState(false),
    [followed, watch] = useState(false),
    [full, expand] = useState(false);
  const summary = useMemo(() => stats(feed), [feed]);
  const q = query.trim().toLowerCase();
  const sources = channels.filter(
    (ch) =>
      (!problem || feed.channels[ch.id]?.state !== 'ok') &&
      (!followed || prefs.follows.includes(ch.host)) &&
      [ch.name, ch.section, ch.host, ch.area].some((t) => t.toLowerCase().includes(q)),
  );
  const others = directory.filter((d) => !q || d.host.includes(q) || d.name.includes(q));
  const preferred = subscriptionIds(prefs, state.profile.faculty || '').length;
  function clear() {
    try {
      clearNotices();
      ask(false);
      notify('已清除通知记录和更新缓存');
    } catch {
      notify('通知记录未完全清除，请检查存储后重试。');
    }
  }
  return (
    <Page title="来源与更新">
      <Panel>
        <Txt size={18} weight="700">
          {summary.units} 个站点 · {summary.usable} 个栏目
        </Txt>
        <Sub>
          去重后 {items.filter((n) => !n.archived).length} 条公开通知。各栏目最近成功收录日期为{' '}
          {noticeDay(summary.earliest)}
          {noticeDay(summary.latest) !== noticeDay(summary.earliest)
            ? ' 至 ' + noticeDay(summary.latest)
            : ''}
          。
        </Sub>
        <Sub>
          只查看登记的公开列表及少量原文，保留近期一页。重复通知会合并，日期未明的排在末尾。学院定向消息需从学院平台查看。
        </Sub>
        {available ? (
          <>
            <Line />
            <Row style={{ justifyContent: 'space-between' }}>
              <Txt size={16} weight="600" style={{ flex: 1 }}>
                打开通知时自动更新
              </Txt>
              <Switch
                accessibilityLabel="打开通知时自动更新"
                testID="notice-auto"
                value={prefs.auto}
                trackColor={{ true: c.accent, false: c.border }}
                onValueChange={(auto) => {
                  if (!auto) cancel();
                  updatePrefs({ ...prefs, auto });
                }}
              />
            </Row>
            <Sub>
              {mirror
                ? '开启后，进入通知页时从 ' + mirror + ' 读取一次公开索引，10 分钟内不重复自动读取。'
                : '开启后，进入通知页时更新超过 6 小时的常用栏目、所选学院和已关注单位。'}
              更新会使用网络流量，校方网站可见访问地址。不会提交你的账号、搜索词、收藏或计划。
            </Sub>
            {step ? (
              <>
                <Txt tone="accent">
                  正在更新 {step.count} / {step.total} 个栏目
                </Txt>
                <Button label="停止更新" kind="soft" onPress={cancel} />
              </>
            ) : mirror ? (
              <Button
                label="读取共享索引"
                testID="notice-sync"
                kind="soft"
                onPress={() => void sync('all', null)}
              />
            ) : (
              <>
                <Button
                  label={'更新常用与关注 · ' + preferred + ' 个栏目'}
                  testID="notice-sync"
                  kind="soft"
                  onPress={() => void sync('picked', state.profile.faculty)}
                />
                <Button
                  label={'更新全部 ' + channels.length + ' 个栏目'}
                  kind="link"
                  onPress={() => void sync('all', state.profile.faculty)}
                />
              </>
            )}
          </>
        ) : (
          <Sub>网页预览仅使用离线索引。安卓安装包支持手动更新，也可选择打开通知时自动更新。</Sub>
        )}
        {!!message && <Message>{message}</Message>}
      </Panel>
      <Section title="我的关注">
        <Panel>
          <Sub>按主题关注本地列表，或在下面关注发布单位。关注只影响展示，不会发送系统推送。</Sub>
          <Row wrap gap={6}>
            {topics.map((t) => (
              <Chip
                key={t}
                label={t}
                active={prefs.topics.includes(t)}
                onPress={() =>
                  updatePrefs({
                    ...prefs,
                    topics: prefs.topics.includes(t)
                      ? prefs.topics.filter((x) => x !== t)
                      : [t, ...prefs.topics],
                  })
                }
              />
            ))}
          </Row>
          {!!prefs.follows.length && (
            <>
              <Line />
              <Row wrap gap={6}>
                {prefs.follows.map((h) => (
                  <Chip
                    key={h}
                    label={byHost.get(h) + ' ×'}
                    active
                    onPress={() => updatePrefs({ ...prefs, follows: toggle(prefs.follows, h) })}
                  />
                ))}
              </Row>
            </>
          )}
        </Panel>
      </Section>
      <Section title={'栏目目录 · ' + sources.length}>
        <Field
          label="搜索发布单位或栏目"
          hideLabel
          placeholder="搜学院、部门、栏目或校区"
          value={query}
          onChangeText={(v) => {
            find(v);
            more(8);
          }}
        />
        <Row wrap gap={5}>
          <Chip
            label="全部"
            active={!problem && !followed}
            onPress={() => {
              watch(false);
              only(false);
            }}
          />
          <Chip label="已关注" active={followed} onPress={() => watch(!followed)} />
          <Chip
            label={'异常 ' + (channels.length - summary.success)}
            active={problem}
            onPress={() => only(!problem)}
          />
        </Row>
        {!sources.length ? (
          <Message>{problem ? '没有匹配的异常栏目。' : '没有匹配的栏目，试试其他名称。'}</Message>
        ) : (
          <Panel flat>
            {sources.slice(0, limit).map((s, i) => {
              const sub = prefs.follows.includes(s.host),
                b = feed.channels[s.id];
              return (
                <React.Fragment key={s.id}>
                  {i > 0 && <Line inset={16} />}
                  <Stack gap={4} style={{ paddingHorizontal: 15, paddingVertical: 11 }}>
                    <Row>
                      <Txt size={15} weight="600" style={{ flex: 1 }}>
                        {s.name} · {s.section}
                      </Txt>
                      <Button
                        label={sub ? '已关注' : '关注'}
                        a11y={(sub ? '取消关注' : '关注') + s.name + ' · ' + s.section}
                        kind="link"
                        onPress={() =>
                          updatePrefs({ ...prefs, follows: toggle(prefs.follows, s.host) })
                        }
                      />
                    </Row>
                    <Sub warn={b?.state !== 'ok'}>
                      {statusName[b?.state ?? 'offline']} · {noticeDay(b?.seen || '')} ·{' '}
                      {b?.rows.length ?? 0} 条
                    </Sub>
                    <Button
                      kind="link"
                      icon={ExternalLink}
                      label={s.host + '.dlut.edu.cn'}
                      onPress={() => void visit(s.url, notify, s.id)}
                    />
                  </Stack>
                </React.Fragment>
              );
            })}
          </Panel>
        )}
        {sources.length > limit && (
          <Button label="更多栏目" kind="soft" onPress={() => more((x) => x + 16)} />
        )}
      </Section>
      <Section
        title={'仅原站查阅 · ' + others.length}
        action={full ? '收起' : '展开'}
        onPress={() => expand(!full)}
      >
        <Sub>部分站点需要登录、动态加载或限制访问，暂未纳入自动更新。</Sub>
        {(full || !!q) && (
          <Panel flat>
            {others.map((d, i) => (
              <React.Fragment key={d.host}>
                {i > 0 && <Line inset={16} />}
                <Item title={d.name} description={d.reason} onPress={() => void visit(d.url, notify)} />
              </React.Fragment>
            ))}
          </Panel>
        )}
        <Button
          kind="link"
          icon={ExternalLink}
          label="学校组织机构目录"
          onPress={() => void visit(publicRoot, notify)}
        />
      </Section>
      <Section title="本机记录">
        <Panel>
          <Sub>清除已读、收藏、关注和通知更新缓存，同时关闭自动更新。已加入日历的个人计划会保留。</Sub>
          {confirm ? (
            <>
              <Message warn>确定清除通知记录？此操作无法撤销。</Message>
              <Row>
                <Button label="取消" kind="border" grow onPress={() => ask(false)} />
                <Button
                  label="确认清除"
                  kind="danger"
                  grow
                  testID="notice-clear-confirm"
                  onPress={clear}
                />
              </Row>
            </>
          ) : (
            <Button
              label="清除通知记录"
              testID="notice-clear"
              kind="danger"
              onPress={() => ask(true)}
            />
          )}
        </Panel>
      </Section>
    </Page>
  );
}
