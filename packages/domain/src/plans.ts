import type { Deadline, Profile, Source } from './model';
import { isDate } from './dates';

export type Applicability = {
  eligible: boolean;
  label: string;
  code: 'eligible' | 'campus' | 'separate' | 'cohort' | 'faculty' | 'history' | 'expired' | 'unknown';
  expired: boolean;
  historical: boolean;
};

const campusNames = { lingshui: '凌水', kaifaqu: '开发区', panjin: '盘锦' };

export function applicability(
  source: Source,
  profile: Profile,
  today: string,
  deadline?: Deadline,
): Applicability {
  const { campus, cohort, faculty } = profile;
  const invalidDate = !isDate(today) || (deadline && !isDate(deadline.deadlineDate));
  const expired = Boolean(!invalidDate && deadline && today > deadline.deadlineDate);
  const historical = !!source.historicalExample;
  const todayDue = deadline?.deadlineDate === today && !invalidDate;
  const result = (code: Applicability['code'], description: string): Applicability => {
    const parts = [description];
    if (historical) parts.push('历史示例');
    if (expired) parts.push('已过期，转为历史');
    else if (todayDue && !historical) parts.push('今日截止，具体时间见原文');
    return {
      code,
      eligible: code === 'eligible',
      label: parts.filter(Boolean).join(' · '),
      expired,
      historical,
    };
  };
  if (campus !== 'unknown') {
    if (source.separateNotice?.includes(campus))
      return result('separate', campusNames[campus] + '另行通知');
    if (source.campuses && !source.campuses.includes(campus)) return result('campus', '校区不符');
  }
  if (source.cohort != null && cohort != null && source.cohort !== cohort) {
    return result('cohort', `年级不符，仅适用于 ${source.cohort} 级`);
  }
  if (source.facultyScope && faculty && source.facultyScope !== faculty)
    return result('faculty', '学院不符');
  if (historical) return result('history', '');
  if (expired) return result('expired', '');
  if (invalidDate || (deadline && source.id !== deadline.sourceId))
    return result('unknown', '请核对原文和日期');
  if (
    (source.campuses && campus === 'unknown') ||
    (source.separateNotice?.length && !source.campuses?.length)
  )
    return result('unknown', '请确认适用校区');
  if (source.cohort != null && cohort == null) return result('unknown', '请确认入学年级');
  if (source.facultyScope && !faculty) return result('unknown', '请确认学院');
  // An admission year or competition year alone is never a scope check.
  if (!source.campuses?.length && source.cohort == null && !source.facultyScope) {
    return result('unknown', '适用范围请核对原文');
  }
  return result('eligible', todayDue ? '' : '范围匹配，资格以原文为准');
}

// Encode the pair, preserving boundaries even if an ID contains punctuation.
export function taskKey(sourceId: string, actionId: string): string {
  return JSON.stringify([sourceId, actionId]);
}

export function nextDone(done: boolean, target: boolean): boolean {
  return done === target ? done : target;
}
