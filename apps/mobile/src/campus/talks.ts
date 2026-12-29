import { addDays, beijingDate, parseBeijingTime, type Campus } from '@dut/domain';

// A publication date or a submission deadline is never an event time.
// Only hand-checked starts with a venue and a source can appear here.
const talks = [
  {
    page: 'algebra',
    title: 'C*-子代数空间的拓扑与随机子代数',
    day: '2026-12-30',
    start: '13:30',
    end: '16:30',
    venue: '数学科学学院 524 讨论班教室',
  },
  {
    page: 'knots',
    title: 'Twisted Knots and the B-Index Polynomial',
    day: '2026-12-30',
    start: '14:30',
    end: '15:30',
    venue: '数学科学学院 115 大报告厅',
  },
] as const;
export function upcomingTalks(now: number, campus: Campus, host: string) {
  if ((campus !== 'unknown' && campus !== 'lingshui') || (host && host !== 'math')) return [];
  const through = addDays(beijingDate(now), 6);
  return talks.filter((t) => t.day <= through && parseBeijingTime(t.day, t.start) > now);
}
