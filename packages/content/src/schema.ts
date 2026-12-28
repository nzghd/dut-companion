import { z } from 'zod';
import { approvedUrl, isDate, mondayIndex, type Seed } from '@dut/domain';

// Browsers should validate the same schema without probing dynamic code execution.
if (typeof document !== 'undefined') z.config({ jitless: true });

const text = z.string().trim().min(1).max(4000);
const id = z
  .string()
  .regex(/^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/, '请使用稳定的英文、数字、下划线或连字符 ID')
  .refine((v) => !Object.prototype.hasOwnProperty.call(Object.prototype, v), '保留 ID');
const date = z.string().refine(isDate, '无效自然日，请核对 YYYY-MM-DD');
const year = z.number().int().min(1900).max(9999);
const campus = z.enum(['lingshui', 'kaifaqu', 'panjin']);
const zone = z.literal('Asia/Shanghai');
const campusList = z
  .array(campus)
  .min(1)
  .refine((v) => new Set(v).size === v.length, '校区重复');
const keywords = z.array(text).min(1);
const source = z.strictObject({
  id,
  title: text,
  publisher: text,
  url: z.string(),
  kind: z.enum(['official', 'community']),
  openMode: z.enum(['browserSheet', 'systemBrowser']),
  category: z.enum([
    'guide',
    'entry',
    'service',
    'calendar',
    'resource',
    'policy',
    'notice',
    'community',
  ]),
  keywords,
  note: text,
  scopeNote: text,
  checkedAt: date,
  evidence: z.enum(['publicPage', 'officialReference']),
  referenceUrl: z
    .string()
    .refine((v) => approvedUrl(v, 'official'), '引用链接未通过校方 HTTPS 名单')
    .optional(),
  publishedOn: date.optional(),
  cohort: year.optional(),
  admissionYear: year.optional(),
  eventYear: year.optional(),
  facultyScope: id.optional(),
  campuses: campusList.optional(),
  separateNotice: campusList.optional(),
  historicalExample: z.boolean().optional(),
});
const step = z.strictObject({ id, task: text, hint: text, sourceIds: z.array(id).min(1) });
const guide = z.strictObject({
  id,
  title: text,
  kind: z.literal('editorial'),
  keywords,
  steps: z.array(step).min(1),
});
const folder = text.refine(
  (v) => v !== '.' && v !== '..' && !/[\\/:\x00-\x1f]/u.test(v),
  '仅允许单个目录名，不要填写路径或链接',
);
const course = z.strictObject({
  id,
  title: text,
  exercise: text,
  aliases: keywords,
  sourceFolders: z.array(z.strictObject({ sourceId: id, folder })).min(1),
});
const deadline = z.strictObject({
  id,
  sourceId: id,
  title: text,
  deadlineDate: date,
  precision: z.literal('date'),
  timeZone: zone,
});
const time = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/, '无效 24 小时时刻');
const range = z.tuple([time, time]).refine(([a, b]) => a < b, '节次必须先开始后结束');
const calendar = z.strictObject({
  sourceId: id,
  academicYear: z.string().regex(/^\d{4}-\d{4}$/),
  timeZone: zone,
  note: text,
  windows: z
    .array(z.strictObject({ term: z.number().int().min(1), week1Monday: date, through: date }))
    .min(1),
  breaks: z.array(z.strictObject({ name: text, from: date, through: date })),
  period7Example: z.strictObject({ lingshui: range, kaifaqu: range, panjin: range }),
});

