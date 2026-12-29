import type { Diagnosis, Guide, LocalTopic } from './teaching';

// Conservative checks for short, explicit steps. Do not guess a grade from a topic word.
function step(
  status: Exclude<Diagnosis, 'complete' | 'empty'>,
  focus: string,
  first: string,
  method: string,
  example: string,
): Guide {
  return { status, focus, prompts: [first, method, example] };
}
function done(prompt: string): Guide {
  return { status: 'complete', focus: 'verify', prompts: [prompt] };
}
function compact(input: string) {
  return input
    .replace(/\s+/g, '')
    .split(/改成|改为|更正为?|应该改成|改答[：:]?|现在的答案是/)
    .pop()!;
}
function ambiguous(s: string) {
  return /[?？]|不确定|没写|不会|不知道|没看懂|缺少|条件不足|信息不足|不够判断|好像|可能是|似乎|还是.*或/.test(
    s,
  );
}

// The three curated limits are (sqrt(a² + kx) - a) / x. Only acknowledge a
// short, explicit rationalisation with a separate, unambiguous final value.
export function radicalLimit(input: string, topic: LocalTopic): Guide {
  const [a, k] = topic === '例题' ? [2, 1] : topic === '自测' ? [2, 3] : [3, 2];
  const s = compact(input)
    .normalize('NFKC')
    .toLowerCase()
    .replace(/根号|sqrt/g, '√')
    .replace(/[。.!！]+$/, '');
  const factor = '√(' + a * a + '+' + (k === 1 ? '' : k) + 'x)+' + a;
  const prompts = [
    '直接代入会得到 0/0。怎样把分子中相减的两个数变成平方差？',
    '不改变分式的值，分子和分母应该同时乘哪个共轭式？',
    '试着同乘 ' + factor + '。平方差展开后，分子还剩几倍的 x？',
  ] as const;
  if (
    !s ||
    ambiguous(s) ||
    s.length > 240 ||
    /[?？]|没|不对|可能|不能|不该|不是|不要|或者|也许|不知|错|(?:^|[^≠])x=0时约|[+-]\d+\/\d+.*[+-]\d+\/\d+/.test(
      s,
    )
  )
    return step('clarify', 'rationalise', ...prompts);
  if (/直接(?:令|代入|取)x?=?0.{0,5}(?:约|得|等于)|先(?:令|取)x=0|0\/0=/.test(s)) {
    return step(
      'misconception',
      'zero',
      '原式在 x = 0 处分母是多少？',
      'x 趋于 0 与 x 已等于 0 有什么区别？',
      '先在 x ≠ 0 的邻域里化简。分子有哪个能与分母相消的因子？',
    );
  }
  const last = s.match(
    /(?:^|[,，;；。:=：]|得(?:到)?|为|所以|结果是|极限是)(-?\d{1,7}(?:\.\d{1,7})?)(?:\/(\d{1,7}))?$/,
  );
  const rational = /有理化|共轭/.test(s) || (s.includes(factor) && /乘/.test(s));
  const cancel = /(?:消|约)(?:去|掉|分|了|公因[式子]){0,2}x|x(?:约掉|消掉|约去)/.test(s);
  if (last) {
    const den = Number(last[2] ?? 1);
    const matches = den > 0 && Number(last[1]) * 2 * a === k * den;
    const prior = s.slice(0, last.index);
    // Compare whole coefficients. Substring tests accept 2x for x or 13x for 3x.
    const coefficients = [
      ...prior.matchAll(/分子(?:化简后|化简|展开后|变)?(?:为|是|变成|成|=)([^,，。;；]*?)x/g),
    ];
    const conflict =
      /\d\/\d|\d\.\d|[+*/-]$|^x=0|x=0[，,]约|0\/0=/.test(prior) ||
      prior.replaceAll(factor, '').includes('√') ||
      coefficients.some(([, n]) => (n === '' ? 1 : Number(n)) !== k);
    if (conflict)
      return step(
        'clarify',
        'one-value',
        '先核对你写下的式子，哪一项是共轭因子？',
        '分子乘的是根式与常数的和还是差？',
        '只保留一次化简和一个结果，可以写清约分的条件吗？',
      );
    if (matches && rational && cancel)
      return done(
        '有理化、约去 x 和最后的数值都吻合。约分用的是趋近过程中 x ≠ 0。换一个根号内的系数，再试试。',
      );
    if (matches)
      return step(
        'partial',
        'how',
        '数值吻合。能补上分子怎样变成 x 的倍数、为什么可以约掉 x 吗？',
        prompts[1],
        prompts[2],
      );
    return step(
      'misconception',
      'value',
      '最后的数值还需核对。展开平方差后，x 前面的系数是多少？',
      '约分后分母的两项分别趋于什么数？',
      '约分后分子为 ' + k + '，分母是 ' + factor + '。这时再取极限得到多少？',
    );
  }
  if (rational)
    return step(
      'partial',
      'cancel',
      '有理化的方向可行。消掉根号后，分子还剩什么？',
      '在 x ≠ 0 时能先约去哪个公因子？',
      '约去 x 后，分母是 ' + factor + '。再代入 0，得到什么数值？',
    );
  return step('clarify', 'rationalise', ...prompts);
}

