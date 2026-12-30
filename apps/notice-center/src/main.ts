import { addDays, beijingDate, isDate } from '../../../packages/domain/src/dates';
import { parseBeijingTime } from '../../../packages/domain/src/reminderTime';
import {
  editionFor,
  evidenceStatus,
  exchange,
  modeling,
  phase,
  provision,
  timing,
  nextBoundary,
} from '../../../packages/content/src/notices/editions';
import { activeDue } from '../../../packages/content/src/notices/registration';
import {
  byHost,
  channels,
  directory,
  topics,
  type Topic,
} from '../../../packages/content/src/notices/sources';
import {
  checkFeed,
  collect,
  withSaved,
  defaults,
  filter,
  initialFilters,
  mark,
  marked,
  modes,
  preferences,
  stats,
  statusName,
  toggle,
  wxLink,
  type Filters,
  type Notice,
  type Preferences,
} from '../../../packages/content/src/notices/model';
import {
  calendarFile,
  dateLabel,
  focusFilter,
  important,
  linkLabel,
  metadata,
  noticeDay,
  planFor,
  watchSummary,
} from '../../../packages/content/src/notices/actions';
import snapshot from '../../../packages/content/src/notices/snapshot.json';
import { icon } from './icons';

const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const q = el<HTMLInputElement>('q');
const modal = el<HTMLDialogElement>('dialog');
const local = location.protocol === 'file:';
const prefKey = 'dut-public-notices:v1';
const esc = (s: string) =>
  s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
const today = () => beijingDate(Date.now());
let db = checkFeed(snapshot),
  all = collect(db),
  p = defaults(),
  f = initialFilters(),
  limit = 18,
  student = true,
  loading = false;
let memory = false;
try {
  p = preferences(JSON.parse(localStorage.getItem(prefKey) || 'null'));
} catch {
  memory = true;
}
all = withSaved(all, p);
function save(n: Preferences) {
  p = preferences(n);
  try {
    localStorage.setItem(prefKey, JSON.stringify(p));
    memory = false;
  } catch {
    memory = true;
  }
}
const pressed = (b: boolean) => 'aria-pressed="' + b + '"';
const ext = (url: string, title: string) =>
  `<a href="${esc(url)}" class="btn" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">${title}${icon('external', 15)}</a>`;
const button = (action: string, label: string, cls = '', value = '', attr = '') =>
  `<button type="button" data-do="${action}" data-value="${esc(value)}" class="${cls}" ${attr}>${label}</button>`;
const flag = (topic: Topic) => `<span class="flag k${topics.indexOf(topic)}">${topic}</span>`;
const get = (n: Notice) => String(all.indexOf(n));
const visible = () =>
  filter(
    f.mode === '最新' && student && !f.q && !f.topic && !f.host && !f.grade && !f.major && !f.area
      ? focusFilter(all, true, p)
      : all,
    f,
    p,
    today(),
  );
const followed = (host: string) =>
  button(
    'followHost',
    p.follows.includes(host) ? icon('check', 15) + '已关注' : icon('plus', 15) + '关注',
    'soft smallbtn',
    host,
    pressed(p.follows.includes(host)),
  );
