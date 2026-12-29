import { parseDocument, DomUtils } from 'htmlparser2';
import { addDays } from '@dut/domain';
import { acceptableTitle, articleURL, cleanTitle, validDay, type Story } from './model';
import type { Source } from './sources';
type Element = ReturnType<typeof DomUtils.getElementsByTagName>[number];
const isElement = (n: unknown): n is Element => !!n && typeof n === 'object' && 'tagName' in n;
const hidden = /^(?:script|style|noscript|template|svg|form|button|iframe)$/;
const titleTags = /^(?:h[1-5]|b|strong)$/;
const classes = (el: Element) => ' ' + (el.attribs.class || '').toLowerCase() + ' ';

// Work only with inert text and anchor attributes. No script, inline CSS, images or embedded documents.
function inner(el: Element, skip?: Element, depth = 0): string {
  if (el === skip || depth > 25 || hidden.test(el.name)) return '';
  return el.children
    .map((c) => (c.type === 'text' ? c.data : isElement(c) ? inner(c, skip, depth + 1) : ''))
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
}
function title(el: Element) {
  const header = DomUtils.findOne(
    (x) => titleTags.test(x.name) || /\s(?:title|tit|name|txt-tit|tz-ul-tt)\s/.test(classes(x)),
    el.children,
  );
  const raw = el.attribs.title?.trim() || (header && inner(header)) || inner(el);
  return cleanTitle(
    raw
      .replace(
        /^(?:(?:20\d{2}[-./年]\d{1,2}[-./月 ]\d{1,2}日?|\d{1,2}\s*\/?\s*20\d{2}[.-]\d{1,2})\s+)/,
        '',
      )
      .replace(
        /(?:\s+(?:\[?20\d{2}[-./年]\d{1,2}[-./月 ]\d{1,2}日?\]?|了解详情|查看详情|详情|NEW|更多\s*>>))+\s*$/i,
        '',
      ),
  );
}
function dateValue(y: string, m: string, d: string) {
  const date = [y, m.padStart(2, '0'), d.padStart(2, '0')].join('-');
  return validDay(date) ? date : null;
}
const dateLabel =
  /(?:^|[^\d])((?:20)\d{2})\s*(?:[.年/-]|\s)\s*(\d{1,2})\s*(?:[.月/-]|\s)\s*(\d{1,2})(?:日|号)?(?!\d)/;