export function rank(input: string, topic: LocalTopic): Guide {
  const s = compact(input);
  const unique =
    /唯一解|只有一[组个]解|唯一确定/.test(s) &&
    !/不.{0,5}唯一|非唯一|未必|不能|并非|不一定|无穷|不是/.test(s);
  // Match an entire count, never the final digit of 11 or the start of 1.5.
  const counts = [
    ...s.matchAll(
      /([+-]?\d+(?:\.\d+)?|[零一二三四五六七八九十百两]+)个?自由变[量元]|自由变[量元](?:个数|数)?[有为是=:]*([+-]?\d+(?:\.\d+)?|[零一二三四五六七八九十百两]+)/g,
    ),
  ].map((m) => m[1] ?? m[2]);
  const wrongCount = counts.some((n) => n !== '一' && Number(n) !== 1);
  if (topic !== '自测' && wrongCount)
    return step(
      'clarify',
      'free-count',
      '先核对自由变量个数。它能比未知量总数还多吗？',
      '只数消元后互相独立的约束。它们分别确定了几个未知量？',
      '用未知量总数减去系数矩阵的秩，结果和你写的个数相同吗？',
    );
  const free = counts.length > 0 || /(?:^|[^\d.])(?:3-2|2-1)=1(?![\d.])/.test(s);
  const dependent =
    /重复|冗余|线性相关|(?:第二|第2|二)(?:式|行).{0,8}(?:倍|多余)|秩[都均为是=]*2|两[条个]独立/.test(s);
  const conflict =
    /(?:0=1|1=0|0≠1|出现矛盾|得到矛盾|左右.{0,6}不一致|增广.{0,5}秩.{0,3}3)/.test(s) &&
    !/不会|没有矛盾|不矛盾|不可能/.test(s);
  const none = /无解|不相容|没有解/.test(s) && !/不是无解|并非无解/.test(s);
  if (topic === '自测') {
    if (!ambiguous(s) && none && conflict && !unique)
      return done('你用消元或秩的矛盾解释了无解。换个系数后，再试试判断行之间的关系。');
    if (!ambiguous(s) && (none || conflict))
      return step(
        'partial',
        'contradiction',
        none
          ? '无解的结论相符。能写出导致矛盾的那一行吗？'
          : '你找到了矛盾行。这一行对相容性意味着什么？',
        '把第二行减去第一行的两倍。等号右边还会一起消掉吗？',
        '消去未知数后左边为 0，右边是 7 − 2 × 3。两边能相等吗？',
      );
    return step(
      !ambiguous(s) && (free || unique || /仍相容|无穷多解/.test(s)) ? 'misconception' : 'clarify',
      'rhs',
      '右端改成了 7。第一式乘 2 后，右边也能和第二式对上吗？',
      '做第二行减两倍第一行，注意常数列。右端还剩多少？',
      '左侧的 x、y、z 都消去了。等式 0 = 7 − 6 能成立吗？',
    );
  }
  if (topic === '变式') {
    const zero = /0=0|秩[都是为=]*1|(?:3|三)倍|重复/.test(s);
    if (!ambiguous(s) && zero && free && !unique && !none && /无穷|无限|不唯一|非唯一/.test(s))
      return done('消元、自由变量个数和解的类型相符。可取两个不同的 y 代回核对。');
    return step(
      ambiguous(s)
        ? 'clarify'
        : unique || none
          ? 'misconception'
          : zero || free
            ? 'partial'
            : 'clarify',
      'rank-pair',
      zero && !unique
        ? '按你写的行关系，两个未知量还剩几个自由变量？'
        : '把第一式乘 3，与第二式逐项对照，常数项也一致吗？',
      '消元后只数非零行。系数矩阵的秩是多少？',
      '第二行减三倍第一行得到 0 = 0。用未知数个数减去秩，解能唯一吗？',
    );
  }
  if (!ambiguous(s) && !unique && !none) {
    const y = /y=(?:1\+t|t\+1)(?![a-z0-9+*/-])/.test(s);
    const x = /x=(?:2-2\*?t|2\*\(1-t\))(?![a-z0-9+*/-])/.test(s);
    const z = /z=t(?![a-z0-9+*/-])/.test(s);
    if (x && y && z) {
      if (/t.{0,5}(?:任意实数|∈r|属于实数)|任意实数t/.test(s) && /相容|有解|无穷多解/.test(s))
        return done('相容性、参数式和参数范围都对上了。试试只改第二式的右端，看看结论是否改变。');
      return step(
        'partial',
        'domain',
        '三个表达式都对上了。t 能取哪些值？',
        '把参数解代回三个等式，哪一个会限制 t？',
        '代入第三式得到 (1 + t) − t = 1。其余两式对任意实数都成立吗？',
      );
    }
    if (y)
      return step(
        'partial',
        'x',
        'y 的表达式对了。把它和 z = t 代入第一式，x 怎么写？',
        '先把 y 和 z 移到右边。它们的和是多少？',
        '代入得到 x = 3 − (1 + t) − t。合并同类项会得到什么？',
      );
    if (free || z || /无穷多解/.test(s))
      return step(
        'partial',
        'y',
        free
          ? '自由变量的个数对了。令 z = t，第三式里的 y 怎么写？'
          : '试着用 z = t 表示这一族解。第三式能把 y 写成什么？',
        '第三式是 y − z = 1。移项时 z 的符号怎么变？',
        '代入 z = t，得到 y − t = 1。两边同时加 t 后呢？',
      );
    if (/(?:两|2)[条个]?独立(?:的)?(?:条件|约束|方程)|秩[都均为是=]*2(?!\d)/.test(s))
      return step(
        'partial',
        'dimension',
        '两条独立约束找对了。三个未知量还剩几个可以自由选？',
        '先看系数矩阵的秩。未知量个数减去哪个数得到自由变量个数？',
        '删掉重复行后，第一式和第三式各确定一个变量。剩下哪个变量可作参数？',
      );
    if (dependent)
      return step(
        'partial',
        'free',
        '你注意到了行之间的关系。剩下几条独立约束？',
        '删去重复行，比较第一式与第三式的 x 系数。它们成比例吗？',
        '第一式含 x，第三式不含 x，留下两条独立约束。3 减去秩是多少？',
      );
  }
  return step(
    !ambiguous(s) && (unique || none || /三[行条].{0,4}独立/.test(s)) ? 'misconception' : 'clarify',
    'rows',
    '把第一式乘 2，和第二式逐项比较，你发现了什么？',
    '比较两行时连常数项一起看。删掉第二行会让某个解消失吗？',
    '做第二行减两倍第一行，得到 0 = 0。现在还剩几条独立约束？',
  );
}