let selected: Notice | undefined;
let noticeMessage = '';
let toastTimer: number;
function flash(s: string) {
  clearTimeout(toastTimer);
  const box = el('toast');
  box.textContent = s;
  if (modal.open) modal.appendChild(box);
  else document.body.appendChild(box);
  toastTimer = window.setTimeout(() => {
    box.textContent = '';
  }, 3200);
}
function dialog(title: string, html: string, reset = true) {
  el('heading').textContent = title;
  el('sheet').innerHTML = html;
  if (!modal.open) modal.showModal();
  if (reset) modal.scrollTop = 0;
}
function storeSaved(n: Notice) {
  save(mark(p, n, 'saved', !marked(n, p.saved)));
  render();
  if (modal.open) detail(n, false);
  flash((marked(n, p.saved) ? '已收藏' : '已移出收藏') + (memory ? ' · 仅本次有效' : ''));
}
function dueLine(n: Notice) {
  const edition = editionFor(n);
  if (edition) {
    if (evidenceStatus(n) !== 'verified') return '<span class="punch">报名信息待复核</span>';
    const status = phase(edition, Date.now());
    if (status === 'closed') return '<span class="muted">报名已截止</span>';
    if (status === 'upcoming') return '<span class="muted">报名尚未开始</span>';
    return (
      '<span class="punch">' +
      dateLabel(edition.day, today()) +
      ('time' in edition ? ' ' + edition.time : '') +
      ' 截止</span>'
    );
  }
  if (!n.due) return n.multiple ? '<span class="punch">日期有差异</span>' : '';
  const d = n.due;
  return `<span class="${d >= today() ? 'punch' : 'muted'}">${dateLabel(d, today())}${d < today() ? '已过' : '截止'} · 待核对</span>`;
}
function render(reset = false) {
  const day = today();
  const data = stats(db);
  if (reset) {
    limit = 18;
    document.scrollingElement?.scrollTo(0, 0);
  }
  const active = !!(f.area || f.grade || f.major || f.host || !student);
  el('sub').textContent = '大工同行 · ' + data.units + ' 个校方站点';
  el('filter').innerHTML = icon('filter', 17) + (active ? '已筛选' : '筛选');
  el('modes').innerHTML = modes.map((t) => button('mode', t, '', t, pressed(f.mode === t))).join('');
  const pos = el('topics').scrollLeft;
  el('topics').innerHTML = ['', ...topics]
    .map((t) => button('topic', t || '全部主题', '', t, pressed(f.topic === t)))
    .join('');
  el('topics').scrollLeft = pos;
  const rows = visible(),
    hidden = Math.max(0, rows.length - limit);
  const tags = [byHost.get(f.host), f.area, f.grade && f.grade + '级', f.major]
    .filter(Boolean)
    .map((t) => esc(t!))
    .join(' · ');
  const has = active || f.topic || f.q || f.mode !== '最新';
  const cur = day === noticeDay(data.latest) ? '今天' : dateLabel(noticeDay(data.latest), day);
  el('summary').innerHTML =
    `<div class="between"><span>${rows.length} 条${tags ? ' · ' + tags : student && f.mode === '最新' && !f.q && !f.topic ? ' · 学生优先' : ''} · ${cur}更新</span>${has ? button('reset', '清除筛选') : button('manage', icon('bell', 15) + '我的关注')}</div>${noticeMessage ? '<div class="alert">' + esc(noticeMessage) + '</div>' : ''}${memory ? '<div class="alert">本次浏览无法持久化，收藏与已读只在当前窗口有效。</div>' : ''}${data.success < channels.length ? '<div class="alert">部分栏目更新失败。可在来源页核对各条记录的更新时间。</div>' : ''}`;
  el('stream').innerHTML = rows.length
    ? `<div class="list">${rows
        .slice(0, limit)
        .map((n) => {
          const saved = marked(n, p.saved),
            read = marked(n, p.read);
          return `<div class="row ${read ? 'read' : ''}">
 <button class="view" data-do="open" data-value="${get(n)}">
 <span class="byline">${read ? '' : '<span aria-label="未读" class="dot"></span>'}${flag(n.topic)}${important(n, day) && !n.due ? '<span class="blue">重点</span>' : ''}<time>${dateLabel(n.date, day)}</time></span>
 <span class="title">${esc(n.title)}</span>
 <span class="byline"><span>${metadata(n)}</span>${dueLine(n)}${n.archived ? '<span class="punch">收藏留存</span>' : n.refs[0].state !== 'ok' ? '<span class="punch">上次记录</span>' : ''}</span></button>
 ${button('star', icon('star', 19, saved), 'star' + (saved ? ' active' : ''), get(n), pressed(saved) + ' aria-label="' + (saved ? '取消收藏' : '收藏') + ' ' + esc(n.title) + '"')}</div>`;
        })
        .join(
          '',
        )}</div>${hidden ? button('more', '再看 ' + Math.min(18, hidden) + ' 条' + icon('right', 16), 'more') : ''}`
    : `<div class="panel empty"><div class="icon">${icon('inbox', 23)}</div><h2>${f.mode === '关注' ? '还没有匹配的关注' : '暂时没有匹配的通知'}</h2><p class="muted">试试换一个主题、来源或搜索词。</p>${f.mode === '关注' ? button('manage', '选择关注', 'primary') : button('reset', '查看全部', 'soft')}</div>`;
  const due = all
    .filter((n) => activeDue(n, day, Date.now()) && (!student || focusFilter([n], true, p).length))
    .filter(
      (n, i, rows) =>
        editionFor(n) !== exchange || rows.findIndex((r) => editionFor(r) === exchange) === i,
    )
    .sort((a, b) => a.due!.localeCompare(b.due!))
    .slice(0, 3);
  const watch = watchSummary(all, p, day);
  const saved = all.filter((n) => marked(n, p.saved)).length;
  el('side').innerHTML =
    `<section class="panel"><div class="between"><h3>我的关注</h3>${button('manage', '管理' + icon('right', 15), 'smallbtn')}</div>
 <div class="stats">${button('mode', '<b>' + watch.unread + '</b><span>关注未读</span>', '', '关注')}${button('mode', '<b>' + saved + '</b><span>已收藏</span>', '', '已收藏')}${button('directory', '<b>' + data.usable + '</b><span>栏目</span>')}</div></section>
 ${due.length ? `<section class="panel"><div class="between"><h3>近期截止</h3>${icon('clock')}</div><div class="links">${due.map((n) => button('open', '<span>' + esc(n.title) + '<small>' + dueLine(n) + '</small></span>' + icon('right', 15), 'rowlink', get(n))).join('')}</div></section>` : ''}
 <section class="panel"><div class="between"><h3>索引状态</h3>${button('directory', '核对来源', 'smallbtn')}</div><p class="help">${data.units} 个校方站点 · ${all.filter((n) => !n.archived).length} 条公开通知<br>${local ? '离线版 · ' : ''}最近更新 ${noticeDay(data.latest)}</p><p class="help sep">已读和收藏仅保存在当前浏览器。截止日期由正文提取，请在原站核对时间和适用范围。</p></section>`;
}
function filters() {
  const options = (entries: [string, string][], value: string) =>
    entries
      .map(
        ([id, t]) => `<option value="${esc(id)}" ${id === value ? 'selected' : ''}>${esc(t)}</option>`,
      )
      .join('');
  dialog(
    '筛选通知',
    `<form id="filters">
 <label>学院或部门<select id="unit">${options([['', '全部来源'], ...byHost], f.host)}</select></label>
 <label>来源校区<select id="area">${options(
   [
     ['', '所有校区'],
     ['全校', '校级部门'],
     ['凌水', '凌水'],
     ['开发区', '开发区'],
     ['盘锦', '盘锦'],
   ],
   f.area,
 )}</select></label>
 <label>专业关键词<input id="major" maxlength="35" value="${esc(f.major)}" placeholder="如 人工智能"></label>
 <label>入学年级<input id="grade" maxlength="4" inputmode="numeric" pattern="20[0-9]{2}" placeholder="如 2024" value="${esc(f.grade)}"></label>
 <label>最新列表<select id="student">${options(
   [
     ['student', '优先学生相关，隐藏部分教职工事务'],
     ['all', '显示所有公开条目'],
   ],
   student ? 'student' : 'all',
 )}</select></label>
 <p class="help">校区按发布单位划分。专业匹配标题和来源，年级只匹配标题中明示的“级”。仅供查找，报名资格以原文为准。</p>
 <div class="linebuttons sep">${button('reset', '重置', 'soft')}<button type="submit" class="primary">应用筛选</button></div></form>`,
  );
  el('filters').onsubmit = (e) => {
    e.preventDefault();
    const field = (id: string) => el<HTMLInputElement>(id).value.trim();
    f = {
      ...f,
      host: field('unit'),
      area: field('area') as Filters['area'],
      major: field('major'),
      grade: field('grade'),
    };
    student = field('student') === 'student';
    modal.close();
    render(true);
  };
}

