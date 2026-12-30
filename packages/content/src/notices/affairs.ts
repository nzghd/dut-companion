import { addDays, applicability, beijingDate, type Profile, type Seed, type Source } from '@dut/domain';
import type { Notice } from './model';
import { returnMilestone, schoolLeaveURL, validReturnNotice } from './academic';
import { programmingScope, programmingStatus } from './registration';
import {
  editions,
  editionFor,
  evidenceStatus,
  exam,
  exchange,
  modeling,
  phase,
  provision,
  publications,
  registration,
  type Edition,
} from './editions';
export { editionFor, exam, exchange, evidenceStatus } from './editions';

type Link = { sourceId?: string | null; actionId?: string | null; origin?: string | null };
export type AffairStep = {
  id: string;
  title: string;
  due: string;
  time?: string;
  recommendedDate: string;
};
export type CampusAffair = {
  eventId: string;
  category: 'competition' | 'exam' | 'exchange' | 'policy' | 'calendar';
  title: string;
  sources: string[];
  notice?: Notice;
  source?: Source;
  scope: string;
  state: 'active' | 'closed' | 'unverified' | 'historical' | 'upcoming' | 'reference';
  canPlan: boolean;
  steps: AffairStep[];
  verifiedAt: string;
  revision: string;
  milestone?: typeof returnMilestone;
};

