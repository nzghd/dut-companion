// Pure, subject-independent coaching. The hint path cannot read a solution or a previous answer.
export type Problem = {
  question: string;
  concept?: string;
  original?: string;
  unverified?: boolean;
};
export const needs = ['读懂题意', '找个方法', '核对依据'] as const;
export type Need = (typeof needs)[number];
export type Coaching = {
  status: 'clarify';
  focus: string;
  prompts: [string, string, string];
  pair?: { start: number; total: number };
};

// Keep mathematical punctuation, decimals and lists intact. Show one sentence or line at a time.
// A single-sentence answer stays whole and can only be opened explicitly.
export function stepsOf(text: string) {
  return (text.replace(/\r\n?/g, '\n').match(/[^。！？\n]+[。！？]*|[。！？]+/gu) ?? [])
    .map((line) => line.trim())
    .filter((line) => /[^。！？?!，,；;\s]/u.test(line));
}

function excerpt(s: string) {
  const value = Array.from(
    s
      .replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, ' ')
      .replace(/[。？！?!]+$/gu, '')
      .replace(/[？?]/gu, '…')
      .replace(/\s+/gu, ' ')
      .trim(),
  );
  return value.length > 52 ? value.slice(0, 49).join('') + '…' : value.join('');
}

function plan(focus: string, first: string, method: string, example: string): Coaching {
  return { status: 'clarify', focus, prompts: [first, method, example] };
}

export function hasAttempt(text: string) {
  return (
    stepsOf(text).length > 0 &&
    !/^(?:我|还|完全|真的|有点|暂时|实在|就是|不太)*(?:不明白|看不懂|没看懂|不懂|没思路|不清楚|不会(?:做|写|算)?|不知道|不知道怎么开始|卡住了|怎么做)[呢呀啊了嘛。！？!?\s]*$/.test(
      text.trim(),
    )
  );
}

