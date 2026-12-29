import { ict } from './school';
import { useState } from 'react';
import { beijingDate } from '@dut/domain';
import BookmarkCheck from 'lucide-react-native/icons/bookmark-check';
import CalendarPlus from 'lucide-react-native/icons/calendar-plus';
import ExternalLink from 'lucide-react-native/icons/external-link';
import Copy from 'lucide-react-native/icons/copy';
import { useApp, useNav } from '../runtime';
import { launcher } from '../platform/browse';
import { participation } from './catalogue';
import {
  Button,
  Favorite,
  Line,
  Message,
  Page,
  Panel,
  Row,
  Section,
  Stack,
  Sub,
  Tag,
  Txt,
} from '../ui';
import {
  approvedContestLink,
  contestTask,
  findContest,
  fit,
  linksFor,
  matchRules,
  phase,
  quota,
  updated,
} from './catalogue';
import { activeList, applicableRows, type Contest } from './model';
import { notes, ruleLabel, visibleScope } from './policy';

export function PolicyEvidence({ contest }: { contest: Contest | 'mcm27' }) {
  const { state } = useApp(),
    nav = useNav();
  const pref = state.competitions;
  const list = activeList(pref);
  if (!list)
    return contest === 'mcm27' ? null : (
      <Panel>
        <Txt weight="600">学院认定待核对</Txt>
        <Sub>导入所在专业、年级的推免或奖学金目录，可核对赛事名与页码。</Sub>
        <Button label="按 PDF 找比赛" kind="soft" onPress={() => nav.push('Policies')} />
      </Panel>
    );
  const rows = applicableRows(list, pref.certificate);
  const hits = matchRules(rows, contest);
  const otherDate = !hits.length && matchRules(list.rows, contest).length > 0;
  const scope = visibleScope(list, state.profile);
  return (
    <Section title="目录依据" action="管理目录" onPress={() => nav.push('Policies')}>
      <Panel>
        <Txt weight="600">{list.label}</Txt>
        <Sub warn={scope.includes('不符')}>
          {list.purpose} · {scope}
        </Sub>
        {hits.map(({ basis, rule }, i) => (
          <Stack gap={6} key={i}>
            <Line />
            <Row wrap>
              <Tag kind={basis === '同名' ? 'accent' : 'warn'}>{basis}关联</Tag>
              <Txt weight="500">{rule.title}</Txt>
            </Row>
            <Sub>{ruleLabel(rule)}</Sub>
          </Stack>
        ))}
        <Message warn>
          {hits.length
            ? '名称关联仅供查找。具体赛题、参赛资格、获奖级别和贡献认定请核对学院原文。'
            : otherDate
              ? '仅在其他证书日期范围找到记录，请核对日期。'
              : '当前目录未匹配，可能存在简称或识别遗漏，仍需查阅原文。'}
        </Message>
        {hits.length > 0 && notes[list.kind].map((s) => <Sub key={s}>{s}</Sub>)}
      </Panel>
    </Section>
  );
}
const money = (v: number) => '¥' + v.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
export function prize(c: Contest) {
  if (c.cny != null) return money(c.cny) + (c.scope ? ' · ' + c.scope : '');
  if (c.prizeMode === 'withhold') return '金额暂不采用';
  if (c.sourcePrize) return c.sourcePrize;
  return '奖金待核对';
}
export const computeLabel = { self: '可能需自备算力', low: '算力要求较低', provided: '有算力支持' };
export function Detail({ id }: { id: string }) {
  const { state, commit, clock, notify, today } = useApp();
  const nav = useNav();
  const [web, setWeb] = useState('');
  const [saving, setSaving] = useState(false);
  const c = findContest(id);
  if (!c)
    return (
      <Page title="赛事已撤下">
        <Message warn>该赛事已从索引移除，个人计划仍会保留。</Message>
      </Page>
    );
  const status = phase(c, today);
  const rules = participation(c);
  const pref = state.competitions;
  const score = fit(c, pref, today);
  const ratio = quota(c, today);
  const entry = 'contest:' + id;
  const saved = state.tasks.find((t) => t.sourceId === 'contest-' + id);
  const task = contestTask(c, today);
  async function plan(row: Contest) {
    if (saved) {
      nav.push('Editor', { taskId: saved.id });
      return;
    }
    const latest = contestTask(row, beijingDate(clock.now()));
    if (!task || !latest) {
      nav.push('Editor', { origin: entry, title: '复核 · ' + row.title });
      return;
    }
    setSaving(true);
    const next = await commit({ type: 'add', task: latest }, '已加入个人计划，尚未报名');
    setSaving(false);
    const created = next?.tasks.find((t) => t.sourceId === latest.sourceId);
    if (created) nav.push('Editor', { taskId: created.id });
  }
  async function open(url: string, copy = false) {
    const message =
      copy && approvedContestLink(id, url)
        ? await launcher.copyText(url)
        : await launcher.contest(id, url);
    setWeb(message);
    notify(message);
  }
  return (
    <Page
      title="赛事详情"
      right={<Favorite entry={entry} />}
      footer={
        <Row>
          {c.url && (
            <Button
              label="赛事主页"
              icon={ExternalLink}
              kind="border"
              grow
              onPress={() => void open(c.url!)}
            />
          )}
          <Button
            label={saved ? '查看计划' : task ? '加入计划' : '个人复核'}
            disabled={saving}
            icon={saved ? BookmarkCheck : CalendarPlus}
            grow
            onPress={() => void plan(c)}
          />
        </Row>
      }
    >
      <Stack gap={10}>
        <Row wrap gap={6}>
          <Tag kind={status === '报名候选' ? 'accent' : status === '已截止' ? 'muted' : 'warn'}>
            {status}
          </Tag>
          <Tag kind="blue">{c.category}</Tag>
          <Tag kind="muted">
            {c.mode} · {c.region}
          </Tag>
        </Row>
        <Txt size={23} weight="700" heading selectable>
          {c.title}
        </Txt>
        <Sub>
          {c.org || '主办方待核对'}
          {c.city && c.city !== c.mode ? ' · ' + c.city : ''}
        </Sub>
      </Stack>
      {rules && (
        <Panel>
          <Txt weight="600" size={16}>
            参赛资格与组队
          </Txt>
          <Sub warn>{rules.scope}</Sub>
          <Sub>{rules.detail}</Sub>
          <Button
            kind="soft"
            icon={ExternalLink}
            label="核对主办方参赛规则"
            onPress={() => void open(rules.url)}
          />
          <Sub>核对日期 {rules.reviewed} · 报名候选仅表示赛事时间可能合适。</Sub>
        </Panel>
      )}
      <Panel>
        <Stack gap={5}>
          <Sub>收录的截止日</Sub>
          <Txt size={23} weight="600" tone={status === '报名候选' ? 'accent' : 'ink'}>
            {c.deadline || '日期待核对'}
          </Txt>
          {c.deadline === today && <Sub warn>今日截止，请先核对当地时间和时区。</Sub>}
          <Sub>
            开始 {c.start || '待核'}　结束 {c.end || '待核'}
          </Sub>
        </Stack>
        <Line />
        <Sub warn={status === '需晋级'}>
          {status === '需晋级'
            ? '当前为后续轮次，仅供已晋级队伍核对。'
            : status === '已截止'
              ? '已归档，可复盘赛制和奖项。'
              : status === '练习评测'
                ? '练习或赛后评测，不能据此判断正式报名时间。'
                : '索引按北京时间比较日期，请核对原站时区、报名和提交截止。加入计划不会代为报名。'}
        </Sub>
        {!!c.corrected && <Sub>已采用核验记录更正的赛程。</Sub>}
        {!rules && c.category === '黑客松' && (
          <Sub>
            组队规则待核对。请在主办方的 Rules 或 Eligibility 中查居住地、年龄、团队人数与跨校限制。
          </Sub>
        )}
      </Panel>
      <PolicyEvidence contest={c} />
      <Section title="奖励与参与情况">
        <Panel>
          <Sub>
            {c.prizeMode === 'verified'
              ? '已核对的奖金口径'
              : c.prizeMode === 'originalCurrency'
                ? '原币或估值 · 不折算'
                : '来源字段 · 需复核'}
          </Sub>
          <Txt weight="600" size={18} selectable>
            {prize(c)}
          </Txt>
          {c.pool && (
            <Sub>
              {c.pool.name} 共 {c.pool.parts} 道题共享 {money(c.pool.cny)}，本题金额已包含在总池中。
            </Sub>
          )}
          {c.tiers?.map(([n, v], i) => (
            <Row key={i} style={{ justifyContent: 'space-between' }}>
              <Sub>
                第 {i + 1} 档 · {n} 队
              </Sub>
              <Txt weight="500">{money(v)} / 队</Txt>
            </Row>
          ))}
          {c.slots != null && <Sub>计划奖金名额 {c.slots} 席，实际发放以赛事公示为准。</Sub>}
          <Line />
          {c.board ? (
            <>
              <Txt weight="600">
                {c.board.stage}榜 · {c.checked}
              </Txt>
              <Sub>
                注册 {c.board.registered} 队 · 上榜 {c.board.rank} 队
                {c.board.positive != null ? ' · 正分 ' + c.board.positive + ' 队' : ''}
              </Sub>
              <Sub>
                {ratio != null
                  ? '名额 / 当日上榜队数 ' + (100 * ratio).toFixed(2) + '%，不能据此推算个人获奖概率。'
                  : '榜单是历史快照，不用旧排名估算今天的机会。'}
              </Sub>
            </>
          ) : (
            <Sub>
              {c.listed != null ? '平台参与数 ' + c.listed + '，统计单位待核。' : '平台参与数暂缺。'}
            </Sub>
          )}
          {c.counts && (
            <Stack gap={5}>
              <Txt weight="600">国赛公示获奖 {c.awarded} 队</Txt>
              <Sub>
                {c.counts.map((n, i) => ['一等', '二等', '三等', '优秀'][i] + ' ' + n).join(' · ')}
              </Sub>
            </Stack>
          )}
          {c.final ? (
            <>
              <Txt weight="600">{c.final.stage}</Txt>
              <Sub>
                终榜 {c.final.teams} 队 · 获奖 {c.final.winners} 队 · 历史比例{' '}
                {((100 * c.final.winners) / c.final.teams).toFixed(1)}%
              </Sub>
            </>
          ) : (
            <Sub>缺少可比的完整终榜，暂不计算获奖率。</Sub>
          )}
          {c.flags?.map((f) => (
            <Sub key={f} warn>
              {f}
            </Sub>
          ))}
        </Panel>
      </Section>
      <Section title="适合我吗">
        <Panel>
          {c.tags?.length ? (
            <Row wrap gap={5}>
              {c.tags.map((t) => (
                <Tag key={t} kind="blue">
                  {t}
                </Tag>
              ))}
            </Row>
          ) : null}
          <Txt weight="600">
            {computeLabel[c.compute]}
            {c.beginner ? ' · 有入门线索' : ''}
          </Txt>
          <Sub>算力和入门标签来自平台信息，具体配额、资格请看赛规。</Sub>
          <Sub>{c.job?.note || '实习、面试和录用权益暂无独立依据。'}</Sub>
          <Line />
          <Txt weight="600">
            {pref.focus}偏好 ·{' '}
            {score.known ? '参考范围 ' + score.lower + '–' + score.upper : '线索不足'}
          </Txt>
          <Sub>
            {score.hit.length ? '匹配兴趣 ' + score.hit.join('、') + '。' : ''}已知指标占 {score.known}
            %。范围按兴趣、已核奖金、就业机会和当日名额比估算，未知项保留上下限。仅供排序。
          </Sub>
        </Panel>
      </Section>
      <Section title="来源与核验">
        <Panel>
          <Sub>AI Contest Hub · 索引 {updated}</Sub>
          {id === 'cannjudge-ictcompetition' && (
            <>
              <Sub>{ict.note}</Sub>
              <Button
                label="查看大工第十一届通知"
                kind="soft"
                onPress={() => void launcher.open(ict, true).then(notify)}
              />
            </>
          )}
          <Sub>
            {c.checked
              ? '附核验记录 ' + c.checked + '，动态信息可能已变。'
              : '仅收录来源信息，未独立核验。'}
          </Sub>
          {linksFor(c).map(([label, url]) => (
            <Stack key={url} gap={4}>
              <Line />
              <Txt size={14} selectable>
                {url}
              </Txt>
              <Row wrap>
                <Button
                  label={label === '赛事主页' ? '打开原站' : label}
                  icon={ExternalLink}
                  kind="link"
                  onPress={() => void open(url)}
                />
                <Button
                  label="复制链接"
                  icon={Copy}
                  kind="link"
                  a11y={'复制' + label + '链接'}
                  onPress={() => void open(url, true)}
                />
              </Row>
            </Stack>
          ))}
          {!c.url && <Sub warn>来源只有未经验证的短链接，已停用跳转。请按赛事名向主办方核对。</Sub>}
          {web ? <Sub>{web}</Sub> : null}
        </Panel>
      </Section>
      <Button label="反馈此条目的问题" kind="link" onPress={() => nav.push('Correct', { entry })} />
    </Page>
  );
}