function publication(value: string, today: string) {
  const first = dateLabel.exec(value);
  const last = /(?:^|[^\d])(\d{1,2})\s*(?:日|\/|\s)\s*(20\d\d)[.年/-](\d{1,2})(?!\d)/.exec(value);
  const us = value.match(/^(\d{1,2})-(\d{1,2})\s+(20\d\d)$/);
  const date = us
    ? dateValue(us[3], us[1], us[2])
    : first
      ? dateValue(first[1], first[2], first[3])
      : last
        ? dateValue(last[2], last[3], last[1])
        : null;
  return date && date <= today ? date : null;
}
function stamp(a: Element, today: string) {
  let node = a;
  for (let hops = 0; hops < 5; hops++) {
    if (
      node !== a &&
      DomUtils.findAll(
        (x) => x.name === 'a' && x !== a && !!x.attribs.href && x.attribs.href !== a.attribs.href,
        [node],
      ).length
    )
      break;
    const meta = DomUtils.findAll(
      (x) => x.name === 'time' || /(?:date|time|riqi)/.test(classes(x)),
      [node],
    );
    for (const el of meta) {
      const value = (el.attribs.datetime || '') + ' ' + inner(el);
      const date = publication(value, today);
      if (date) return date;
    }
    if (node !== a) {
      const label = inner(node, a);
      if (label.length < 90) {
        const d = publication(label, today);
        if (d) return d;
      }
    }
    if (node.name === 'li' || node.name === 'tr' || !isElement(node.parent)) break;
    node = node.parent;
  }
  // Some faculty sites put the date and heading next to each other inside the link.
  for (const child of DomUtils.findAll(
    (x) => /^(?:div|span|p|i|em|time|b|small|strong|font)$/.test(x.name),
    a.children,
  )) {
    if (!isElement(child) || titleTags.test(child.name) || child.name === 'p') continue;
    const v = inner(child);
    if (v.length > 23 || !/^[[【（(\/\s]*\d/.test(v)) continue;
    const d = publication(v, today);
    if (d) return d;
  }
  return null;
}

export function parseList(s: Source, html: string, today: string): Story[] {
  if (!validDay(today) || html.length > 1600000) throw Error('格式异常');
  const root = parseDocument(html);
  const page = DomUtils.getElementsByTagName('title', root.children)[0];
  if (
    !page ||
    /登录|系统提示|认证|访问验证|错误|跳转|验证码|无法访问|403|404|Forbidden|Not Found/i.test(
      inner(page),
    )
  )
    return [];
  const seen = new Map<string, Story>();
  const anchors = DomUtils.getElementsByTagName('a', root.children, true, 1800);
  for (const a of anchors) {
    const url = articleURL(s, a.attribs.href?.trim() || '');
    if (!url) continue;
    const t = title(a);
    if (!acceptableTitle(t) || t.endsWith('...') || t.endsWith('…')) continue;
    const date = stamp(a, today);
    if (!date && !['teach', 'dgc', 'nbidut', 'sie'].includes(s.host)) continue;
    if (s.host === 'teach' && (!url.includes('wbnewsid=') || url.includes('wbtreeid=1081'))) continue;

    const old = seen.get(url);
    if (!old || (!old.date && date)) seen.set(url, { url, title: t, date });
    if (seen.size >= 30) break;
  }
  return [...seen.values()];
}

const yearDate = /(?:^|[^\d])(20\d{2})\s*[年./-]\s*(\d{1,2})\s*[月./-]\s*(\d{1,2})(?:日|号|(?!\d))/g;
// Strictly one identifiable cutoff in the notice. No guessing a year, event time or due date from the list date.
export function deadlineOf(text: string, published: string | null) {
  if (!published || !validDay(published)) return;
  const days = new Set<string>();
  let uncertain = false;
  for (const sentence of text
    .normalize('NFKC')
    .replace(/\s+/g, '')
    .split(/[。；;!?！？\n]/)) {
    if (!/截至|截止|报送|提交|报名|申请|填报|上报|递交/.test(sentence)) continue;
    const dates = Array.from(sentence.matchAll(yearDate));
    if (!dates.length) continue;
    for (const m of dates) {
      const day = dateValue(m[1], m[2], m[3]);
      if (!day || day < published || day > addDays(published, 370)) continue;
      const left = sentence.slice(Math.max(0, m.index! - 18), m.index! + 1);
      const right = sentence.slice(m.index! + m[0].length, m.index! + m[0].length + 28);
      const cutoff =
        /(?:截至|截止)(?:日[期]?|时间|日期|到|至|为|是|在|[:：]|报名|提交|申报|报送|不晚于){0,5}\d?$/.test(
          left,
        ) ||
        /^(?:\([^)]{1,6}\))?(?:上午|下午|中午|晚上)?(?:\d{1,2}(?:时|:|点)\d{0,2}分?)?(?:报名)?(?:前|截止|之前|以前)/.test(
          right,
        ) ||
        /(?:报名|申报|提交|报送|填报)(?:时间|期限|日期|起止时间)[:为]?(?:即日起)?[^。；]{0,20}(?:至|到|—|~)\d?$/.test(
          left,
        );
      if (!cutoff) continue;
      if (/公示|申诉|异议|复议|已截止|原定|原截止|原报名|取消|作废|延长|延期|调整为/.test(sentence)) {
        uncertain = true;
        continue;
      }
      if (/(?:报名|填报|提交|截止|截至|报送|递交|申报|申请)/.test(sentence)) days.add(day);
    }
  }
  return days.size === 1 && !uncertain ? [...days][0] : undefined;
}
export function detail(row: Story, html: string, today: string): Story {
  if (html.length > 1600000) return row;
  const doc = parseDocument(html);
  const page = DomUtils.getElementsByTagName('title', doc.children)[0];
  const normalize = (x: string) => x.normalize('NFKC').replace(/[\s“”"'·]/g, '');
  if (!page || !normalize(inner(page)).includes(normalize(row.title).slice(0, 22))) return row;
  const body = DomUtils.findOne(
    (x) =>
      /^vsb_content(?:_\d+)?$/.test(x.attribs.id || '') ||
      / (?:v_news_content|article-content|v_news_content_.*|rich_media_content) /.test(classes(x)),
    doc.children,
  );
  if (!body) return row;
  let date = row.date;
  if (!date) {
    const stamp = DomUtils.findOne(
      (e) =>
        e.name === 'meta' &&
        /PubDate|publishdate|article:published_time/i.test(e.attribs.name || e.attribs.property || ''),
      doc.children,
    );
    const v = inner(DomUtils.getElementsByTagName('body', doc.children)[0] || page, body);
    date = publication(
      stamp?.attribs.content ||
        v.match(
          /(?:发布时间|发布日期|时间|日期)\s*[:：]?\s*(20\d\d[-.年/]\d{1,2}[-.月/]\d{1,2})/,
        )?.[1] ||
        '',
      today,
    );
  }
  const due = deadlineOf(inner(body).slice(0, 18000), date);
  return { url: row.url, title: row.title, date, checked: today, ...(due ? { due } : {}) };
}
