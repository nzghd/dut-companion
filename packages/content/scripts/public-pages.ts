// Maintainer tool only. Untrusted page markup is never evaluated, loaded in the
// application, used as a request destination, or written to the seed.
import { approvedUrl, isDate, type Seed } from '@dut/domain';
import { createHash } from 'node:crypto';

export const pages = {
  welcome: ['https://yx.dlut.edu.cn/', '迎新'],
  arrival26: ['https://yx.dlut.edu.cn/info/9990/90637.htm', '2026年普通类新生报到须知'],
  network26: ['https://yx.dlut.edu.cn/info/10037/89166.htm', '入网'],
  idut: ['https://its.dlut.edu.cn/app/index.html', 'i大工'],
  teach: ['https://teach.dlut.edu.cn/', '教务处'],
  calendar: ['https://www.dlut.edu.cn/ggfw/xqxl.htm', '学期校历'],
  library: ['https://lib.dlut.edu.cn/', '图书馆'],
  writing: ['https://lib.dlut.edu.cn/index/xszl/xxzc.htm', '学习支持'],
  noteexpress: ['https://lib.dlut.edu.cn/jb/info/1975/1621.htm', 'NoteExpress'],
  software: ['https://its.dlut.edu.cn/index/jsfw/fwzn/sysm.htm', '使用说明'],
  faculty: ['https://futureschool.dlut.edu.cn/rcpy/jxxx.htm', '教学信息'],
  recommend23: ['https://futureschool.dlut.edu.cn/info/1035/7182.htm', '2023级本科生推免'],
  graduate: ['https://gs.dlut.edu.cn/yjszs.htm', '研究生招生'],
  exam27: ['https://info.dlut.edu.cn/info/1163/14336.htm', '2027年硕士研究生招生章程'],
  receive27: ['https://gs.dlut.edu.cn/info/1173/51492.htm', '2027年推荐免试'],
  competitions: ['https://chuangxin.dlut.edu.cn/jszl/jszl.htm', '竞赛专栏'],
  mcm27: ['https://chuangxin.dlut.edu.cn/info/1020/17247.htm', '2027年美国大学生数学建模竞赛'],
  services: ['https://www.dlut.edu.cn/ggfw.htm', '公共服务'],
  serviceReference: ['https://its.dlut.edu.cn/info/1011/337068.htm', '网络与信息化服务'],
} as const;

export type PageId = keyof typeof pages;
export const pageIds = Object.keys(pages) as PageId[];
export const digest = (x: Buffer | string) => createHash('sha256').update(x).digest('hex');

export function checkTargets(seed: Seed) {
  for (const id of pageIds) {
    const url = pages[id][0];
    if (!approvedUrl(url, 'official')) throw Error(id + ' 未通过主机与地址检查');
    if (id === 'serviceReference') {
      for (const key of ['portal', 'webvpn']) {
        const entry = seed.sources.find((s) => s.id === key);
        if (
          entry?.kind !== 'official' ||
          entry.evidence !== 'officialReference' ||
          entry.referenceUrl !== url
        )
          throw Error(key + ' 的校方出处已变，请复核');
      }
    } else {
      const entry = seed.sources.find((s) => s.id === id);
      if (entry?.kind !== 'official' || entry.evidence !== 'publicPage' || entry.url !== url)
        throw Error(id + ' 不再匹配已审地址，停止读取');
    }
  }
}

export const requestOptions = {
  redirect: 'manual',
  credentials: 'omit',
  referrerPolicy: 'no-referrer',
  headers: {
    Accept: 'text/html',
    'user-agent': 'DUT-Companion-source-check/1.0 (manual verification of public pages)',
  },
} satisfies RequestInit;

