// Offline, one-way conversion of public facts. Never evaluate the input project's code.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const destination = fileURLToPath(new URL('../apps/mobile/src/competitions/', import.meta.url));
const goodDate = (d) =>
  typeof d === 'string' &&
  /^\d{4}-\d\d-\d\d$/.test(d) &&
  Number.isFinite(Date.parse(d)) &&
  new Date(d).toISOString().startsWith(d);
const natural = (n) => Number.isSafeInteger(n) && n >= 0;
const total = (a) => a.reduce((n, v) => n + v, 0);
const keep = (obj) =>
  Object.fromEntries(
    Object.entries(obj).filter(([, v]) => v != null && v !== '' && (!Array.isArray(v) || v.length)),
  );
function text(x, limit = 180) {
  assert(
    typeof x === 'string' &&
      x.trim().length &&
      x.length <= limit &&
      !/[\x00-\x1f\x7f]|[a-z]:\\|@[\w.-]+\.[a-z]{2,}/i.test(x),
    'invalid text field',
  );
  return x.trim();
}
function url(raw) {
  if (raw === 'http://t.cn/AXYaeQSu') return null;
  const u = new URL(text(raw, 350));
  assert(
    /^https:\/\/[a-z0-9.-]+\.[a-z]{2,}(?:[/?#]|$)/i.test(raw) &&
      u.protocol === 'https:' &&
      !u.port &&
      !u.username &&
      !u.password &&
      !/[\\\s]/.test(raw) &&
      !/(^|\.)(local|localhost|invalid|example|internal|test|t\.cn|bit\.ly)$/i.test(u.hostname) &&
      [...u.searchParams.keys()].every((k) =>
        ['orgid', 'competition', 'intent', 'id', 'channelCode', 'wj_lang'].includes(k),
      ),
    'review public link ' + u.hostname,
  );
  return raw;
}
function unique(rows) {
  const entries = new Map(rows.map((x) => [x.id, x]));
  assert.equal(entries.size, rows.length, 'duplicate id');
  return entries;
}
function auditAwards(e, r) {
  if (e.tiers) {
    assert(
      e.tiers.length && e.tiers.every((t) => t.length === 2 && t.every((n) => natural(n) && n > 0)),
    );
    assert.deepEqual(e.tiers, r.tiers);
    assert.equal(total(e.tiers.map((t) => t[0] * t[1])), r.cny);
    assert.equal(total(e.tiers.map((t) => t[0])), r.cashSlots);
  }
  if (e.cny != null) assert.equal(e.cny, r.cny);
  if (e.counts) {
    assert(e.counts.length === 4 && e.counts.every(natural));
    assert.deepEqual(e.counts, r.counts);
    assert.equal(total(e.counts), r.awardedTeams);
  }
  if (e.board) {
    const b = e.board;
    assert(
      b.page > 0 &&
        b.size > 0 &&
        b.last.length <= b.size &&
        b.last.length > 0 &&
        b.rank <= b.registered,
    );
    assert.equal((b.page - 1) * b.size + b.last.length, b.rank);
    assert.equal(r.effectiveTeams, b.rank);
    assert.equal(
      r.board.positive,
      b.last[0] > 0 ? b.rank - b.last.filter((n) => n === 0).length : null,
    );
  }
  if (e.final) {
    assert(e.final.complete !== false);
    const bad = new Set(e.final.scores.filter((x) => x.dq).map((x) => x.id));
    const qualified = new Set(
      e.final.scores.filter((x) => x.id && !bad.has(x.id) && Number.isFinite(x.score)).map((x) => x.id),
    );
    assert(e.final.winners.every((id) => qualified.has(id)) && qualified.size > 0);
    assert.equal(r.history.teams, qualified.size);
    assert.equal(r.history.winners, new Set(e.final.winners).size);
  }
}
const areas = [
  ['计算机视觉', /图像|视觉|目标检测|分割|航拍|computer vision|\bCV\b/i],
  ['自然语言处理', /自然语言|文本|共指|NLP|语义匹配/i],
  ['大模型', /大模型|LLM|语言模型|生成式/i],
  ['多模态', /多模态|multimodal/i],
  ['智能体', /智能体|agent\b/i],
  ['机器人', /机器人|具身|robot/i],
  ['视频', /视频|video/i],
  ['推荐算法', /推荐算法|推荐系统|recommendation/i],
  ['数据分析', /数据分析|时序|预测|forecast/i],
  ['工业', /钢铁|制造|工程|工业/],
  ['医疗', /医学|医疗|临床|病理|health/i],
  ['低代码', /low\/no code|无代码|低代码/i],
];
export function convert(source, report, evidence) {
  assert(source.total === source.competitions.length && source.total > 0);
  assert(
    goodDate(source.updated) &&
      report.updated === source.updated &&
      report.checked === evidence.checked &&
      goodDate(report.day),
  );
  const all = unique(source.competitions),
    rows = unique(report.rows);
  assert.equal(all.size, rows.size);
  for (const id of Object.keys(evidence.records)) assert(all.has(id));
  for (const [key, p] of Object.entries(evidence.pools)) {
    const members = Object.entries(evidence.records).filter(([, e]) => e.pool === key);
    assert.equal(members.length, p.parts);
    assert.equal(total(members.map(([id]) => rows.get(id).cny)), p.cny);
  }
  const items = source.competitions.map((a) => {
    const id = a.id,
      r = rows.get(id);
    assert(/^[a-zA-Z0-9_-]{1,90}$/.test(id) && r && r.name === a.name && r.url === a.official_url, id);
    const e = Object.hasOwn(evidence.records, id) ? evidence.records[id] : null;
    assert.equal(Boolean(e), Boolean(r.checked), id + ' evidence');
    if (e) {
      assert(
        e.name === a.name && e.url === a.official_url && (!e.seasonEnd || a.deadline === e.seasonEnd),
        id + ' season mismatch',
      );
      assert(
        goodDate(r.checked) &&
          r.checked === (e.checked || evidence.checked) &&
          Object.keys(e.refs).length,
      );
      assert.deepEqual(e.refs, r.refs);
      assert.deepEqual(e.pool ? evidence.pools[e.pool] : null, r.pool);
      assert.deepEqual(e.job || null, r.job);
      auditAwards(e, r);
    } else {
      assert(
        r.cny == null &&
          !r.pool &&
          !r.history &&
          !r.board &&
          !r.job &&
          !r.tiers &&
          !r.counts &&
          r.cashSlots == null,
      );
    }
    assert.deepEqual(
      keep(r.dates),
      keep({ start: a.start, deadline: a.deadline, end: a.end, ...e?.dates }),
    );
    assert(
      Object.values(r.dates).every((d) => !d || goodDate(d)),
      id + ' date',
    );
    assert(['线上', '线下', '混合'].includes(a.mode) && ['国内', '国际'].includes(a.region));
    assert(['provided', 'low', 'self'].includes(a.compute.status));
    assert(['verified', 'withhold', 'source', 'originalCurrency'].includes(r.prizeMode));
    assert(r.cny == null || natural(r.cny));
    assert(r.participants == null || (natural(r.participants) && a.participants === r.participants));
    const words = [a.name, a.tags?.join(' '), a.description].join(' ');
    const tags = [
      ...new Set([
        ...(a.tags || []).map((t) => text(t, 50)),
        ...areas.filter(([, re]) => re.test(words)).map(([t]) => t),
      ]),
    ];
    const refs = Object.entries(r.refs)
      .map(([label, href]) => [text(label, 25), url(href)])
      .filter((x) => x[1]);
    const sourcePrize =
      r.prizeMode === 'source' || r.prizeMode === 'originalCurrency' ? r.prizeDetails || a.prize : null;
    const entry = keep({
      id,
      title: text(a.name),
      url: url(a.official_url),
      org: a.organizer ? text(a.organizer) : null,
      category: text(a.type),
      tags,
      mode: a.mode,
      region: a.region,
      city: a.city ? text(a.city) : null,
      compute: a.compute.status,
      ...keep(r.dates),
      signup: a.signup,
      openTo: e?.openUntil,
      practice: e?.practice || /练习赛|赛后评测|挑战Baseline/.test(a.name) || undefined,
      restricted: (/决赛|复赛|半决赛|晋级赛|总赛/.test(a.name) && !/初赛/.test(a.name)) || undefined,
      checked: r.checked,
      refs,
      flags: r.flags.filter((s) => !/后续轮次|动态榜单/.test(s)).map((s) => text(s)),
      corrected: Object.keys(e?.dates || {}).filter((k) => a[k] !== r.dates[k]).length || undefined,
      prizeMode: r.prizeMode,
      sourcePrize: sourcePrize ? text(sourcePrize, 200) : null,
      cny: r.cny,
      scope: r.scope ? text(r.scope) : null,
      pool: r.pool ? { name: text(r.pool.name), cny: r.pool.cny, parts: r.pool.parts } : null,
      tiers: r.tiers,
      slots: r.cashSlots,
      listed: r.participants,
      counts: r.counts,
      awarded: r.awardedTeams,
      board: r.board
        ? {
            stage: text(r.board.stage),
            registered: r.board.registered,
            rank: r.board.rank,
            positive: r.board.positive,
          }
        : null,
      final: r.history
        ? { stage: text(r.history.stage), teams: r.history.teams, winners: r.history.winners }
        : null,
      job: r.job ? { level: r.job.level, note: text(r.job.text) } : null,
      beginner: /入门|新手|零基础|beginner friendly|低代码|low\/no code/i.test(words) || undefined,
    });
    return entry;
  });
  const snapshot = { updated: source.updated, items };
  assert(
    !/file:\/\/|[A-Z]:\\{2}|xwechat_files|wxid_|(?:token|secret|password|sessionid)=/i.test(
      JSON.stringify(snapshot),
    ),
  );
  return snapshot;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dir = process.argv[2];
  assert(dir, 'node scripts/import-contests.mjs <contest-verifier>');
  const read = (name) =>
    JSON.parse(readFileSync(join(dir, name + '.json'), 'utf8').replace(/^\uFEFF/, ''));
  const snapshot = convert(read('source'), read('report'), read('evidence'));
  const raw = JSON.stringify(snapshot) + '\n';
  mkdirSync(destination, { recursive: true });
  const out = join(destination, 'catalogue.json');
  if (process.argv.includes('--check'))
    assert.equal(readFileSync(out, 'utf8').replace(/\r\n/g, '\n'), raw);
  else writeFileSync(out, raw);
  console.log(
    'Snapshot',
    snapshot.updated,
    snapshot.items.length,
    'reviewed',
    snapshot.items.filter((c) => c.checked).length,
    'sha256',
    createHash('sha256').update(raw).digest('hex'),
  );
}
