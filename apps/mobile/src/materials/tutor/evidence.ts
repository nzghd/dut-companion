import type { Coaching } from './scaffold';

// A second look at a *positive* local check, never a way to award credit.
// Use only explicit inconsistencies and invite the learner to explain. A different
// intermediate value, word or unit might well be legitimate in an alternative solution.
function doubt(focus: string, prompt: string, next: string): Coaching {
  return {
    status: 'clarify',
    focus,
    prompts: [
      prompt,
      next,
      '只保留你认可的那一步，写成「条件 → 依据 → 结论」。和题目逐项比，哪一处还需确认？',
    ],
  };
}

function normalize(text: string) {
  return text.normalize('NFKC').replace(/[−–—]/g, '-').replace(/\s+/g, '').toLowerCase();
}
// Preserve unit case (e.g. N and n). Never merge an entire following word into a number.
const quantities = (s: string) =>
  Array.from(
    s
      .normalize('NFKC')
      .matchAll(/(?:\d+(?:\.\d+)?|\.\d+)[ \t]*(?:[a-zA-Z]{1,4}(?:\/[a-zA-Z]{1,4}\d*)?(?![a-zA-Z])|%)/g),
    (m) => m[0].replace(/\s+/g, ''),
  );

export function recheck(answer: string, question: string, solution: string): Coaching | undefined {
  const current = answer.split(/改为|改成|更正为?|改答|现在的答案是/).at(-1)!;
  const a = normalize(current);
  const q = normalize(question),
    key = normalize(solution);
  const conflict = a.match(/或者|也可能|但(?:是)?|然而|必然|一定|立即|无条件/);
  if (conflict && !key.includes(conflict[0]))
    return doubt(
      'qualification',
      '再看「' + conflict[0] + '」后面的说法。它在原来的条件下也成立吗？',
      '把两种说法分别写下来。它们各自需要哪些条件？',
    );

  const negative = a.match(/(?:^|[^\da-z.)])(-\d+(?:\.\d+)?(?:\/\d+)?)/)?.[1];
  if (negative && !key.includes(negative))
    return doubt(
      'sign',
      '先确认「' + negative + '」前面的负号。它表示方向、差值，还是写入时多了一笔？',
      '把结果代回原条件，先不算数值。这个量可以取负值吗？',
    );
  const known = new Set(quantities(question + '。' + solution));
  const value = quantities(current).find((x) => !known.has(x));
  if (value)
    return doubt(
      'quantity',
      '还不能核实「' + value + '」。能写出得到这个量的一步吗？',
      '把数字、单位和所指的量放在同一行。每一项都和题目对得上吗？',
    );

  for (const [, word] of key.matchAll(/(?:不|没|未)([\u3400-\u9fff]{2})/g)) {
    const index = a.indexOf(word);
    if (index >= 0 && (index === 0 || !/[不没未非]/.test(a[index - 1])))
      return doubt(
        'polarity',
        '你写的「' + word + '」具体针对哪一项？',
        '试着把符合条件和不符合条件的情形分开写。哪一项容易弄反？',
      );
  }
  // Compare only named alternatives that both occur in the problem.
  for (const [, verb, name] of q.matchAll(
    /(来自|属于|取自|面向|针对|选取|考察|测量|调查)([\u3400-\u9fff]{2})/g,
  )) {
    const at = a.indexOf(verb);
    if (at < 0) continue;
    const other = a.slice(at + verb.length, at + verb.length + 2);
    if (other.length === 2 && name !== other && q.includes(other) && !q.includes(verb + other))
      return doubt(
        'object',
        '题里和作答里都提到了不同对象。你这里要核对的是「' + other + '」吗？',
        '把条件限定的范围和最后要回答的对象分开。哪一个决定你引用的数据？',
      );
  }
}