export const seedSchema = z
  .strictObject({
    schemaVersion: z.literal(1),
    asOf: date,
    locale: z.literal('zh-CN'),
    timeZone: zone,
    campusLabels: z.strictObject({ lingshui: text, kaifaqu: text, panjin: text, unknown: text }),
    usage: text,
    sources: z.array(source).min(1),
    guides: z.array(guide).min(1),
    courses: z.array(course).min(1),
    deadlines: z.array(deadline),
    calendar,
  })
  .superRefine((seed: Seed, ctx) => {
    type Path = (string | number)[];
    const fail = (path: Path, message: string) => ctx.addIssue({ code: 'custom', path, message });
    const ids = new Set<string>();
    function register(value: string, path: Path) {
      if (ids.has(value)) fail([...path, 'id'], 'ID 重复');
      ids.add(value);
    }
    const bySource = new Map(seed.sources.map((s) => [s.id, s]));
    function verifySource(value: string, path: Path) {
      if (!bySource.has(value)) fail(path, '缺少对应来源');
    }
    seed.sources.forEach((s, i) => {
      const path = ['sources', i];
      register(s.id, path);
      if (!approvedUrl(s.url, s.kind)) fail([...path, 'url'], '链接未通过对应类别的 HTTPS 名单');
      if (s.evidence === 'officialReference' && !s.referenceUrl)
        fail([...path, 'referenceUrl'], '请提供校方列出入口的出处');
      if (s.publishedOn && s.publishedOn > s.checkedAt)
        fail([...path, 'publishedOn'], '发布日期晚于核对日期');
      if (s.checkedAt > seed.asOf) fail([...path, 'checkedAt'], '核对日期晚于此内容版本');
      if (s.separateNotice?.some((v) => s.campuses?.includes(v)))
        fail([...path, 'separateNotice'], '同一校区不能同时适用和另行通知');
    });
    seed.guides.forEach((g, i) => {
      register(g.id, ['guides', i]);
      g.steps.forEach((s, j) => {
        const path = ['guides', i, 'steps', j];
        register(s.id, path);
        s.sourceIds.forEach((value, k) => {
          const field = [...path, 'sourceIds', k];
          verifySource(value, field);
          if (s.sourceIds.indexOf(value) !== k) fail(field, '步骤来源重复');
        });
      });
    });
    seed.courses.forEach((c, i) => {
      register(c.id, ['courses', i]);
      const seen = new Set<string>();
      c.sourceFolders.forEach(({ sourceId, folder }, j) => {
        const path = ['courses', i, 'sourceFolders', j];
        verifySource(sourceId, [...path, 'sourceId']);
        const key = JSON.stringify([sourceId, folder]);
        if (seen.has(key)) fail([...path, 'folder'], '同一资料库目录重复');
        seen.add(key);
      });
    });
    seed.deadlines.forEach((d, i) => {
      const path = ['deadlines', i];
      register(d.id, path);
      if (d.id.startsWith('step-'))
        fail([...path, 'id'], 'step- 前缀保留给指南步骤，不能作为官方事项 ID');
      verifySource(d.sourceId, [...path, 'sourceId']);
      const publishedOn = bySource.get(d.sourceId)?.publishedOn;
      if (publishedOn && publishedOn > d.deadlineDate)
        fail([...path, 'deadlineDate'], '截止日期早于原文发布日');
    });

    verifySource(seed.calendar.sourceId, ['calendar', 'sourceId']);
    const [startYear, endYear] = seed.calendar.academicYear.split('-').map(Number);
    if (endYear !== startYear + 1) fail(['calendar', 'academicYear'], '学年应为连续两年');
    const ranges: { start: string; end: string; path: Path }[] = [];
    const terms = new Set<number>();
    seed.calendar.windows.forEach((w, i) => {
      const path = ['calendar', 'windows', i];
      if (terms.has(w.term)) fail([...path, 'term'], '学期重复');
      terms.add(w.term);
      if (isDate(w.week1Monday) && mondayIndex(w.week1Monday) !== 0) {
        fail([...path, 'week1Monday'], '第 1 周必须从周一开始');
      }
      ranges.push({ start: w.week1Monday, end: w.through, path });
    });
    seed.calendar.breaks.forEach((b, i) =>
      ranges.push({ start: b.from, end: b.through, path: ['calendar', 'breaks', i] }),
    );
    ranges.sort((a, b) => a.start.localeCompare(b.start));
    let through = '';
    for (const r of ranges) {
      if (r.start > r.end) fail([...r.path, 'through'], '区间终点早于起点');
      if (r.start <= through) fail(r.path, '校历日期区间重叠，含首尾日');
      if (+r.start.slice(0, 4) < startYear || +r.end.slice(0, 4) > endYear)
        fail(r.path, '区间超出学年');
      if (r.end > through) through = r.end;
    }
  });