export function coach(
  problem: Problem,
  draft: string,
  need?: Need,
  revision?: 'changed' | 'explained',
  pairStart = 0,
): Coaching {
  const text = draft.trim();
  const parts = stepsOf(problem.question);
  const task = parts.find((line) => /[?？]$/.test(line)) ?? parts.at(-1) ?? '';
  const target = excerpt(
    task.split(/，(?=求|算出|推测|说明|写出|请|证明|判断|列出|计算|找出|分析|比较)/u).at(-1) ?? task,
  );
  const first = excerpt(parts[0] === task ? task.split('，')[0] : (parts[0] ?? ''));
  const given = first && first !== target ? '「' + first + '」' : '已知信息';
  const goal = target ? '「' + target + '」' : '题目最后的要求';
  const lines = stepsOf(text);
  const stated = excerpt(lines[0] ?? '');
  const noStep = !hasAttempt(text);
  const method = excerpt(stepsOf(problem.concept ?? '')[0] ?? '');
  const idea = method ? '试试这个方法「' + method + '」。' : '从要得到的结论往前推一步。';
  const judgment = /是否|能否|可否|能不|能.*吗|正确|成立|断定|判断|说明理由|合理|支持|证明|吗$/u.test(
    target,
  );
  const opening = judgment
    ? '只看' + given + '，它能直接支持哪一条判断？'
    : /设计|列出|举例|建议|撰写|编写|选择|方案/.test(target)
      ? '要完成' + goal + '，第一个需要满足的要求是什么？'
      : '先看' + goal + '。' + given + '能帮你确定什么？';
  if (problem.unverified && !need && noStep) {
    return plan(
      'verify',
      '先核对新题。要回答' + goal + '，题里的条件够用吗？',
      '从' + given + '出发，哪些信息只能靠自己假设？',
      '试着保留全部已知条件，换一种解释。能得到不同的结果吗？',
    );
  }
  if (need === '读懂题意' || (!need && noStep)) {
    if (problem.original) {
      const prior = stepsOf(problem.original);
      const at = parts.findIndex((line, i) => line !== prior[i]);
      const changedLine = excerpt(parts[at] ?? parts[0] ?? '');
      return plan(
        'change',
        '先看「' + (changedLine || '自测要求') + '」。和原题相比，哪处条件或要求变了？',
        at > 0 && prior[at]
          ? '原题这里写的是「' + excerpt(prior[at]) + '」。原来的哪一步最先受影响？'
          : idea + '原来的哪一步最先受影响？',
        '写一行「原来用到…，现在改成…」。要回答' + goal + '，接下来该重做哪一步？',
      );
    }
    return plan(
      'goal',
      need ? '先看' + goal + '。你会怎么向同学复述这个要求？' : opening,
      idea + (judgment ? '哪些信息还得另找证据？' : '先用题里的哪一项试试？'),
      judgment
        ? '用「材料直接说明…，还无法说明…」来分开写。哪个判断需要补证据？'
        : '先把' + given + '写在箭头左边。右边能填上哪一个中间结果？',
    );
  }
  if (need === '找个方法') {
    return plan(
      'strategy',
      '从' + goal + '往前想，先弄清什么就能接着做？',
      idea + '这一步要用到题里的哪个条件？',
      '把' + given + '代入你选的规则。先能确定哪一项？',
    );
  }
  if (need === '核对依据' && noStep) {
    return plan(
      'evidence',
      '对照' + goal + '，你准备先写下哪一个判断？',
      '回看' + given + '。哪些结论还不能直接推出？',
      '试写「我判断…，依据是…」。哪一句能让别人检查你的判断？',
    );
  }
  // A learner may identify a bottleneck in any line. Do not treat the ordering of
  // two statements as evidence of which one is the premise.
  const missing = /还(?:要|需要|得)(?:先)?(?:知道|确认|了解|补充)|缺少|条件不足|信息不够/;
  const at = lines.findIndex(
    (line) =>
      missing.test(line) ||
      /[?？]|不确定|不能确定|不明白|没看懂|没想好|看不懂|卡在|不会做|不知道|不知怎么/.test(line),
  );
  if (at >= 0 && missing.test(lines[at])) {
    return plan(
      'missing',
      '你提到「' + excerpt(lines[at]) + '」。如果这条信息有两种可能，判断会怎么变？',
      '先保持题面给的其他条件不变。两种情况都说得通吗？',
      '分开写「若是甲，就…；若是乙，就…」。要区分两种情况，最少还要问什么？',
    );
  }
  if (at >= 0) {
    return plan(
      'uncertain',
      at > 0
        ? '你写到「' + excerpt(lines[at]) + '」。回看上一步，哪条条件还可以继续用？'
        : '你提到「' + excerpt(lines[at]) + '」。为了回答' + goal + '，最想先确认什么？',
      at > 0
        ? '回到上一句「' + excerpt(lines[at - 1]) + '」。这一步已经确定了什么？'
        : '把题面明确给出的信息和需要假设的内容分开。你刚才用的是哪一种？',
      '先写「如果补充…，就能判断…」。不补这一条时还有其他可能吗？',
    );
  }
  if (!need && revision) {
    return plan(
      'revision-' + revision,
      revision === 'explained'
        ? '你已写下改动理由。换一个条件后，怎样检验「' + stated + '」是否仍然成立？'
        : '对比两次写法。题里哪条信息让你改了这一步？',
      '先固定其他条件，只改变你用到的那一条。原先哪一步得重做？',
      '试写「原先假设…，现在依据…」。换题后，你会先检查哪一点？',
    );
  }
  if (lines.length > 1) {
    const start =
      Number.isInteger(pairStart) && pairStart >= 0 && pairStart + 1 < lines.length ? pairStart : 0;
    const where = start === 0 ? '先核对前两步' : '核对第 ' + (start + 1) + '、' + (start + 2) + ' 步';
    return {
      ...plan(
        'link-' + start,
        where +
          '。「' +
          excerpt(lines[start]) +
          '」和「' +
          excerpt(lines[start + 1]) +
          '」之间有什么依据？',
        idea + '哪一句还需要补充条件？',
        '按「因为…，所以…」重排这两步。要让推理成立，还需要补哪条理由？',
      ),
      pair: { start, total: lines.length },
    };
  }
  return plan(
    'evidence',
    judgment
      ? '你写了「' + stated + '」。对照' + given + '，哪里有直接证据？'
      : '你写了「' + stated + '」。从' + given + '到这一步，用了什么关系？',
    idea + '它和「' + stated + '」之间还缺哪一步？',
    '试着补全「因为…，所以' + stated + '」。换一个条件，结论还成立吗？',
  );
}
