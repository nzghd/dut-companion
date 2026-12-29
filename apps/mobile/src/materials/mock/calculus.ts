// Original, single-variable practice. No past papers or school exam weighting.
type Choice = 'A' | 'B' | 'C' | 'D';
export const letters: readonly Choice[] = ['A', 'B', 'C', 'D'];
export type Question = {
  prompt: string;
  options: readonly [string, string, string, string];
  answer: Choice;
  why: string;
};
export type Pair = { topic: string; a: Question; b: Question };
export const bank: readonly Pair[] = [
  {
    topic: '根式极限',
    a: {
      prompt: 'x → 0 时，(√(16 + 6x) − 4) / x 的极限是多少？',
      options: ['3/8', '3/4', '3/2', '不存在'],
      answer: 'B',
      why: '乘共轭式，分子变成 6x。趁 x ≠ 0 约去公因子，得到 6 / (√(16 + 6x) + 4)。分母趋于 8，结果是 3/4。',
    },
    b: {
      prompt: 'x → 0 时，(√(25 − 4x) − 5) / x 的极限是多少？',
      options: ['−2/5', '2/5', '−4/5', '0'],
      answer: 'A',
      why: '分子有理化后是 −4x，负号要保留。约分后分母趋于 5 + 5，故为 −4/10。',
    },
  },
  {
    topic: '连续性',
    a: {
      prompt: '当 x ≠ 0 时 f(x) = sin(3x) / (2x)，且 f(0) = a。若 f 在 0 连续，a 等于多少？',
      options: ['0', '2/3', '1', '3/2'],
      answer: 'D',
      why: '把分式写成 (3/2) · sin(3x)/(3x)。后一个因子趋于 1。连续要求函数值等于极限。',
    },
    b: {
      prompt: '当 x ≠ 0 时 f(x) = (1 − cos(2x)) / x²。补上哪个 f(0) 才能连续？',
      options: ['1/2', '1', '2', '4'],
      answer: 'C',
      why: '用 1 − cos(2x) = 2sin²x，原式变成 2(sin x / x)²，极限为 2。',
    },
  },
  {
    topic: '复合函数求导',
    a: {
      prompt: '设 f(x) = ln(1 + x²)。求 f′(1)。',
      options: ['1', '1/2', '2', '0'],
      answer: 'A',
      why: '外层取倒数，再乘内层导数 2x。f′(x) = 2x/(1+x²)，代入 1 得 1。',
    },
    b: {
      prompt: '设 f(x) = exp(3x² − 3)。求 f′(−1)。',
      options: ['1', '6', '0', '−6'],
      answer: 'D',
      why: '指数函数求导后乘内层导数 6x。在 −1 处指数为 0，所以 f′(−1) = 1 × (−6)。',
    },
  },
  {
    topic: '隐函数求导',
    a: {
      prompt: '曲线 x² + xy + y² = 7 在点 (1, 2) 的切线斜率是多少？',
      options: ['4/5', '−5/4', '−4/5', '−1/2'],
      answer: 'C',
      why: '对 x 求导得 2x + y + xy′ + 2yy′ = 0。代入该点得 4 + 5y′ = 0。',
    },
    b: {
      prompt: '曲线 xy + y² = 6 在点 (1, 2) 的切线斜率是多少？',
      options: ['−5/2', '−2/5', '−1', '2/5'],
      answer: 'B',
      why: '乘积求导得 y + xy′，再加 2yy′。在 (1, 2) 处有 2 + 5y′ = 0。',
    },
  },
  {
    topic: '区间最值',
    a: {
      prompt: '函数 f(x) = x³ − 3x 在闭区间 [0, 3] 上的最小值是多少？',
      options: ['0', '−3', '−1', '−2'],
      answer: 'D',
      why: '导数 3(x²−1) 在区间内部只有一个零点 1。比较 f(0)=0、f(1)=−2、f(3)=18，取最小值 −2。',
    },
    b: {
      prompt: '函数 f(x) = x³ − 12x 在闭区间 [−3, 0] 上的最大值是多少？',
      options: ['16', '9', '0', '12'],
      answer: 'A',
      why: '导数 3(x²−4) 的区间内零点为 −2。两个端点的函数值是 9 和 0，f(−2)=16。',
    },
  },
  {
    topic: '微分近似',
    a: {
      prompt: '在 x = 9 附近用 y = √x 的一次近似估计 √9.12，结果是？',
      options: ['3.12', '3.02', '3.04', '3.06'],
      answer: 'B',
      why: '导数 1/(2√x) 在 9 处为 1/6。一次增量约为 0.12/6 = 0.02，别忘了加上原函数值 3。',
    },
    b: {
      prompt: '在 x = 1 处用 f(x) = 1/x 的线性近似估计 1/1.03，结果是？',
      options: ['1.03', '0.94', '0.97', '1.00'],
      answer: 'C',
      why: 'f(1)=1，f′(1)=−1。线性近似为 1 − (x − 1)，代入得 0.97。',
    },
  },
  {
    topic: '高阶无穷小',
    a: {
      prompt: 'x → 0 时，(eˣ − 1 − x) / x² 的极限是多少？',
      options: ['0', '1', '1/2', '不存在'],
      answer: 'C',
      why: '展开 eˣ = 1 + x + x²/2 + o(x²)。常数和一次项都已抵消，要保留二次项。',
    },
    b: {
      prompt: 'x → 0 时，(sin x − x) / x³ 的极限是多少？',
      options: ['0', '1/6', '−1/3', '−1/6'],
      answer: 'D',
      why: 'sin x = x − x³/6 + o(x³)。一次项被减去，首个剩余系数是 −1/6。',
    },
  },
  {
    topic: '定积分换元',
    a: {
      prompt: '求定积分 ∫₀¹ 2x / (1 + x²) dx。',
      options: ['ln 2', '1/2', '2 ln 2', '1'],
      answer: 'A',
      why: '令 u = 1 + x²，则 du = 2x dx。上下限变为 1 和 2，积分为 ln 2 − ln 1。',
    },
    b: {
      prompt: '求定积分 ∫₀¹ x(1 + x²)² dx。',
      options: ['7/3', '7/6', '1/2', '4/3'],
      answer: 'B',
      why: '令 u = 1 + x²，x dx = du/2。由 1 积到 2，结果是 (2³ − 1³)/6 = 7/6。',
    },
  },
  {
    topic: '变限积分',
    a: {
      prompt: 'F(x) = ∫₀ˣ² (1 + t²) dt，积分上限为 x²。求 F′(2)。',
      options: ['17', '34', '20', '68'],
      answer: 'D',
      why: '把上限 x² 代入被积函数得 1+x⁴，还要乘上限的导数 2x。在 2 处为 17×4=68。',
    },
    b: {
      prompt: 'F(x) 是从 x² 到 1 对 t³ 的定积分。求 F′(2)。',
      options: ['−256', '256', '−64', '−32'],
      answer: 'A',
      why: '变动的是下限，所以有负号。F′(x) = −(x²)³ · 2x，代入 2 得 −256。',
    },
  },
  {
    topic: '曲线围成的面积',
    a: {
      prompt: '在 [0, 1] 上，直线 y = x 与抛物线 y = x² 围成的面积是多少？',
      options: ['1/3', '1/6', '1/2', '5/6'],
      answer: 'B',
      why: '区间内 x ≥ x²，用上方函数减下方函数。∫₀¹ (x − x²) dx = 1/2 − 1/3 = 1/6。',
    },
    b: {
      prompt: '直线 y = 2x 与抛物线 y = x² 围成的有限区域面积是多少？',
      options: ['2/3', '2', '4/3', '8/3'],
      answer: 'C',
      why: '联立得到交点横坐标 0 和 2。积分 ∫₀² (2x − x²) dx = 4 − 8/3 = 4/3。',
    },
  },
];
