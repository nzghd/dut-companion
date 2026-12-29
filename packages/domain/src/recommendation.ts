import type { Profile, Seed, Source, Step } from './model';

// Fixed directories, independent of any private documents imported on the device.
export const departmentPages = {
  math: 'https://math.dlut.edu.cn/bksjy/tzgg.htm',
  software: 'https://ss.dlut.edu.cn/rcpy/bkspy/bkstz.htm',
} as const;
const departments = { math: '数学科学学院', software: '软件学院' };
function department(faculty: keyof typeof departmentPages): Source {
  const publisher = departments[faculty];
  return {
    id: faculty + '-ug',
    title: publisher + '本科通知',
    publisher,
    facultyScope: faculty,
    url: departmentPages[faculty],
    kind: 'official',
    openMode: 'systemBrowser',
    category: 'guide',
    keywords: [publisher, faculty === 'math' ? '数院' : '软院', '推免', '本科通知', '保研'],
    note: '在本科通知中查找入学年级对应的推荐办法、综合成绩排序方案及修订附件。拟推荐名单与研究生接收简章不能替代计分文件。',
    scopeNote: '院系公告目录。收录范围和更新情况请以学院发布为准。',
    checkedAt: '2026-12-29',
    evidence: 'publicPage',
  };
}
// Extend only the in-memory catalogue. Keep the original seed intact.
export function withDepartments(seed: Seed): Seed {
  const additions = [department('math'), department('software')];
  return {
    ...seed,
    sources: [...seed.sources.filter((s) => !additions.some((d) => d.id === s.id)), ...additions],
  };
}

export function guideSources(step: Step, profile: Profile): string[] {
  if (step.id !== 'recommend-1' && step.id !== 'recommend-3') return step.sourceIds;
  const primary =
    profile.faculty === 'math'
      ? 'math-ug'
      : profile.faculty === 'software'
        ? 'software-ug'
        : profile.faculty === 'future-ai'
          ? 'faculty'
          : 'teach';
  if (step.id === 'recommend-3') return [primary, 'graduate'];
  return primary === 'faculty' && profile.cohort === 2023 ? [primary, 'recommend23'] : [primary];
}

export function recommendationScope(profile: Profile) {
  if (profile.cohort !== 2024) return null;
  if (profile.faculty === 'math') return 'math24';
  if (profile.faculty === 'future-ai') return 'ai24';
  return null;
}

// A graduation year and a notice year cannot identify a student's entry cohort.
// Do not silently borrow the current profile when the query is about someone else.
export function recommendationSearch(query: string, profile: Profile): Profile | undefined {
  const q = query.normalize('NFKC').replace(/\s/g, '');
  if (!/推免|保研|推荐免试/.test(q) || /接收|拟录取|预报名|推免生招生|复试/.test(q)) return;
  const mentioned = [
    /数学科学学院|数学学院|数院/.test(q) && 'math',
    /软院|软件学院/.test(q) && 'software',
    /未来技术|人工智能/.test(q) && 'future-ai',
  ].filter((s): s is string => !!s);
  if (
    mentioned.length > 1 ||
    (/学院/.test(q) && !/数学科学学院|数学学院|软件学院|未来技术学院|人工智能学院/.test(q))
  )
    return;
  const faculty = mentioned[0] ?? profile.faculty;
  const years = [...q.matchAll(/(?:^|[^\d])(?:20)?(\d{2})级/g)];
  if (years.length > 1) return;
  const cohort = years.length
    ? 2000 + Number(years[0][1])
    : faculty === profile.faculty && !/\d{2}(?:届|年)|20\d{2}/.test(q)
      ? profile.cohort
      : null;
  return { ...profile, faculty, cohort };
}
