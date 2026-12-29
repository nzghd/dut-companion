import type { StudyFilters } from '../catalog';
export const courses = {
  calculus: {
    title: '高数限时练习',
    tag: '高等数学 · 一元微积分',
    summary: '覆盖极限、连续、求导、最值和积分。',
    subject: 'calculus',
    name: /^(?:高数|高等数学|工数|微积分|calculus)(?:\(上\)|上|a1?)?/,
  },
  structures: {
    title: '数据结构限时练习',
    tag: '数据结构 · 基础与算法',
    summary: '覆盖链表、栈与队列、树、图、查找和排序。',
    subject: 'algo',
    name: /^(?:(?:软院|软件学院)(?:的)?)?(?:数据结构(?:与算法)?|datastructures?)/,
  },
} as const;
export type CourseId = keyof typeof courses;
const all = Object.keys(courses) as CourseId[];

export function mockCourses(filters: StudyFilters, practice = false): CourseId[] {
  if (
    filters.savedOnly ||
    filters.softwareOnly ||
    (filters.channel && filters.channel !== '原创') ||
    (filters.category && filters.category !== '习题')
  )
    return [];
  const q = (filters.query || '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/\s+/g, '')
    .replace(/[?!。]+$/, '');
  return all.filter((id) => {
    const { subject, name } = courses[id];
    if (filters.subject && filters.subject !== subject) return false;
    if (!q) return !!filters.subject || practice;
    if (!name.test(q) && !filters.subject && !/^(?:模拟卷|模拟考试|限时练习|限时自测)$/.test(q))
      return false;
    return /^(?:期末|往年|往届|历年|复习|限时|模拟|考前|真题|试卷|习题|题目|及答案|答案|考试|自测|试题|练习|测试|测验|题|卷|卷子)*$/.test(
      q.replace(name, ''),
    );
  });
}
