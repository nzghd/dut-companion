export type KnownCampus = 'lingshui' | 'kaifaqu' | 'panjin';
export type Campus = KnownCampus | 'unknown';
export type Profile = { campus: Campus; faculty: string | null; cohort: number | null };

export type Source = {
  id: string;
  title: string;
  publisher: string;
  url: string;
  kind: 'official' | 'community';
  openMode: 'browserSheet' | 'systemBrowser';
  category: 'guide' | 'entry' | 'service' | 'calendar' | 'resource' | 'policy' | 'notice' | 'community';
  keywords: string[];
  note: string;
  scopeNote: string;
  checkedAt: string;
  evidence: 'publicPage' | 'officialReference';
  referenceUrl?: string;
  publishedOn?: string;
  cohort?: number;
  admissionYear?: number;
  eventYear?: number;
  facultyScope?: string;
  campuses?: KnownCampus[];
  separateNotice?: KnownCampus[];
  historicalExample?: boolean;
};

export type Step = { id: string; task: string; hint: string; sourceIds: string[] };
export type Guide = { id: string; title: string; keywords: string[]; kind: 'editorial'; steps: Step[] };
export type Course = {
  id: string;
  title: string;
  aliases: string[];
  sourceFolders: { sourceId: string; folder: string }[];
  exercise: string;
};

export type Deadline = {
  id: string;
  sourceId: string;
  title: string;
  deadlineDate: string;
  precision: 'date';
  timeZone: 'Asia/Shanghai';
};

export type Calendar = {
  sourceId: string;
  academicYear: string;
  timeZone: 'Asia/Shanghai';
  note: string;
  windows: { term: number; week1Monday: string; through: string }[];
  breaks: { name: string; from: string; through: string }[];
  period7Example: Record<KnownCampus, [string, string]>;
};

export type Seed = {
  schemaVersion: 1;
  asOf: string;
  locale: 'zh-CN';
  timeZone: 'Asia/Shanghai';
  campusLabels: Record<Campus, string>;
  usage: string;
  sources: Source[];
  guides: Guide[];
  courses: Course[];
  deadlines: Deadline[];
  calendar: Calendar;
};
