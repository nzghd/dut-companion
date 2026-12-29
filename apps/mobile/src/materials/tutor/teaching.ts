import { originals } from '../catalog/original';
import { recheck } from './evidence';
import { coach, hasAttempt, needs, type Coaching, type Need, type Problem } from './scaffold';
import type { Topic, HintStep, Action } from './protocol';
import { rank, probability, subnet, sql, force, radicalLimit } from './lessons';

export type PracticeTopic = Topic | 'AI 新题';
export type LocalTopic = Exclude<PracticeTopic, 'AI 新题'>;
export type Diagnosis = 'empty' | 'clarify' | 'misconception' | 'partial' | 'complete';
export type HintLevel = 0 | 1 | 2;
export type Guide = {
  status: Diagnosis;
  focus: string;
  pair?: Coaching['pair'];
  prompts: [string, string, string] | [string];
};
export type TeachingMove = Pick<Guide, 'focus' | 'status' | 'pair'> & {
  prompt: string;
  level: HintLevel;
};
type Lesson = {
  question: string;
  solution: string;
  diagnose: (answer: string, topic: LocalTopic) => Guide;
};

// The parallel problems are independent of the model. They never replace a catalog ID.
const lessons = new Map<string, Lesson>([
  [
    'practice-limit',
    {
      question: '当 x 趋于 0，求 (√(9 + 2x) − 3) / x 的极限，写出约分的条件。',
      solution:
        '分子分母同乘 √(9 + 2x) + 3。分子化简为 2x，在 x ≠ 0 时约去 x，剩下 2 / (√(9 + 2x) + 3)，极限是 2/6 = 1/3。',
      diagnose: radicalLimit,
    },
  ],
  [
    'practice-rank',
    {
      question: '实数方程组 x + y = 4，3x + 3y = 12 有唯一解吗？请通过消元说明，并写出自由变量个数。',
      solution:
        '第二式减去第一式的 3 倍得到 0 = 0。两种秩都为 1，有 2 − 1 = 1 个自由变量。取 y = t，则 x = 4 − t，t 为任意实数，故有无穷多解。',
      diagnose: rank,
    },
  ],
  [
    'practice-conditional',
    {
      question:
        '东线 60 人中有 6 人迟到，西线 40 人中有 8 人迟到。两线人员不重叠。从全部未迟到者中等概率抽 1 人，来自西线的概率是多少？说明分母。',
      solution:
        '东线准时的有 60 − 6 = 54 人，西线有 40 − 8 = 32 人。共 86 人可抽，其中西线占 32/86 = 16/43。',
      diagnose: probability,
    },
  ],
  [
    'practice-ip',
    {
      question:
        '已知主机地址 203.0.113.46/28。有人说下一个地址也能分给普通主机。请判断，并写出广播地址和可用主机数。',
      solution:
        '主机位 4 位，块长 16。46 所在块为 32～47，网络地址是 203.0.113.32。下一个地址 203.0.113.47 是广播地址，不能分配。去掉首尾后可用 14 个。',
      diagnose: subnet,
    },
  ],
  [
    'practice-sql',
    {
      question:
        '表 records(course, score) 中甲课有 80、85、NULL 三条，乙课有 79、90 两条。先保留 score >= 80 的行，再按课分组，至少 2 条才入选。哪些课入选？请给出各课筛选后的行数。',
      solution:
        '甲课保留 80 和 85，NULL 的比较结果未知，不能通过筛选。乙课只保留 90。甲有 2 条，乙有 1 条，只有甲满足 HAVING COUNT(*) >= 2。',
      diagnose: sql,
    },
  ],
  [
    'practice-force',
    {
      question:
        '2 kg 的滑块在水平面向右滑动，只受重力、支持力、动摩擦力和水平向右的 4 N 拉力。动摩擦因数 0.20，g = 10 m/s²。求此时加速度，并说明运动状态。',
      solution:
        '支持力 20 N，动摩擦力为 0.20 × 20 = 4 N，向左。水平合力为 4 − 4 = 0 N，加速度为 0 m/s²。滑块保持向右匀速直线运动。',
      diagnose: force,
    },
  ],
]);
export const localVariation = (id: string) => lessons.get(id);

const exercises = new Map(originals.map(({ id, exercise }) => [id, exercise]));

// An arbitrary prompt has no catalog identifier and never inherits an answer key.
export type Task = { topic: PracticeTopic } & (
  { id: string; problem?: never } | { problem: Problem; id?: never }
);