function sourcePicker(manage: boolean) {
  const b = stats(db);
  dialog(
    manage ? '我的关注' : '通知来源',
    `<p class="help">公开索引覆盖 ${b.units} 个站点、${b.usable} 个栏目。栏目更新时间和文章发布日期分别显示。校内登录通知仍在学院平台查看。</p>
 ${manage ? '<h3>订阅主题</h3><div class="watch">' + topics.map((t) => button('watchTopic', icon(p.topics.includes(t) ? 'check' : 'plus', 14) + t, 'soft', t, pressed(p.topics.includes(t)))).join('') + '</div><h3>订阅学院与部门</h3>' : '<div class="linebuttons sep">' + button('manage', '管理关注', 'soft') + button('clearPref', '清除本机记录') + '</div>'}
 <label><input id="dept" aria-label="查找学院或部门" type="search" maxlength="50" placeholder="查找学院或部门"></label>
 <div id="matches" class="directory"></div>`,
  );
  const draw = () => {
    const term = el<HTMLInputElement>('dept').value.trim().toLowerCase();
    const hit = (s: string) => s.toLowerCase().includes(term);
    const active = manage
      ? [...byHost]
          .sort((a, b) => Number(p.follows.includes(b[0])) - Number(p.follows.includes(a[0])))
          .filter(([h, n]) => hit(n + h))
          .map(([h, n]) => `<div class="between"><b>${n}</b>${followed(h)}</div>`)
          .join('')
      : channels
          .filter((s) => hit(s.name + s.section + s.host))
          .map((s) => {
            const batch = db.channels[s.id],
              label = batch?.seen
                ? noticeDay(batch.seen) + ' · ' + batch.rows.length + ' 条'
                : '无缓存';
            return `<div class="between"><div><b>${s.name} · ${s.section}</b><small>${batch ? statusName[batch.state] : '待采集'} · ${label}</small></div>
 ${button('host', '查看', 'smallbtn', s.host)}${ext(s.url, '官网')}</div>`;
          })
          .join('');
    const other = manage
      ? ''
      : directory
          .filter((s) => hit(s.name + s.host))
          .map(
            (s) =>
              `<div class="between"><div><b>${s.name}</b><small>仅入口 · ${s.reason}</small></div>${ext(s.url, '官网')}</div>`,
          )
          .join('');
    el('matches').innerHTML = active + other || '<p class="help">未找到对应部门。</p>';
  };
  el('dept').oninput = draw;
  draw();
}
function detail(n: Notice, reset = true) {
  selected = n;
  const chosen = marked(n, p.saved),
    day = today();
  const now = Date.now();
  const possible = planFor(n, day, now).date;
  const edition = editionFor(n);
  const verified = evidenceStatus(n) === 'verified';
  const split = verified && edition === modeling && !!possible;
  const advice = edition
    ? verified
      ? (edition === modeling ? '报名与缴费截止 ' : '报名截止 ') +
        timing(edition) +
        '。' +
        (phase(edition, now) === 'closed'
          ? '报名已截止。'
          : phase(edition, now) === 'upcoming'
            ? '报名尚未开始。'
            : '') +
        provision(
          edition,
          edition === exchange && n.refs.some((r) => r.row.url === exchange.panjin.url),
        ) +
        ' 个人日期仅用于复核。'
      : '报名信息待复核，请查看校方原文。'
    : n.due
      ? '候选截止日 ' + n.due + (n.due < day ? '，已过期。' : '，具体时刻请核对原文。')
      : '';
  const stale = n.refs.some((c) => c.state !== 'ok');
  dialog(
    '通知详情',
    `<div class="between">${flag(n.topic)}${button('star', icon('star', 18, chosen) + (chosen ? '已收藏' : '收藏'), 'smallbtn', get(n), pressed(chosen))}</div>
 <h3 class="heading">${esc(n.title)}</h3><div class="byline">${n.date ? '发布于 ' + n.date : '列表未标完整发布日期'} · ${n.refs.length} 个来源</div>
 ${n.multiple ? '<div class="alert">来源日期有差异，未自动填入，请核对原文。</div>' : ''}
 ${n.archived ? '<div class="alert">已离开近期列表，保留收藏时的标题与原文链接。请在原站核实。</div>' : stale ? '<div class="alert">部分来源未能更新，这里保留的是上次记录。</div>' : ''}
 <div class="box">${n.refs.map(({ row, source }) => `<div class="between"><div><b>${source.name}</b><small style="display:block">${source.section} · ${row.date || '日期待核实'}</small></div>${followed(source.host)}</div>`).join('')}</div>
 <div class="links">${n.refs.map(({ row, source }, i) => `<div class="between">${ext(row.url, (n.refs.length === 1 ? '' : i + 1 + ' · ') + (wxLink(row.url) ? '微信原文' : linkLabel(row.url)))}${ext(source.url, '栏目')}</div>`).join('')}</div>
 <p class="help">原文由外部浏览器打开。请在原站核对适用人群、办理方式与附件。</p>
 <div class="sep"><strong>加入个人日历</strong></div>
 ${advice ? '<div class="alert">' + advice + '</div>' : '<p class="help">没有可靠的单一截止日期，请自行选择安排日期。</p>'}
 <label><input id="date" type="date" min="2000-01-01" max="2099-12-31" aria-label="个人安排日期" value="${possible}"></label>
 ${split ? button('ics', icon('calendar') + '下载报名日历', 'primary full', 'register') + button('ics', icon('calendar') + '下载缴费日历', 'soft full', 'pay') : button('ics', icon('calendar') + '下载日历文件', 'primary full')}<p class="help" style="margin-top:9px">下载后在日历中确认导入。不会替你报名，也不会更改学院日程。</p>`,
    reset,
  );
}
function download(n: Notice, step?: 'register' | 'pay') {
  if (step && !activeDue(n, today(), Date.now())) {
    flash('办理时间有变，请核对原文');
    checkDeadlines();
    return;
  }
  const date = el<HTMLInputElement>('date').value;
  if (!isDate(date) || !/^20\d\d-/.test(date)) {
    flash('请先选择个人日期');
    return;
  }
  const blob = new Blob([calendarFile(n, date, Date.now(), step)], {
    type: 'text/calendar;charset=utf-8',
  });
  const a = document.createElement('a');
  const url = URL.createObjectURL(blob);
  a.href = url;
  a.download = 'DUT-' + date + (step ? '-' + step : '') + '.ics';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  flash('请在系统日历中确认导入');
}
function refreshUI() {
  const node = el<HTMLButtonElement>('update');
  node.disabled = loading;
  node.innerHTML =
    icon(local ? 'book' : 'update', 17) + (local ? '离线版' : loading ? '读取中' : '更新');
}
let last = 0,
  etag = '',
  nextCheck: number | undefined,
  pending = false,
  checks = 0;