export function probability(input: string, topic: LocalTopic): Guide {
  const s = compact(input);
  const example = topic === '例题',
    check = topic === '自测';
  const [num, den] = example ? [6, 14] : check ? [6, 60] : [32, 86];
  const pool = example
    ? '两条线路上所有迟到的人'
    : check
      ? '走东线的全部同学'
      : '两条线路上所有未迟到的人';
  const condition = example
    ? '题目从迟到者中抽。抽签盒里该放哪些人的名字？'
    : check
      ? '现在只从东线抽人。西线的 8 名迟到者还在抽取范围内吗？'
      : '这次只抽未迟到的人。东线和西线分别有多少人能参加？';
  const count = example
    ? '东线有 6 人迟到，西线有 8 人迟到。分母应怎样列式？'
    : check
      ? '东线有 60 人，其中 6 人迟到。用哪一个人数作分母？'
      : '东线先算 60 − 6。西线也这样算后，两组加起来是多少？';
  const fractions = [...s.matchAll(/(\d+)(?:\/|分之)(\d+)|(\d+(?:\.\d+)?)%|(?:^|[=是为,])0\.(\d+)/g)];
  // A matching final fraction cannot repair a reversed population or an invalid equality.
  const groups = [...s.matchAll(/([东西])线(?:迟到(?:者|的)?|有|共|为|是|占|=|:)*(\d+)(?:人|名)/g)];
  const swapped = groups.some(([, line, n]) =>
    line === '东' ? ['8', '32', '40'].includes(n) : ['6', '54', '60'].includes(n),
  );
  const totals = [
    ...s.matchAll(/(未迟到|没(?:有)?迟到|准时|迟到)(?:者|的|人数|同学|一共|有|共|为|是|=)*(\d+)人/g),
  ];
  const wrongPool = totals.some(([, group, n]) => (group === '迟到' ? n === '86' : n === '14'));
  const badEquality = [...s.matchAll(/(\d+)\/(\d+)=(\d+)\/(\d+)/g)].some(
    ([, a, b, c, d]) => !Number(b) || !Number(d) || Number(a) * Number(d) !== Number(c) * Number(b),
  );
  if (swapped || wrongPool || badEquality)
    return step(
      'clarify',
      'check-groups',
      badEquality
        ? '等号两边的分数交叉相乘，两个乘积相等吗？'
        : '先对照两条线路的人数。你写的是迟到者还是未迟到者？',
      '画两行两列的小表，行写东线与西线，列写迟到和未迟到。每个数放在哪个格子？',
      count,
    );
  const last = fractions.at(-1);
  const mentionsPool = example
    ? /(?:所有|全部|共|一共|总共|两线).*迟到|迟到.{0,5}14|6\+8|14[个人名].{0,3}迟到/.test(s)
    : check
      ? /东线.{0,5}60|60[个人名].{0,4}东线|只.{0,3}东线|所有走东线/.test(s)
      : /(?:未迟到|准时).{0,6}86|54\+32|100-14|86人.{0,4}(?:未迟到|准时)/.test(s);
  const denominator = s.match(/分母(?:是|为|用|取|=|应该是)?(\d+)/)?.[1];
  if (
    !ambiguous(s) &&
    last &&
    !/不是|不能|不应|不对|错误|不等于|≠|原来|算的是|求的是/.test(
      s
        .slice(0, last.index)
        .split(/[,。;]/)
        .pop()! + s.slice(last.index! + last[0].length),
    )
  ) {
    const [numerator, divisor] = last[0].includes('分之') ? [last[2], last[1]] : [last[1], last[2]];
    const p = numerator ? +numerator / +divisor : last[3] ? +last[3] / 100 : Number('0.' + last[4]);
    if (p === num / den && (!denominator || +denominator === den)) {
      if (mentionsPool && !/分母.{0,4}不|不包括东线/.test(s))
        return done('所列人群与概率相符。再用自己的话解释，换一个抽取条件时分母为什么会变。');
      return step(
        'partial',
        'explain',
        '概率数值相符。这个分母代表哪一群人？',
        '把「已知」和「要求」分开。是哪一个条件决定了抽取范围？',
        count,
      );
    }
    if (p === 6 / 60 || p === 6 / 14 || p === 6 / 100 || (denominator && +denominator !== den))
      return step(
        'misconception',
        'pool',
        (example && /东线60人.{0,4}6人迟到/.test(s) ? '东线迟到人数找对了。' : '') + condition,
        '先圈出「从……中」限定的人群。谁有被抽到的机会？',
        count,
      );
    if (divisor && +divisor === den)
      return step(
        'partial',
        'numerator',
        '分母的人数对了。这群人里有多少同时符合所求条件？',
        '只数两个条件的交集。目标是哪条线路上的人？',
        check || example
          ? '先圈出东线迟到的人。这个人数应放在分数的哪一边？'
          : '西线有 40 人，其中 8 人迟到。应保留几人？',
      );
  }
  if (!ambiguous(s) && (Number(denominator) === den || (mentionsPool && !last && !denominator)))
    return step(
      'partial',
      'intersection',
      '你已经在核对抽取范围。里面有多少人还符合第二个条件？',
      '先数交集，再除以抽取人数。分子代表谁？',
      count,
    );
  return step(
    !ambiguous(s) && denominator && +denominator !== den ? 'misconception' : 'clarify',
    'pool',
    condition,
    '先把样本空间限定为' + pool + '。一共能抽到多少人？',
    count,
  );
}