export async function readPublic(id: PageId, send: typeof fetch = fetch) {
  if (!Object.hasOwn(pages, id)) throw Error('地址不在核对清单');
  const url = pages[id][0];
  const response = await send(url, { ...requestOptions, signal: AbortSignal.timeout(14000) });
  const cap = 2 * 1024 * 1024;
  const type = response.headers.get('content-type') ?? '';
  if (
    response.status !== 200 ||
    response.redirected ||
    (response.url && response.url !== url) ||
    !/^text\/html(?:;|$)/i.test(type) ||
    Number(response.headers.get('content-length')) > cap ||
    !response.body
  ) {
    await response.body?.cancel();
    throw Error('未取得原地址 HTML，HTTP ' + response.status);
  }
  const reader = response.body.getReader();
  const chunks: Buffer[] = [];
  let length = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.length;
      if (length > cap) {
        await reader.cancel();
        throw Error('公开页面过大');
      }
      chunks.push(Buffer.from(value));
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = Buffer.concat(chunks);
  const html = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  return { html, sha256: digest(bytes), httpStatus: response.status };
}

function visible(html: string) {
  return html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|noscript|template)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, ' ');
}
function lineText(html: string) {
  return html
    .replace(/<[^>]{0,4096}>/g, '')
    .replace(/&(?:nbsp|#160|#x0*a0);/gi, ' ')
    .replace(/\s+/g, '')
    .normalize('NFKC');
}
export function pageTitle(html: string) {
  return lineText(visible(html).match(/<title\b[^>]*>([^<]{1,400})<\/title>/i)?.[1] ?? '');
}

function day(s: string | undefined) {
  if (!s) return null;
  const d = s.match(/^(\d{4})年(\d{1,2})月(\d{1,2})日$/);
  const str = d ? [d[1], d[2].padStart(2, '0'), d[3].padStart(2, '0')].join('-') : s;
  return isDate(str) ? str : null;
}
function only(items: string[]) {
  return items.length === 1 ? day(items[0]) : null;
}

// This parser deliberately knows one notice format. More precise times,
// ambiguous duplicates, corrections or unknown scopes must go to a person.
export function extractMcm(html: string) {
  const inert = visible(html);
  const start = /<div\b[^>]*\bid=["']vsb_content_2["'][^>]*>/i.exec(inert);
  const article = start ? inert.slice(start.index + start[0].length).split(/<\/div\s*>/i)[0] : '';
  const lines = article
    .split(/<\/p\s*>|<br\s*\/?>/i)
    .map(lineText)
    .filter(Boolean);
  const dated = lines.filter((t) => /^报名时间[:：]/.test(t));
  const payment = lines.filter((t) => /[交缴]费截止时间/.test(t));
  const range = dated.map((t) =>
    t.match(
      /^报名时间[:：](\d{4}年\d{1,2}月\d{1,2}日)(?:—+|-+|至|~)(\d{4}年\d{1,2}月\d{1,2}日)[。.]?$/,
    ),
  );
  const pay = payment.map((t) => t.match(/[交缴]费截止时间[:：]?(\d{4}年\d{1,2}月\d{1,2}日)[。.]?$/));
  const registerStart = only(range.map((m) => m?.[1] ?? ''));
  const registerEnd = only(range.map((m) => m?.[2] ?? ''));
  const paymentEnd = only(pay.map((m) => m?.[1] ?? ''));
  const explicit =
    lines.filter((t) => t.includes('凌水校区和盘锦校区报名通知如下(开发区校区另行通知)')).length === 1;
  const head = start ? lineText(inert.slice(0, start.index).slice(-4600)) : '';
  const publishedOn = only([...head.matchAll(/时间[:：](\d{4}-\d\d-\d\d)/g)].map((m) => m[1]));
  const confirmedScope =
    explicit && !lines.some((t) => /延期|更正|作废|变更为|取消报名|暂停报名|截止时间调整/.test(t));
  return {
    publishedOn,
    registerStart,
    registerEnd,
    paymentEnd,
    campuses: confirmedScope ? ['lingshui', 'panjin'] : null,
    separateNotice: confirmedScope ? ['kaifaqu'] : null,
    publisherMatches: head.includes('来源:创新创业学院'),
    eventYear: pageTitle(html).includes('2027年美国大学生数学建模竞赛') ? 2027 : null,
  };
}

// Do not follow candidate links, import titles or infer deadlines from list dates.
export function indexRows(html: string) {
  const found = new Map<string, { url: string; listedOn: string; category: string }>();
  const rows = visible(html).match(/<li\b[^>]*>[^]*?<\/li\s*>/gi) ?? [];
  for (const row of rows) {
    const anchor = /<a\b[^>]*\shref\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a\s*>/i.exec(row);
    if (!anchor || !/^(?:\.\.\/|\/)info\/\d{1,8}\/\d{1,10}\.htm$/.test(anchor[1])) continue;
    const url = new URL(anchor[1], pages.competitions[0]).href;
    if (!approvedUrl(url, 'official')) continue;
    const listedOn = day(lineText(row).match(/\d{4}-\d\d-\d\d$/)?.[0]);
    if (!listedOn) continue;
    const t = lineText(anchor[2]);
    const category = /获奖|公示|结果|金奖|银奖|铜奖/.test(t)
      ? '结果或报道'
      : /预通知/.test(t)
        ? '预告'
        : /报名|参赛|选拔|举办/.test(t)
          ? '参赛线索'
          : '其他';
    found.set(url, { url, listedOn, category });
  }
  return [...found.values()];
}

export function extract(id: PageId, html: string) {
  const clean = visible(html),
    text = lineText(clean);
  const facts = id === 'mcm27' ? extractMcm(clean) : null;
  const listing = id === 'competitions' ? indexRows(clean) : null;
  const checks: Record<string, boolean> = {
    title: pageTitle(clean).toLowerCase().includes(pages[id][1].toLowerCase()),
  };
  if (id === 'calendar') {
    checks.term1 = text.includes('2026-2027学年第一学期');
    checks.term23 = text.includes('2026-2027学年第二、三学期');
  }
  if (id === 'idut') checks.timetableIntroduction = text.includes('我的课表');
  if (id === 'serviceReference') {
    for (const domain of ['portal.dlut.edu.cn', 'webvpn.dlut.edu.cn'])
      checks[domain] = new RegExp(
        '(?:^|[^a-z0-9_.-])' + domain.replaceAll('.', '\\.') + '(?=$|[^a-z0-9_.-])',
        'i',
      ).test(clean);
  }
  if (listing) checks.noticeLinked = listing.some((x) => x.url === pages.mcm27[0]);
  return { checks, facts, listing };
}

export function compareFacts(
  seed: Seed,
  facts: ReturnType<typeof extractMcm> | null,
  listing: ReturnType<typeof indexRows> | null,
) {
  const source = seed.sources.find((x) => x.id === 'mcm27')!;
  const task = (id: string) =>
    seed.deadlines.find((d) => d.sourceId === source.id && d.id === 'mcm27-' + id);
  const register = task('register'),
    pay = task('pay');
  const same = (a: unknown, b: unknown) => a != null && JSON.stringify(a) === JSON.stringify(b);
  return {
    listedOn: same(listing?.find((r) => r.url === source.url)?.listedOn, source.publishedOn),
    publishedOn: same(facts?.publishedOn, source.publishedOn),
    publisher: !!facts?.publisherMatches && source.publisher === '创新创业学院',
    eventYear: same(facts?.eventYear, source.eventYear),
    campuses: same(facts?.campuses, source.campuses),
    separateNotice: same(facts?.separateNotice, source.separateNotice),
    dateRange: !!(
      facts?.registerStart &&
      facts.registerEnd &&
      facts.registerStart <= facts.registerEnd
    ),
    register: same(facts?.registerEnd, register?.deadlineDate),
    pay: same(facts?.paymentEnd, pay?.deadlineDate),
    distinct:
      register?.id !== pay?.id &&
      [register, pay].every((d) => d?.precision === 'date' && d.timeZone === 'Asia/Shanghai'),
  };
}