function poll() {
  if (!pending || modal.open || document.visibilityState === 'hidden' || checks >= 30) return;
  clearTimeout(nextCheck);
  nextCheck = window.setTimeout(() => {
    if (!pending || modal.open || document.visibilityState === 'hidden') return;
    last = 0;
    checks++;
    void load(false);
  }, 15000);
}
async function load(manual: boolean) {
  if (local) {
    if (manual)
      dialog(
        '离线通知索引',
        `<p>本文件收录截至 ${noticeDay(stats(db).latest)} 的公开通知。</p><p class="help sep">离线版不发送网络请求。可通过“来源”查阅官网。使用学院平台子页或独立 App 可更新索引。</p>${button('directory', '查看来源', 'primary full')}`,
      );
    return;
  }
  if (loading || (!manual && Date.now() - last < 600000)) return;
  clearTimeout(nextCheck);
  if (manual || !pending) checks = 0;
  last = Date.now();
  loading = true;
  refreshUI();
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 15000);
  try {
    const response = await fetch('./feed.json', {
      headers: etag ? { 'If-None-Match': etag } : {},
      credentials: 'omit',
      cache: 'no-store',
      redirect: 'error',
      referrerPolicy: 'no-referrer',
      signal: ctrl.signal,
    });
    pending = response.headers.get('X-Notice-Refreshing') === '1';
    noticeMessage = pending
      ? '正在更新校方栏目，当前仍可查阅已有记录。'
      : response.headers.get('X-Notice-Failed') === '1'
        ? '新索引暂不可用，以下为上次记录。'
        : '';
    if (response.status === 304 && etag) {
      if (manual && !noticeMessage) flash('当前已是最新索引');
      return;
    }
    if (
      !response.ok ||
      !response.headers.get('Content-Type')?.includes('application/json') ||
      Number(response.headers.get('Content-Length')) > 3600000
    )
      throw Error();
    const data = await response.text();
    if (data.length > 3000000) throw Error();
    const next = checkFeed(JSON.parse(data));
    if (!stats(next).usable || stats(next).latest < stats(db).latest) throw Error();
    if (modal.open) {
      pending = true;
      return;
    }
    etag = response.headers.get('ETag') || '';
    db = next;
    all = withSaved(collect(db), p);
    if (manual && !noticeMessage) flash('索引核对至 ' + noticeDay(stats(db).latest));
  } catch {
    pending = false;
    noticeMessage = '暂时无法连接，保留上次成功读取的通知。';
  } finally {
    clearTimeout(timer);
    loading = false;
    refreshUI();
    render();
    poll();
  }
}
q.oninput = () => {
  f.q = q.value.trim();
  render(true);
};
document.addEventListener('click', (event) => {
  const btn = (event.target as HTMLElement)?.closest<HTMLButtonElement>('button[data-do]');
  if (!btn) return;
  const value = btn.dataset.value || '';
  const key = btn.dataset.do;
  switch (key) {
    case 'filters':
      filters();
      return;
    case 'close':
      modal.close();
      return;
    case 'directory':
      sourcePicker(false);
      return;
    case 'manage':
      sourcePicker(true);
      return;
    case 'watchTopic': {
      save({ ...p, topics: toggle(p.topics, value) as Topic[] });
      const checked = p.topics.includes(value as Topic);
      btn.innerHTML = icon(checked ? 'check' : 'plus', 14) + value;
      btn.setAttribute('aria-pressed', String(checked));
      render();
      return;
    }
    case 'followHost': {
      save({ ...p, follows: toggle(p.follows, value) });
      const checked = p.follows.includes(value);
      for (const el of modal.querySelectorAll<HTMLButtonElement>('button[data-do=followHost]'))
        if (el.dataset.value === value) {
          el.innerHTML = icon(checked ? 'check' : 'plus', 15) + (checked ? '已关注' : '关注');
          el.setAttribute('aria-pressed', String(checked));
        }
      render();
      flash((checked ? '已关注' : '已取消关注') + (memory ? ' · 仅本次有效' : ''));
      return;
    }
    case 'update':
      void load(true);
      return;
    case 'mode':
      f.mode = value as Filters['mode'];
      break;
    case 'host':
      f = { ...initialFilters(), host: value };
      q.value = '';
      modal.close();
      break;
    case 'topic':
      f.topic = value as Topic | '';
      break;
    case 'open': {
      const n = all[+value];
      save(mark(p, n, 'read', true));
      detail(n);
      return;
    }
    case 'star': {
      const draft = modal.open ? el<HTMLInputElement>('date')?.value : undefined;
      storeSaved(all[+value]);
      if (draft !== undefined && el('date')) el<HTMLInputElement>('date').value = draft;
      return;
    }
    case 'ics':
      if (selected) download(selected, value === 'pay' || value === 'register' ? value : undefined);
      return;
    case 'more':
      limit += 18;
      render();
      return;
    case 'reset':
      f = initialFilters();
      q.value = '';
      student = true;
      modal.close();
      el('topics').scrollLeft = 0;
      break;
    case 'clearPref':
      dialog(
        '清除通知记录',
        `<p>清除当前浏览器中此子页的已读、收藏和关注。不会更改学院平台里的消息。</p><div class="linebuttons sep">${button('close', '取消', 'soft')}${button('confirmClear', '确认清除', 'primary')}</div>`,
      );
      return;
    case 'confirmClear':
      save(defaults());
      all = collect(db);
      modal.close();
      flash('已清除通知记录');
      break;
    default:
      return;
  }
  render(true);
});
el('find').innerHTML = icon('search', 19);
el('logo').innerHTML = icon('bell', 24);
el('sources').innerHTML = icon('directory', 17) + '来源';
el('close').innerHTML = icon('close', 22);
modal.addEventListener('close', () => {
  selected = undefined;
  render();
  poll();
});
window.addEventListener('online', () => {
  last = 0;
  void load(false);
});
// A tab may stay open over Beijing midnight or the exact closing time, even offline.
let deadlineTimer: number | undefined;
let lastDay = today();
let boundary = nextBoundary(Date.now());
function checkDeadlines() {
  clearTimeout(deadlineTimer);
  const now = Date.now();
  const day = beijingDate(now);
  const nextCutoff = nextBoundary(now);
  if (day !== lastDay || nextCutoff !== boundary) {
    lastDay = day;
    boundary = nextCutoff;
    render();
    const input = el<HTMLInputElement>('date');
    if (modal.open && selected && input) {
      const custom = input.value !== input.defaultValue;
      detail(selected, false);
      if (custom) el<HTMLInputElement>('date').value = input.value;
    }
  }
  const midnight = parseBeijingTime(addDays(day, 1), '00:00');
  const next = Math.min(midnight, nextCutoff);
  deadlineTimer = window.setTimeout(checkDeadlines, next - now + 10);
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    checkDeadlines();
    if (pending) poll();
    else void load(false);
  } else clearTimeout(nextCheck);
});
refreshUI();
render();
checkDeadlines();
void load(false);