export function subnet(input: string, topic: LocalTopic): Guide {
  const s = compact(input);
  const example = topic === '例题',
    variation = topic === '变式';
  const prefix = example ? 26 : variation ? 28 : 27;
  const index = variation ? 46 : 150;
  const size = 2 ** (32 - prefix),
    hosts = size - 2;
  const start = Math.floor(index / size) * size,
    end = start + size - 1;
  const base = variation ? '203.0.113.' : '192.0.2.';
  const addresses = [...s.matchAll(/(?:\d{1,3}\.){3}\d{1,3}/g)];
  const last = s.replaceAll(base, '');
  const bitCount = last.match(/(?:主机位(?:数)?[为是=:有]*|32-(?:26|27|28)=)(\d+)|(\d+)位主机位?/);
  const bits = bitCount ? Number(bitCount[1] ?? bitCount[2]) : undefined;
  const hostMatch = last.match(
    /(?:可用(?:的)?(?:普通)?(?:主机)?(?:地址)?(?:数|数量)?|主机数|可接|能接|可以接|剩下?|可分配|可容纳|普通主机)(?:为|是|=|:|有)?(\d+)(?![\d~到至-])|(\d+)(?:台|个)(?:普通|可用)?主机/,
  );
  const subtraction = last.match(/(\d+)-2=(\d+)/);
  const n = hostMatch
    ? Number(hostMatch[1] ?? hostMatch[2])
    : subtraction && +subtraction[1] === size
      ? +subtraction[2]
      : undefined;
  const block = last.match(/(?:块长|总数|块大小|地址总数|一块)(?:为|是|=|:|有)?(\d+)/)?.[1];
  const hasSize = Number(block) === size || new RegExp('(?:^|[^0-9])' + size + '个地址').test(last);
  const reserved =
    /网络/.test(last) &&
    /广播/.test(last) &&
    /扣|减|去掉|除去|保留|去除|排除|不能|不可|首.{0,6}网络.*末.{0,6}广播/.test(last);
  const broadcast = last.match(/广播(?:地址)?(?:为|是|=|:)?\.?(\d+)|(\d+)(?:为|是)?广播/);
  const b = broadcast ? Number(broadcast[1] ?? broadcast[2]) : undefined;
  const network = last.match(/网络(?:地址)?(?:为|是|=|:)?\.?(\d+)|(\d+)(?:为|是)?网络/);
  const net = network ? Number(network[1] ?? network[2]) : Number(last) === start ? start : undefined;
  const range = last.match(/(\d+)(?:~|-|到|至)\.?(\d+)(?![\d=])/);
  const uncertain = ambiguous(s) || /不是|并非|不等于|不应该|不能接|不可以接|不应当|不对|≠/.test(s);
  if (addresses.some(([v]) => !v.startsWith(base)))
    return step(
      'clarify',
      'prefix',
      '先和题干对照。你使用的地址与题目中的网络前缀一致吗？',
      '比较 IP 地址前三段，再看斜线后的长度。哪一段需要划分？',
      '这题前三段固定为 ' + base.slice(0, -1) + '。只看末段，目标数是多少？',
    );
  if (!uncertain && bits !== undefined && bits !== 32 - prefix)
    return step(
      'misconception',
      'prefix-bits',
      '先核对主机位数。斜线后的数字表示网络位还是主机位？',
      'IPv4 地址共 32 位。除去网络位，还剩多少位？',
      '从总位数 32 中减去 ' + prefix + '。这个差代表什么？',
    );
  if (!uncertain && block && +block !== size)
    return step(
      'misconception',
      'block',
      '先核对块长。前缀 /' + prefix + ' 留下几位主机位？',
      '每一位都可以取 0 或 1。用哪个数作底数求块长？',
      '主机位数是 32 − ' + prefix + '。把这个差作为 2 的指数，结果是多少？',
    );
  if (!uncertain && n === size)
    return step(
      'misconception',
      'reserved',
      (hasSize ? '块长算对了。' : '') + '这块的首地址和末地址各有什么用途？',
      '分别考虑主机位全 0 和全 1。它们能分给普通主机吗？',
      '网络地址和广播地址需要保留。用 ' + size + ' 减去这两个位置，还能分给几台主机？',
    );
  if (!uncertain && n !== undefined && n !== hosts)
    return step(
      'misconception',
      'count',
      '先区分总数和可用数。你扣除了哪些地址？',
      '块长取决于 32 − ' + prefix + ' 位。总数应是多少？',
      '每块有 ' + size + ' 个地址，首尾各留一个。可用数是多少？',
    );
  if (!uncertain) {
    if (net !== undefined && net !== start)
      return step(
        'misconception',
        'network',
        '网络地址应落在块的起点。你写的末段是块长的倍数吗？',
        '找不超过 ' + index + ' 的最大块长倍数。商应取整到几？',
        '用 ' + index + ' 除以 ' + size + '，舍去余数。再乘回块长是多少？',
      );
    if (b !== undefined && b !== end)
      return step(
        'misconception',
        'broadcast',
        '广播地址在块的末尾。下一个块从哪里开始？',
        '从本块起点加块长再退一格。应退到哪里？',
        '起点是 ' + start + '，块长为 ' + size + '。末段 ' + start + ' + ' + size + ' − 1 等于多少？',
      );
    if (
      example &&
      b === end &&
      net === start &&
      range &&
      +range[1] === start + 1 &&
      +range[2] === end - 1
    )
      return done('网络地址、广播地址和可用区间相符。现在把前缀换成 /27，独立算一次。');
    if (!example && b === end && n === hosts) {
      if (variation && !/不能|不可|不行|无法|不可以|不应|不对|错/.test(s))
        return step(
          'partial',
          'assign',
          '广播地址和数量都对了。46 的下一个地址能分配吗？',
          '普通主机能直接用广播地址吗？',
          '46 加 1 正好落在块尾。这个位置承担什么用途？',
        );
      return done('广播地址和可用数都相符。试着解释，为什么块长改变后仍要保留首尾？');
    }
    if (example && range && +range[1] === start + 1 && +range[2] === end - 1)
      return step(
        'partial',
        'labels',
        '可用范围相符。能标出网络地址和广播地址吗？',
        '两个保留位置在可用区间的哪一侧？',
        '把可用区间的起点减 1、终点加 1。各得到什么地址？',
      );
    if (example && (n === hosts || reserved || net === start || b === end)) {
      const praise =
        n === hosts
          ? '62 个可用主机地址算对了。'
          : net === start
            ? '网络地址对了。'
            : b === end
              ? '广播地址对了。'
              : '你考虑到了首尾保留地址。';
      return step(
        'partial',
        'range',
        praise + '去掉首尾后，可用范围从哪到哪？',
        '先找包含 150 的整块，再向内各移一位。起点在哪？',
        '整块末段从 128 到 191。把两端各向内移一格后，怎样写出区间？',
      );
    }
    if (!example && b === end)
      return step(
        'partial',
        'hosts',
        '广播地址对了。扣去两个保留地址还剩多少个？',
        '先用主机位算块长，再减去首尾。块长是多少？',
        '块长是 ' + size + '。减去网络地址和广播地址，结果是多少？',
      );
    if (n === hosts || hasSize || net === start)
      return step(
        'partial',
        'boundary',
        (n === hosts ? '可用主机数对了。' : net === start ? '网络地址对了。' : '块长对了。') +
          (net === start
            ? '从这个起点数到块尾，广播地址是多少？'
            : '每 ' + size + ' 个一组，包含 ' + index + ' 的这组从几开始？'),
        '起点是不超过 ' + index + ' 的最大块长倍数。下一组从几开始？',
        '这一组从 ' + start + ' 开始，共 ' + size + ' 个地址。起点加块长减 1 是多少？',
      );
    if (bits === 32 - prefix)
      return step(
        'partial',
        'size',
        '主机位数对了。用这几位能表示多少个地址？',
        '每一位都有 0、1 两种取值。怎样列乘法算式？',
        '把块长写成 2 的 ' + bits + ' 次方。结果是多少？',
      );
  }
  return step(
    'clarify',
    'bits',
    '先看 /' + prefix + '。32 位地址中有几位留给主机？',
    '用 2 的主机位数次方计算块长。每一块能放多少个地址？',
    '主机位有 ' +
      (32 - prefix) +
      ' 位，块长为 ' +
      size +
      '。哪个块长的倍数刚好不超过 ' +
      index +
      ' 且离它最近？',
  );
}