export function nextTeachingMove({
  id,
  topic,
  answer,
  hintLevel = 0,
  previousFocus,
  problem,
  need,
  revision,
  pairStart,
}: Task & {
  answer: string;
  hintLevel?: HintLevel;
  previousFocus?: string;
  need?: Need;
  revision?: 'changed' | 'explained';
  pairStart?: number;
}): TeachingMove {
  const exercise = id ? exercises.get(id) : undefined;
  const lesson = id ? localVariation(id) : undefined;
  const context =
    problem ??
    (topic === '例题' && exercise
      ? { question: exercise.question, concept: exercise.concept }
      : topic === '自测' && exercise
        ? { question: exercise.check, original: exercise.question, concept: exercise.concept }
        : topic === '变式' && lesson
          ? { question: lesson.question, concept: exercise?.concept }
          : { question: '', unverified: true });
  const input = answer
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[−–—]/g, '-')
    .replace(/[×·]/g, '*')
    .replace(/÷/g, '/')
    .trim();

  // A question the learner actually asks takes precedence over an inferred topic.
  const common = coach(context, answer, need, revision, pairStart);
  const statedGap = common.focus === 'missing' || common.focus === 'uncertain';
  const local =
    lesson && !problem && !need && !statedGap && topic !== 'AI 新题'
      ? lesson.diagnose(input, topic)
      : undefined;
  const doubt =
    local?.status === 'complete' && exercise && lesson
      ? recheck(
          answer,
          context.question,
          topic === '例题' ? exercise.solution : topic === '自测' ? exercise.answer : lesson.solution,
        )
      : undefined;
  const guide: Guide = doubt ?? local ?? common;
  const status = input ? guide.status : 'empty';
  const focus = [id ?? 'local', topic, need ?? '', status, guide.focus].join('/');
  const level =
    guide.status === 'complete' || (previousFocus && previousFocus !== focus) ? 0 : hintLevel;
  return {
    status,
    focus,
    level,
    prompt: guide.prompts[level] ?? guide.prompts[0],
    ...(guide.pair ? { pair: guide.pair } : {}),
  };
}

// One instance per displayed problem, kept in the mounted exercise only. A comparison
// snapshots one draft on demand. Notes and predictions are never part of the API attempt.
export type Draft = {
  text: string;
  need?: Need;
  move?: TeachingMove;
  previous?: TeachingMove;
  review?: { index: number; prediction: string; revealed: boolean };
  revision?: { before: string; index?: number; reason: string };
  sawHelp?: boolean;
  submitted?: 'beforeHelp' | 'afterHelp';
};

export type Feedback = { text: string; hintStep?: HintStep; suggestion?: Need };
// Optional, closed vocabulary only. A model cannot add an action, supply instructions,
// or attach its own free text to the next request. Ordinary prose works without a tag.
export function teacherFeedback(text: string, action: Action, hintStep?: HintStep): Feedback {
  if (action === '检查思路') {
    const split = text.lastIndexOf('\n');
    const body = text.slice(0, split).trim();
    const line = text.slice(split + 1).trim();
    const suggestion = needs.find(
      (need) => line === '练习方向：' + need || line === '练习方向:' + need,
    );
    if (split > 0 && body && suggestion) return { text: body, suggestion };
  }
  return { text, hintStep };
}

// Record only whether help preceded the first real check, never whether the
// learner was right. Asking for a hint on an empty sheet is not a submission.
export function afterFeedback(draft: Draft, action: Action): Draft {
  if (action === '换题练习') return draft;
  return {
    ...draft,
    sawHelp: true,
    submitted:
      draft.submitted ??
      (action === '检查思路' && hasAttempt(draft.text)
        ? draft.sawHelp
          ? 'afterHelp'
          : 'beforeHelp'
        : undefined),
  };
}

export function editDraft(draft: Draft, text: string): Draft {
  if (draft.text === text) return draft;
  return {
    ...draft,
    text,
    move: undefined,
    previous: draft.move ?? draft.previous,
    need: undefined,
    review: undefined,
  };
}

export function guideDraft(task: Task, draft: Draft, need?: Need): Draft {
  const { text, move, previous } = draft;
  const selection = need ?? (move ? draft.need : undefined);
  const last = move ?? previous;
  const revision = changed(draft)
    ? draft.revision?.reason.trim()
      ? ('explained' as const)
      : ('changed' as const)
    : undefined;
  const request = {
    ...task,
    answer: text,
    need: selection,
    revision,
    pairStart: need ? 0 : move?.pair?.start,
  };
  let next = nextTeachingMove(request);
  // A change of task, difficulty or line of reasoning restarts with minimal help.
  if (
    !need &&
    last &&
    next.focus === last.focus &&
    (move || (next.prompt === last.prompt && text.trim())) &&
    last.level < 2
  ) {
    next = nextTeachingMove({ ...request, hintLevel: last.level === 0 ? 1 : 2 });
  }
  return {
    ...draft,
    move: next,
    previous: undefined,
    need: selection,
    review: undefined,
    submitted:
      draft.submitted ??
      (!need && !move && hasAttempt(text) ? (draft.sawHelp ? 'afterHelp' : 'beforeHelp') : undefined),
    sawHelp: draft.sawHelp || next.status !== 'complete',
  };
}

export function checkNextPair(task: Task, draft: Draft): Draft {
  const pair = draft.move?.pair;
  if (!pair || pair.start + 2 >= pair.total) return draft;
  return {
    ...draft,
    move: nextTeachingMove({
      ...task,
      answer: draft.text,
      need: draft.need,
      pairStart: pair.start + 1,
    }),
  };
}

export function startReview(draft: Draft): Draft {
  return hasAttempt(draft.text)
    ? { ...draft, review: { index: 0, prediction: '', revealed: false } }
    : draft;
}

export function reviseStep(draft: Draft): Draft {
  if ((draft.review && !draft.review.revealed) || !hasAttempt(draft.text)) return draft;
  return {
    ...draft,
    revision: { before: draft.text, index: draft.review?.index, reason: '' },
    review: undefined,
    move: undefined,
    previous: draft.review ? undefined : (draft.move ?? draft.previous),
    need: undefined,
    sawHelp: !!draft.review || draft.sawHelp,
  };
}

export function changed(draft: Draft) {
  return !!draft.revision && !!draft.text.trim() && draft.text.trim() !== draft.revision.before.trim();
}
