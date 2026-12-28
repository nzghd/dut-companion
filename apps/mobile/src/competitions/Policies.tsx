import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, Platform, View } from 'react-native';
import FileUp from 'lucide-react-native/icons/file-up';
import ListChecks from 'lucide-react-native/icons/list-checks';
import Check from 'lucide-react-native/icons/check';
import Pencil from 'lucide-react-native/icons/pencil';
import Plus from 'lucide-react-native/icons/plus';
import { isDate } from '@dut/domain';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useApp, useNav, type Routes } from '../runtime';
import {
  Page,
  Button,
  Tap,
  Field,
  Tag,
  Chip,
  Section,
  Stack,
  Panel,
  Line,
  Row,
  Txt,
  Sub,
  Message,
  SearchBox,
  useColors,
  useListQuery,
} from '../ui';
import { compact, MAX_LISTS, MAX_ROWS, purposes, type Policy, type Rule } from './model';
import { pickPages } from './reader';
import { readPolicy, summaryFor, notes, ruleLabel, visibleScope } from './policy';

function dateInput(text: string) {
  const d = text.replace(/[^\d]/g, '').slice(0, 8);
  return [d.slice(0, 4), d.slice(4, 6), d.slice(6, 8)].filter(Boolean).join('-');
}
const friendly: Record<string, string> = {
  'future-ai': '未来技术 / 人工智能',
  math: '数学科学学院',
  software: '软件学院',
  other: '其他学院',
};
function Review({
  initial,
  onCancel,
  onDone,
}: {
  initial: Policy;
  onCancel: () => void;
  onDone: () => void;
}) {
  const { state, commit } = useApp();
  const pref = state.competitions;
  const c = useColors();
  const [draft, setDraft] = useState(initial);
  const [date, setDate] = useState(pref.certificate);
  const [year, setYear] = useState(initial.cohort?.toString() || '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [limit, setLimit] = useState(16);
  const [edit, setEdit] = useState<Rule | null>(null);
  const [title, setTitle] = useState('');
  const [level, setLevel] = useState('');
  const [status, setStatus] = useState<'全部' | '有关联' | '未关联'>('全部');
  const { query, setQuery, scrollRef } = useListQuery();
  const result = useMemo(() => summaryFor(draft, isDate(date) ? date : ''), [draft, date]);
  const hasDates = draft.rows.some((r) => r.from || r.through);
  const rows = result.rows.filter(
    (r) =>
      (status === '全部' || result.linked.has(r) === (status === '有关联')) &&
      compact(r.title + ' ' + (r.section || '')).includes(compact(query)),
  );
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      if (edit) {
        setEdit(null);
        setError('');
      } else onCancel();
      return true;
    });
    return () => back.remove();
  }, [edit, onCancel]);
  const field = { backgroundColor: c.tint };
  function begin(r: Rule) {
    setEdit(r);
    setTitle(r.title);
    setLevel(r.level || '');
    setError('');
  }
  function changeRow(row: Rule, drop: boolean) {
    if (
      !drop &&
      (!title.trim() ||
        /https?:|www\.|@|[\\<>]|\d{8,}|身份证|手机号|姓名|学号|联系电话|[\r\n]/i.test(title))
    ) {
      setError('请只填写赛事名称，去掉个人信息和网址。');
      return;
    }
    const next = draft.rows.slice();
    const idx = next.indexOf(row);
    if (drop) {
      if (idx >= 0) next.splice(idx, 1);
    } else {
      const updated = { ...row, title: title.trim(), level: level.trim() || undefined, edited: true };
      if (idx >= 0) next[idx] = updated;
      else next.unshift(updated);
    }
    setDraft({ ...draft, rows: next });
    setEdit(null);
    setError('');
  }
  async function save() {
    if (busy) return;
    if (!draft.label.trim() || /https?:|@|[\\<>]|\d{8,}/i.test(draft.label))
      return setError('请为目录填写简短名称，避免包含个人信息。');
    if (!draft.rows.length) return setError('请至少保留一项竞赛。');
    if (year && !/^20\d\d$/.test(year)) return setError('入学年级应为四位年份。');
    if (hasDates && date && !isDate(date))
      return setError('请填写有效的证书日期，或留空查看各时期目录。');
    const list = { ...draft, label: draft.label.trim(), cohort: year ? Number(year) : null };
    const duplicate = pref.lists.find(
      (p) => p.label === list.label && p.purpose === list.purpose && p.id !== list.id,
    );
    if (duplicate && JSON.stringify(duplicate.rows) !== JSON.stringify(list.rows))
      return setError('已有同名目录，请区分名称，或在原目录中编辑。');
    if (duplicate && pref.lists.some((item) => item.id === draft.id))
      return setError('已有同名目录，请使用不同的名字。');
    if (duplicate) list.id = duplicate.id;
    const lists = [list, ...pref.lists.filter((p) => p.id !== list.id)];
    if (lists.length > MAX_LISTS) return setError('已存 8 份目录，移除不用的目录后可继续导入。');
    setBusy(true);
    const ok = await commit(
      {
        type: 'competitions',
        value: { ...pref, certificate: hasDates ? date : pref.certificate, active: list.id, lists },
      },
      '已按所选目录查找',
    );
    if (ok) onDone();
    else {
      setError('未保存，请检查可用空间后重试。');
      setBusy(false);
    }
  }
  if (edit)
    return (
      <Page
        onBack={() => {
          setEdit(null);
          setError('');
        }}
        title="核对赛事名称"
        footer={<Button label="完成核对" onPress={() => changeRow(edit, false)} />}
      >
        <Panel>
          <Sub>{edit.title ? ruleLabel(edit) : '补充漏识别的名称'}</Sub>
          <Field
            label="赛事名称"
            multiline
            maxLength={150}
            value={title}
            onChangeText={setTitle}
            style={field}
          />
          <Field
            label="目录级别（选填）"
            value={level}
            onChangeText={setLevel}
            maxLength={8}
            style={field}
          />
          <Sub>请只保留赛事名和级别。手动修改会保留核对标记。</Sub>
          {error ? <Sub warn>{error}</Sub> : null}
          <Button
            kind="border"
            label="取消修改"
            onPress={() => {
              setEdit(null);
              setError('');
            }}
          />
          {edit.title ? (
            <Button kind="danger" label="从本次目录移除" onPress={() => changeRow(edit, true)} />
          ) : null}
        </Panel>
      </Page>
    );
  return (
    <Page
      title="核对目录"
      onBack={onCancel}
      scrollRef={scrollRef}
      footer={
        <Stack gap={6}>
          {!!error && <Sub warn>{error}</Sub>}
          <Button
            label="保存并找比赛"
            disabled={busy || !draft.rows.length}
            onPress={() => void save()}
          />
        </Stack>
      }
    >
      <Stack gap={6}>
        <Txt size={24} weight="700" heading>
          {draft.rows.length} 条候选记录
        </Txt>
        <Sub>
          {draft.pages} 页 ·{' '}
          {draft.scans ? '扫描识别 ' + draft.scans + ' 页，请核对名称和级别' : '本机读取'} ·
          保存后可以修改
        </Sub>
      </Stack>
      <Panel>
        <Field
          style={field}
          label="目录名称"
          value={draft.label}
          maxLength={64}
          onChangeText={(label) => setDraft({ ...draft, label })}
        />
        <Stack gap={6}>
          <Txt size={15} weight="600">
            目录用途
          </Txt>
          <Row wrap gap={6}>
            {purposes.map((p) => (
              <Chip
                label={p}
                key={p}
                active={draft.purpose === p}
                onPress={() => setDraft({ ...draft, purpose: p })}
              />
            ))}
          </Row>
        </Stack>
        {draft.kind === 'general' ? (
          <>
            <Field
              label="适用入学年级（选填）"
              style={field}
              placeholder="例如 2024"
              value={year}
              keyboardType="number-pad"
              maxLength={4}
              onChangeText={setYear}
            />
            <Row wrap>
              {Object.entries(friendly).map(([id, label]) => (
                <Chip
                  key={id}
                  label={label}
                  active={draft.faculty === id}
                  onPress={() => setDraft({ ...draft, faculty: draft.faculty === id ? null : id })}
                />
              ))}
            </Row>
          </>
        ) : (
          <Sub>{visibleScope(draft, state.profile)}</Sub>
        )}
        {hasDates ? (
          <>
            <Field
              label="获奖证书日期（选填）"
              keyboardType="number-pad"
              placeholder="YYYY-MM-DD"
              value={date}
              onChangeText={(s) => setDate(dateInput(s))}
              style={field}
            />
            {date ? <Button kind="link" label="查看所有时期" onPress={() => setDate('')} /> : null}
          </>
        ) : null}
        {notes[draft.kind].map((note) => (
          <Sub key={note}>{note}</Sub>
        ))}
      </Panel>
      <Stack gap={10}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Txt heading weight="700" size={19}>
            识别结果
          </Txt>
          {draft.rows.length < MAX_ROWS ? (
            <Button
              kind="link"
              icon={Plus}
              label="补充"
              onPress={() => begin({ title: '', page: 1, edited: true })}
            />
          ) : null}
        </Row>
        <Sub>
          当前 {result.rows.length} 项，{result.linked.size} 条记录涉及 {result.distinct} 个关联赛事，共{' '}
          {result.ids.size} 条赛题或通知。点名称可以修改，未关联项目仍保留在目录中。
        </Sub>
        <SearchBox label="查目录" placeholder="搜索目录中的比赛" value={query} onChange={setQuery} />
        <Row wrap gap={6}>
          {(['全部', '有关联', '未关联'] as const).map((v) => (
            <Chip
              label={v}
              key={v}
              active={status === v}
              onPress={() => {
                setStatus(v);
                setLimit(16);
              }}
            />
          ))}
        </Row>
        <Panel flat>
          {rows.slice(0, limit).map((r, i) => (
            <React.Fragment key={i + '-' + r.title}>
              {!!i && <Line inset={16} />}
              <Tap
                label={'核对 ' + r.title + '，' + ruleLabel(r)}
                onPress={() => begin(r)}
                style={{ padding: 16 }}
              >
                <Row>
                  <Stack gap={5} style={{ flex: 1 }}>
                    <Txt weight="500">{r.title}</Txt>
                    <Sub>{ruleLabel(r)}</Sub>
                    {result.refs.has(r) && <Tag>关联 {result.refs.get(r)!.length} 条</Tag>}
                  </Stack>
                  <Pencil size={16} color={c.muted} />
                </Row>
              </Tap>
            </React.Fragment>
          ))}
          {!rows.length && (
            <View style={{ padding: 16 }}>
              <Sub>暂无此类条目，试试切换范围或清空关键词。</Sub>
            </View>
          )}
        </Panel>
        {rows.length > limit && (
          <Button label="查看更多条目" kind="soft" onPress={() => setLimit((n) => n + 20)} />
        )}
      </Stack>
      <Button label="放弃本次修改" kind="link" onPress={onCancel} />
    </Page>
  );
}
export function Policies({ route }: NativeStackScreenProps<Routes, 'Policies'>) {
  const { state, commit } = useApp();
  const c = useColors(),
    nav = useNav();
  const pref = state.competitions;
  const [paste, setPaste] = useState(false);
  const [input, setInput] = useState('');
  const [review, setReview] = useState<Policy | null>(null);
  const [progress, setProgress] = useState('');
  const [error, setError] = useState('');
  const [remove, setRemove] = useState('');
  const abort = useRef<AbortController | null>(null);
  const { scrollRef } = useListQuery();
  useEffect(() => () => abort.current?.abort(), []);
  function fail(e: unknown) {
    setError(e instanceof Error ? e.message : '读取未完成，请检查文件后重试。');
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }
  async function choose() {
    if (abort.current) return;
    const job = new AbortController();
    abort.current = job;
    setError('');
    setProgress('请选择本机的 PDF 文件');
    setRemove('');
    try {
      const pages = await pickPages(job.signal, setProgress);
      if (pages && !job.signal.aborted) setReview(readPolicy(pages));
    } catch (e) {
      if (!job.signal.aborted) fail(e);
    } finally {
      if (abort.current === job) {
        setProgress('');
        abort.current = null;
      }
    }
  }
  function showSelected() {
    nav.popTo('Competitions', { picked: route.key });
  }
  async function chooseExisting(id: string | null) {
    if (await commit({ type: 'competitions', value: { ...pref, active: id } })) showSelected();
  }
  async function discard(id: string) {
    const lists = pref.lists.filter((p) => p.id !== id);
    const active = id === pref.active ? null : pref.active;
    if (
      await commit(
        {
          type: 'competitions',
          value: {
            ...pref,
            lists,
            active,
            certificate: lists.some((l) => l.rows.some((r) => r.from || r.through))
              ? pref.certificate
              : '',
          },
        },
        '已移除目录',
      )
    )
      setRemove('');
  }
  if (review) return <Review initial={review} onCancel={() => setReview(null)} onDone={showSelected} />;
  return (
    <Page title="我的竞赛目录" scrollRef={scrollRef}>
      <Stack gap={8}>
        <Txt size={24} weight="700" heading>
          按自己的目录找比赛
        </Txt>
        <Sub>
          导入学院推免细则、竞赛认定表或奖学金目录。选择含赛事名的文件，避开带姓名和学号的公示名单。
        </Sub>
      </Stack>
      {error ? <Message warn>{error}</Message> : null}
      <Panel>
        {progress ? (
          <Stack gap={12}>
            <Row>
              <ActivityIndicator color={c.accent} />
              <Txt style={{ flex: 1 }} weight="500">
                {progress}
              </Txt>
            </Row>
            <Sub>文字和扫描图片均在本机处理。请保持页面打开。</Sub>
            <Button
              kind="border"
              label="取消导入"
              onPress={() => {
                abort.current?.abort();
                abort.current = null;
                setProgress('');
              }}
            />
          </Stack>
        ) : (
          <>
            <Button icon={FileUp} label="选择 PDF" onPress={() => void choose()} />
            <Sub>单份最多 16 MB、50 页。支持扫描件，识别后可以校对。</Sub>
            <Line />
            <Button
              icon={ListChecks}
              kind="link"
              label={paste ? '收起粘贴' : '粘贴赛事名单'}
              onPress={() => {
                setError('');
                setPaste(!paste);
              }}
            />
            {paste && (
              <>
                <Field
                  multiline
                  label="每行一个比赛名称"
                  placeholder={'华为 ICT 大赛\n全国大学生数学建模竞赛'}
                  value={input}
                  maxLength={18000}
                  onChangeText={setInput}
                  style={{ backgroundColor: c.tint, minHeight: 116, textAlignVertical: 'top' }}
                />
                <Button
                  label="识别名单"
                  disabled={!input.trim()}
                  kind="soft"
                  onPress={() => {
                    try {
                      setError('');
                      setReview(readPolicy([{ page: 1, text: input, scan: false }]));
                    } catch (e) {
                      fail(e);
                    }
                  }}
                />
              </>
            )}
          </>
        )}
      </Panel>
      {!progress && pref.lists.length > 0 ? (
        <Section title="已保存的目录">
          <Stack gap={12}>
            {pref.lists.map((list) => (
              <Panel key={list.id}>
                <Row>
                  <Txt size={17} weight="600" style={{ flex: 1 }}>
                    {list.label}
                  </Txt>
                  {pref.active === list.id && <Check color={c.accent} size={20} />}
                </Row>
                <Sub>
                  {list.purpose} · {list.rows.length} 项 · {visibleScope(list, state.profile)}
                </Sub>
                {remove === list.id ? (
                  <>
                    <Sub warn>移除后不会删除原 PDF、收藏或个人计划。</Sub>
                    <Row>
                      <Button label="取消" kind="border" grow onPress={() => setRemove('')} />
                      <Button
                        label="确认移除"
                        kind="danger"
                        grow
                        onPress={() => void discard(list.id)}
                      />
                    </Row>
                  </>
                ) : (
                  <Row wrap gap={8}>
                    <Button
                      label={pref.active === list.id ? '按此查找' : '使用目录'}
                      kind="soft"
                      onPress={() => void chooseExisting(list.id)}
                    />
                    <Button
                      label="查看与编辑"
                      kind="link"
                      onPress={() => {
                        setError('');
                        setReview(list);
                      }}
                    />
                    <Button label="移除" kind="link" onPress={() => setRemove(list.id)} />
                  </Row>
                )}
              </Panel>
            ))}
            {pref.active && (
              <Button label="暂停使用目录" kind="link" onPress={() => void chooseExisting(null)} />
            )}
          </Stack>
        </Section>
      ) : null}
      <Sub>
        只保留你确认的目录条目和匹配条件。原文件和识别全文不保存，也不上传。名称关联只用于找比赛，最终认定请向学院核实。
      </Sub>
    </Page>
  );
}