export function sql(input: string, topic: LocalTopic): Guide {
  // “NULL 不会通过” is a claim about a row, not a request for help.
  const s = compact(input)
    .replaceAll('≥', '>=')
    .replace(/(null|59)(也|都)?(?:不会|不能)(?=通过|保留|入选|计入)/g, '$1$2不');
  const uncertain = ambiguous(s);
  if (
    topic !== '例题' &&
    /(?:null|(?:^|[^\d])59)(?:也|同样|都|被|能|会|可以|仍然|仍)*(?:通过|保留|留下|计入|入选|满足)/.test(
      s,
    )
  )
    return step(
      'clarify',
      'filter-result',
      '再核对你说能留下的每一行。分数比较结果都是真吗？',
      '把比较结果分成真、假和未知，哪些行能留下？',
      'WHERE 只保留比较结果为真的行。NULL 和及格线比较的结果是什么？',
    );
  if (topic === '变式') {
    const a = /甲(?:课)?(?:有|剩|=|:|为)?2(?!\d)/.test(s);
    const b = /乙(?:课)?(?:有|剩|=|:|为)?1(?!\d)/.test(s);
    if (!uncertain && a && b && /只(?:有|选|留|剩)?甲|仅甲|乙不入选/.test(s))
      return done('两门课的计数和入选课程都相符。可以再核对 80 和 NULL 各自的去留。');
    return step(
      !uncertain && (a || b) ? 'partial' : 'clarify',
      'groups',
      a && b
        ? '两组计数相符。哪一组达到了至少 2 条的要求？'
        : '先筛行。甲课的 80 和 NULL 各能通过比较吗？',
      '逐门列出符合 score >= 80 的记录。乙课能留下几行？',
      '甲课的 80 和 85 可以留下，NULL 不能通过。对乙课也筛一遍，哪组够 2 条？',
    );
  }
  if (topic === '自测') {
    const n =
      s.match(/n[=:为是](\d+)(?!\d)/)?.[1] ??
      s.match(/(?:留下|剩下?|有|共|答案是)(\d+)(?!\d)/)?.[1] ??
      s.match(/^(\d+)$/)?.[1];
    const groupClaim = s.replace(
      /(?:59(?:和|、))?(?:null|59)(?:也|都)?不(?:入选|满足条件|满足|通过|保留|计入)/g,
      '',
    );
    const appears =
      /^(?:会|是)[,。!]|会出现|入选|会被选|满足条件|会返回|能出现/.test(groupClaim) &&
      !/不会|不出现|不满足|不入选|没有|不能/.test(groupClaim);
    const nullAsZero =
      /null(?:等于|是|为|当作|按|=)(?:0|零)/.test(s) && !/不能.{0,4}null|并非|不把null/.test(s);
    if (!uncertain && nullAsZero)
      return step(
        'misconception',
        'null',
        '先看 NULL。没有成绩和考了零分是同一件事吗？',
        'SQL 中比较未知值会产生什么逻辑结果？',
        'WHERE 只保留比较为真的行。NULL >= 60 的结果是未知，这行能留下吗？',
      );
    if (!uncertain && n === '3') {
      if (appears && /60[,、和]79[,、和]90|59.{0,6}null.{0,6}(不|去|排)|去掉59和null/.test(s))
        return done('保留的记录、计数和是否入选都相符。试试换一组成绩和及格线。');
      return step(
        'partial',
        'threshold',
        'n = 3 对了。请列出留下的成绩，说明这门课能否出现在结果中。',
        '先检查 60 分是否包含在内。哪一行的比较结果是未知？',
        '60 满足等号，NULL 不能通过 WHERE。把留下的行数和门槛比较，能入选吗？',
      );
    }
    return step(
      !uncertain && n && !/不是|不等于|并非|不能/.test(s) ? 'misconception' : 'clarify',
      'filter',
      '分组前，59、60 和 NULL 各能通过 score >= 60 吗？',
      'WHERE 只保留比较结果为真的行。等号会把 60 留下吗？',
      '59 不够，60 刚好符合，NULL 与 60 的比较结果未知。再看 79 和 90，能留下几行？',
    );
  }
  // Only consider COUNT within WHERE, stopping at the next clause. Never execute input.
  const where = s.split('where')[1]?.split(/groupby|having|[。;]/)[0] ?? '';
  const misplaced =
    /count\(|count>=|聚合函数/.test(where) &&
    !/不能|不应|不要|不在|不用|不是|不可以|不放|无法|不该|错误|子查询|select.*select/.test(s);
  if (!uncertain && misplaced)
    return step(
      'misconception',
      'aggregate',
      '执行 WHERE 时，每门课已经分好组了吗？',
      '先筛行，再分组。哪个子句能看到每组的记录数？',
      '先写 WHERE score >= 60，再按 course 分组。COUNT(*) 的门槛应放在哪个子句？',
    );
  const rows = /wherescore>=60(?![\d.])/.test(s);
  const groups = /groupbycourse/.test(s);
  const count = /havingcount\(\*\)>=3(?![\d.])/.test(s);
  // Recognize the projection, source and filters separately. Unfamiliar SQL is left for comparison.
  const query = s.match(/^select(.+?)from([a-z_]+)where(.+?)groupby(.+?)having(.+?);?$/);
  const columns = query?.[1].split(',') ?? [];
  if (
    !uncertain &&
    query &&
    columns.length === 2 &&
    columns.includes('course') &&
    columns.some((column) => /^count\((?:\*|score|1)\)(?:as[a-z_][a-z0-9_]*|n)?$/.test(column)) &&
    query[2] === 'records' &&
    /^(score>=60|60<=score)$/.test(query[3]) &&
    query[4] === 'course' &&
    /^count\((?:\*|score|1)\)(?:>=3|>2)$/.test(query[5])
  )
    return done('这条查询先筛及格行，再按课程计数并筛组。用自测里的五条成绩手算一次。');
  if (!uncertain && /wherescore>60(?!\d)/.test(s))
    return step(
      'misconception',
      'pass',
      '题目说 60 分及格。你写的比较能留下 60 吗？',
      '区分大于和大于等于。哪一种包含边界？',
      '把 score 代入 60，60 > 60 不成立。怎样改运算符？',
    );
  if (!uncertain && (rows || groups || count || /where.{0,5}行.*having.{0,5}组|having.{0,5}组/.test(s)))
    return step(
      'partial',
      'clauses',
      !rows
        ? '你已经考虑到分组。怎样先把未及格的行排除？'
        : !groups
          ? '及格行的条件对了。按哪一列分组？'
          : !count
            ? '筛行和分组都有了。每组至少 3 条该怎么写？'
            : '已看到筛行、分组和组条件。请对照解析核实返回列与查询顺序。',
      '按行、组、组计数的顺序检查。哪个条件需要先算 COUNT(*)？',
      'WHERE score >= 60 之后按 course 分组。如何只保留计数达到门槛的组？',
    );
  return step(
    'clarify',
    'rows',
    '先看一条成绩。判断它及格需要知道全班人数吗？',
    '把筛选拆成行条件和组条件。哪一个能先放进 WHERE？',
    '先用 WHERE score >= 60 留下及格记录。接下来用哪一列分组？',
  );
}

export function force(input: string, topic: LocalTopic): Guide {
  const s = compact(input)
    .replace(/牛顿|牛/g, 'n')
    .replace(/米每二次方秒|米每秒平方|m\/s\^?2/g, 'm/s2');
  const removed = topic === '自测',
    balance = topic === '变式';
  const normal = /(?:支持力|正压力|fn|n)[=为是:]?(?:mg=)?20n(?!\w)|2\*10=20n/.test(s);
  const friction = /(?:动?摩擦力?|f)[=为是:]?(?:0\.20?\*20=)?4n|0\.20?\*20=4n|4n的?(?:动?摩擦力)/.test(
    s,
  );
  const left = /摩擦.{0,9}(?:向|朝)左|向左.{0,7}摩擦|合力.{0,6}向左/.test(s);
  const rightAccel =
    /(?:加速度|a|合力)[为是也就应当该仍然=都:一定]*[向朝往]右|向右加速|向右的加速度/.test(s);
  const uncertain =
    ambiguous(s) || /不是|并非|不等于|不一定|≠|不能说|不代表|不意味着|未必|不能推出/.test(s);
  const values = [
    ...s.matchAll(
      /(支持力|正压力|摩擦力|合力)(?:的|大小|为|是|等于|向左|向右|=|:)*([+-]?\d+(?:\.\d+)?)n(?![a-z])/g,
    ),
  ];
  const inconsistent = values.find(([, force, number]) => {
    const expected = force === '摩擦力' ? 4 : force === '合力' ? (balance ? 0 : removed ? 4 : 6) : 20;
    return Math.abs(Number(number)) !== expected;
  });
  if (inconsistent && !uncertain)
    return step(
      'clarify',
      'check-force',
      '先核对「' + inconsistent[1] + '」的大小。你用了哪个受力关系？',
      '分开列竖直平衡和水平方向的受力式。摩擦因数应该乘哪一个力？',
      '竖直方向先取支持力大小为 mg，再求动摩擦力大小 μmg。水平方向有哪些力相互抵消？',
    );
  if (
    !uncertain &&
    /(?:摩擦|f).{0,10}(?:0\.20?\*2(?![\d.*])|0\.4n)|^0\.20?\*2=0\.4n|(?:支持力|正压力)[为是=:]*2(?:kg|n)/.test(
      s,
    ) &&
    !normal
  )
    return step(
      'misconception',
      'normal',
      '2 kg 是质量。竖直方向平衡时，支持力应怎样从重力求出？',
      '摩擦因数乘的是力。要把 kg 换算成 N，还要乘哪个量？',
      '竖直方向 N = mg = 2 × 10 N。用它乘 0.20，摩擦力是多少牛？',
    );
  if (!uncertain && ((removed && rightAccel) || /摩擦力[为是0-9.n:]*向右/.test(s)))
    return step(
      'misconception',
      'direction',
      removed
        ? '车仍向右滑动。撤去拉力后，水平方向还剩哪个力？'
        : '滑块相对地面向右滑动，动摩擦力指向哪边？',
      '动摩擦力阻碍相对滑动。加速度与速度还是与合力同向？',
      '取向右为正，摩擦力记作 −μN。把此时的拉力代入，合力是什么符号？',
    );
  if (!uncertain) {
    const a = balance ? 0 : removed ? 2 : 3;
    const magnitude = new RegExp('(?:^|[^.0-9])' + a + 'm/s2');
    const value = s
      .split(/[,。;]/)
      .some((clause) => magnitude.test(clause) && !/g=|重力加速度/.test(clause));
    const direction = balance
      ? /向右匀速|匀速.{0,3}向右/.test(s)
      : removed
        ? /(?:加速度|a).{0,10}向左|向左.{0,5}2m\/s2|2m\/s2.{0,4}向左|右为正.{0,15}-2m\/s2/.test(s)
        : /(?:加速度|a)[为是=:]*向右|3m\/s2.{0,4}向右|向右.{0,5}3m\/s2/.test(s) &&
          !/加速度.{0,9}向左/.test(s);
    const net = balance
      ? /合力[为是=:]*0|二力平衡|4-4=0/.test(s)
      : removed
        ? left && (friction || /合力.{0,5}4n/.test(s))
        : /合力.{0,5}6n|10-4/.test(s) && !/合力.{0,5}向左/.test(s);
    if (value && direction && net && !(removed && /停下后|停止后|一直向左/.test(s)))
      return done(
        removed
          ? '合力和加速度相符。这个判断只适用于仍向右滑动时，停下后要重新分析受力。'
          : balance
            ? '合力、加速度和运动状态相符。零加速度允许速度保持非零。'
            : '水平合力与加速度相符。撤掉拉力后，试着独立判断方向。',
      );
    if (value && !/=-|负/.test(s))
      return step(
        'partial',
        'reason',
        '加速度大小相符。能用水平合力解释此时的运动方向或变化吗？',
        '选向右为正，给每个水平力标上正负号。合力是多少？',
        '令合力为拉力减去摩擦力。用它除以质量，符号表示什么？',
      );
    if (
      removed &&
      /只剩(?:动)?摩擦|还剩(?:动)?摩擦|只有(?:动)?摩擦|^(?:动)?摩擦力[。!]*$/.test(s) &&
      !friction &&
      !left
    )
      return step(
        'partial',
        'friction-direction',
        '你找到了摩擦力。车仍向右滑动时，它指向哪边？',
        '动摩擦力的方向和接触面相对运动的方向有什么关系？',
        '以向右为正，这时摩擦力写成 −μN。合力指向哪边？',
      );
    if (friction || left || net)
      return step(
        'partial',
        'net',
        removed
          ? '仍向右滑动时，按你标出的摩擦力，合力除以质量是多少？'
          : '已经列到水平受力。取向右为正，水平合力是多少？',
        '先把两个方向的力带符号相加。加速度大小怎样从合力求出？',
        '水平合力为 ' +
          (removed ? '0' : balance ? '4' : '10') +
          ' − 4 N。除以 2 kg 后，速度会怎样变化？',
      );
    if (normal)
      return step(
        'partial',
        'friction',
        '支持力 20 N 对了。动摩擦力有多大？',
        '用动摩擦因数乘以支持力。结果应是什么单位？',
        '把 f = μN 写成 0.20 × 20 N。这个力指向哪边？',
      );
  }
  if (removed)
    return step(
      'clarify',
      'motion',
      '只看车仍向右滑动的阶段。撤去拉力后还剩哪个水平力？',
      '把速度箭头和合力箭头分开画。加速度跟哪个同向？',
      '取向右为正，水平合力写成 −μmg。再除以质量得到什么？',
    );
  return step(
    'clarify',
    'vertical',
    '先画竖直方向的受力。什么力和重力平衡？',
    '竖直加速度为零。支持力与 mg 有什么关系？',
    '支持力 N = 2 × 10 N。下一步怎样求动摩擦力？',
  );
}