export function originFor(url: string) {
  return 'notice:' + url.replace(/^https:\/\//, '');
}
const editionForOrigin = new Map<string, Edition>();
for (const e of editions) for (const p of publications(e)) editionForOrigin.set(originFor(p.url), e);
export function noticeEdition(origin?: string | null) {
  return origin ? editionForOrigin.get(origin) : undefined;
}

export function suggested(step: AffairStep, now: number) {
  const day = beijingDate(now);
  return step.recommendedDate < day ? day : step.recommendedDate;
}
export function matchesStep(event: CampusAffair, step: AffairStep, t: Link) {
  if (t.sourceId || t.actionId) return t.sourceId === event.eventId && t.actionId === step.id;
  // The old URL-only format has no way to disambiguate multiple actions.
  return event.steps.length === 1 && event.sources.some((url) => originFor(url) === t.origin);
}
export function booking(event: CampusAffair, step: AffairStep) {
  if (!event.canPlan || !event.steps.includes(step)) throw Error('请核对最新通知与适用范围。');
  const url = event.sources.find((u) => event.notice?.refs.some((r) => r.row.url === u));
  return {
    sourceId: event.eventId,
    actionId: step.id,
    sourceTitle: event.source?.title || event.notice?.title || event.title,
    sourceDate: step.due,
    origin: event.source ? 'source:' + event.source.id : originFor(url || event.sources[0]),
  };
}
// App and repository both use these exact identities. Never merge unrelated personal
// entries, undated source reviews or two actions that happen to fall on the same day.
export function sameNoticePlan(a: Link, b: Link) {
  const code = (x: Link) => {
    if (!x.origin?.startsWith('notice:')) return;
    const e = noticeEdition(x.origin);
    if (!e || e === modeling) return !x.actionId ? x.origin : undefined;
    if (x.actionId && (x.sourceId !== e.eventId || x.actionId !== 'review-registration')) return;
    return e.eventId;
  };
  const first = code(a);
  return !!first && first === code(b);
}

function assemble(
  edition: Edition,
  ns: Notice[],
  seed: Seed,
  profile: Profile,
  now: number,
): CampusAffair {
  const today = beijingDate(now);
  const sources = publications(edition).map((p) => p.url);
  const primary =
    edition === exchange && profile.campus === 'panjin' ? exchange.panjin.url : edition.url;
  const first = ns.find((n) => n.refs.some((r) => r.row.url === primary));
  // A stale bookmark must not authorize a new action. Require the applicable source,
  // and suspend suggestions when two live publishers disagree about the deadline.
  const notice = first ?? ns[0];
  const active = ns.filter((n) => !n.archived);
  const confirmed = !!first && !first.archived && active.every((n) => evidenceStatus(n) === 'verified');
  let state: CampusAffair['state'] = confirmed ? phase(edition, now) : 'unverified';
  let source: Source | undefined;
  let steps: AffairStep[];
  let scope = provision(edition, profile.campus === 'panjin');
  let eligible = true;
  if (!('planTitle' in edition)) {
    source = seed.sources.find(
      (s) => s.id === edition.eventId && s.kind === 'official' && s.url === edition.url,
    );
    const deadlines = seed.deadlines.filter((d) => d.sourceId === edition.eventId);
    if (
      !source ||
      source.publishedOn !== edition.publishedOn ||
      !edition.stepIds.every((id) => deadlines.some((d) => d.id === id)) ||
      deadlines.length !== edition.stepIds.length ||
      deadlines.some((d) => d.deadlineDate !== edition.day)
    )
      state = 'unverified';
    steps = deadlines.map((d) => ({
      id: d.id,
      title: d.title,
      due: d.deadlineDate,
      recommendedDate: d.deadlineDate,
    }));
    const match = source && applicability(source, profile, today, deadlines[0]);
    scope = match?.eligible ? '校区相符，报名与缴费需分别完成' : match?.label || scope;
    eligible = !!match?.eligible;
  } else {
    steps = [
      {
        id: 'review-registration',
        title: edition.planTitle,
        due: edition.day,
        ...('time' in edition ? { time: edition.time } : {}),
        recommendedDate: addDays(edition.day, -1),
      },
    ];
    if (edition === registration) {
      eligible = programmingStatus(profile, now, confirmed) === 'candidate';
      scope = programmingScope(profile, now, confirmed);
    }
  }
  if (state === 'unverified') scope = '来源或日期待复核，暂不建议办理时间';
  else if (state === 'closed') scope = '报名已截止';
  else if (state === 'upcoming') scope = '报名尚未开始';
  return {
    eventId: edition.eventId,
    category: edition === exam ? 'exam' : edition === exchange ? 'exchange' : 'competition',
    title: source?.title ?? edition.title,
    sources,
    source,
    notice,
    scope,
    state,
    steps,
    canPlan: state === 'active' && eligible,
    verifiedAt: edition.verifiedAt,
    revision: [
      edition.eventId,
      edition.publishedOn,
      edition.day,
      ...steps.map((s) => s.id + '@' + (s.time || 'date')),
    ].join('/'),
  };
}

export function campusAffairs(
  seed: Seed,
  items: readonly Notice[],
  profile: Profile,
  now: number,
): CampusAffair[] {
  const groups = new Map<Edition, Notice[]>();
  const index = new Map<string, Notice>();
  for (const n of items) {
    const e = editionFor(n);
    if (e) {
      const group = groups.get(e) ?? [];
      group.push(n);
      groups.set(e, group);
    }
    for (const ref of n.refs) index.set(ref.row.url, n);
  }
  const dates = editions.map((e) => assemble(e, groups.get(e) ?? [], seed, profile, now));
  // Policies and the registrar's calendar provide context only. Their publication dates,
  // admission years and semester boundaries are never application deadlines.
  for (const s of seed.sources) {
    if (s.kind !== 'official' || (s.category !== 'policy' && s.category !== 'calendar')) continue;
    const status = applicability(s, profile, beijingDate(now));
    dates.push({
      eventId: s.id,
      category: s.category,
      title: s.title,
      sources: [s.url],
      source: s,
      notice: index.get(s.url),
      state: s.historicalExample ? 'historical' : 'reference',
      canPlan: false,
      steps: [],
      scope: s.category === 'policy' && s.cohort ? s.cohort + ' 级 · ' + status.label : s.scopeNote,
      verifiedAt: s.checkedAt,
      revision: [s.id, s.publishedOn ?? s.checkedAt, s.cohort ?? ''].join('/'),
    });
  }
  const term = index.get(schoolLeaveURL);
  dates.push({
    eventId: returnMilestone.eventId,
    category: 'calendar',
    title: '春季报到注册',
    milestone: returnMilestone,
    verifiedAt: returnMilestone.verifiedAt,
    sources: [schoolLeaveURL],
    notice: term,
    revision: 'spring-2027/' + returnMilestone.publishedOn,
    state: validReturnNotice(term) ? 'reference' : 'unverified',
    canPlan: false,
    steps: [],
    scope: '报到日期仅用于核对返校安排，具体要求请看所在校区通知。',
  });
  return dates;
}

export function stepProgress(event: CampusAffair, tasks: readonly Link[]) {
  const added = event.steps.filter((s) => tasks.some((t) => matchesStep(event, s, t)));
  const remaining = event.steps.filter((s) => !added.includes(s));
  return { added, remaining };
}

export function actionable(events: CampusAffair[], tasks: readonly Link[], today: string, days = 7) {
  return events
    .filter(
      (e) =>
        e.canPlan &&
        stepProgress(e, tasks).remaining.some(
          (step) => step.due >= today && step.due <= addDays(today, days),
        ),
    )
    .sort((a, b) => a.steps[0].due.localeCompare(b.steps[0].due));
}

// A changed feed is evidence to inspect. It never mutates user plans or alarms.
export function lookupChange(
  task: { sourceDate?: string | null; sourceTitle?: string | null; origin?: string | null },
  n: Notice,
) {
  if (n.archived) return '原通知已离开近期列表，已保留个人安排。';
  if (n.multiple) return '来源中的日期不一致，已保留个人安排，请核对原文。';
  if (task.sourceDate && n.due && task.sourceDate !== n.due)
    return (
      '原日期 ' + task.sourceDate + '，当前日期线索 ' + n.due + '。个人日期和提醒未变，请核对原文。'
    );
  if (task.sourceDate && !n.due) return '通知中的日期暂时无法核实，已保留个人安排。';
  if (editionFor(n) && evidenceStatus(n) !== 'verified')
    return '通知信息变动，已保留个人安排，请核对原文。';
  if (task.sourceTitle && !editionFor(n) && n.title !== task.sourceTitle)
    return '通知标题有变化，请核对原文。个人安排未变。';
  return '';
}
