import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createTutor,
  prepare,
  validateConfig,
  type Attempt,
  type Configuration,
  type Post,
  type Preview,
} from '../src/materials/tutor/protocol';

const sample: Configuration = {
  provider: 'custom',
  base: 'https://tutor.example.test/v1',
  model: 'sample-model',
  key: 'not-a-live-credential',
};
const work: Attempt = {
  id: 'practice-ip',
  topic: '例题',
  action: '检查思路',
  answer: '每块有 64 个地址。',
};
function passed<T>(result: T | string): T {
  if (typeof result === 'string') throw new Error(result);
  return result;
}
const make = (post: Post, timeout?: number) => {
  const client = createTutor(post, timeout);
  assert.equal(client.enable(sample), '');
  return client;
};
const hello = (text = '测试反馈') => Response.json({ choices: [{ message: { content: text } }] });

test('tutor: only the newest preview survives edits, topic changes and cancellations', async () => {
  let calls = 0;
  const client = make(async () => {
    calls++;
    return hello();
  });
  const before = passed(client.review(work));
  const edited = passed(client.review({ ...work, answer: '只写一步' }));
  const switched = passed(client.review({ ...work, topic: '自测' }));
  client.cancel(switched);
  const replaced = passed(client.review(work));
  assert.equal(typeof client.review({ ...work, answer: '' }), 'string');
  for (const preview of [before, edited, switched, replaced])
    assert(!(await client.confirm(preview)).ok);
  assert.equal(calls, 0);
});

test('tutor: a non-cooperative transport cannot deliver late text or block another request', async () => {
  for (const mode of ['timeout', 'disable', 'cancel']) {
    let deliver!: (response: Response) => void;
    let count = 0;
    const client = make(
      async () =>
        ++count === 1
          ? new Promise<Response>((r) => {
              deliver = r;
            })
          : hello('本题回复'),
      40,
    );
    const review = passed(client.review(work));
    const request = client.confirm(review);
    if (mode === 'disable') client.disable();
    if (mode === 'cancel') client.cancel(review);
    const result = await request;
    assert(!result.ok && result.error.includes(mode === 'timeout' ? '超时' : '取消'));
    assert.equal(count, 1);
    if (mode === 'disable') client.enable(sample);
    const newer = client.confirm(passed(client.review({ ...work, topic: '自测' })));
    deliver(hello('旧题回复'));
    assert.deepEqual(await newer, { ok: true, text: '本题回复' });
    assert.equal(count, 2);
  }
});

test('tutor: untrusted variations, hidden text, truncated responses and empty answers', async () => {
  const client = make(async () =>
    Response.json({ choices: [{ finish_reason: 'length', message: { content: '条件未写完' } }] }),
  );
  for (const variation of ['学号123456789', '看这里\u202e文字', '密钥:abcd1234']) {
    assert.equal(typeof client.review({ ...work, topic: '变式', variation }), 'string');
    assert.equal(typeof client.review({ ...work, answer: variation }), 'string');
  }
  const change = passed(client.review({ ...work, action: '换题练习', answer: '' }));
  assert.match(change.instruction, /自行验算/);
  assert(!(await client.confirm(change)).ok);
  const check = passed(client.review(work));
  assert.match(check.instruction, /第一处.*信息不足.*只问一个/);
});

test('tutor: disabled on startup, no implicit calls, key absent from public snapshots and confirmations', async () => {
  const calls: { url: string; init: RequestInit }[] = [];
  const user = createTutor(async (url, init) => {
    calls.push({ url, init });
    return hello();
  });
  assert(!user.current());
  assert.equal(typeof user.review(work), 'string');
  assert.equal(user.enable(sample), '');
  const preview = passed(user.review(work));
  assert.equal(calls.length, 0);
  assert(!JSON.stringify([user.current(), preview]).includes(sample.key));
  assert(Object.isFrozen(preview.target) && Object.isFrozen(preview));
  assert(!(await user.confirm({ ...preview, question: 'unreviewed' })).ok);
  assert.deepEqual(await user.confirm(preview), { ok: true, text: '测试反馈' });
  assert(!(await user.confirm(preview)).ok);
  assert.equal(calls.length, 1);
  const { url, init } = calls[0];
  assert.equal(url, 'https://tutor.example.test/v1/chat/completions');
  assert.equal(init.redirect, 'error');
  assert.equal(init.credentials, 'omit');
  assert.equal(init.referrerPolicy, 'no-referrer');
  assert.equal(init.cache, 'no-store');
  assert.equal(new Headers(init.headers).get('Authorization'), 'Bearer ' + sample.key);
  const body = JSON.parse(String(init.body));
  assert.deepEqual(
    body.messages.map((m: { role: string }) => m.role),
    ['system', 'user'],
  );
  assert.deepEqual(JSON.parse(body.messages[1].content), {
    题目: preview.question,
    作答: preview.answer,
  });
  assert(!String(init.body).includes(sample.key));
  assert(!String(init.body).includes('192.0.2.191'));
  assert.equal(body.messages[0].content, preview.instruction);
  assert(body.max_tokens <= 1000 && !body.stream);
  user.disable();
  assert(!user.current());
  assert.equal(typeof user.review(work), 'string');
});

test('tutor: provider presets cannot be overridden by typed domains and incompatible addresses are rejected', () => {
  const custom = validateConfig({ ...sample, base: sample.base + '/chat/completions/' });
  assert('target' in custom && custom.target.endpoint === sample.base + '/chat/completions');
  for (const [provider, endpoint] of [
    ['deepseek', 'https://api.deepseek.com/chat/completions'],
    ['qwen', 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions'],
  ] as const) {
    const preset = validateConfig({ ...sample, provider });
    assert('target' in preset && preset.target.endpoint === endpoint);
  }
  for (const base of [
    '',
    'http://tutor.example.test',
    'file:///tmp',
    'https://127.0.0.1',
    'https://localhost',
    'https://api.local',
    'https://[::1]',
    'https://example.test:42',
    'https://u@domain.test',
    'https://example.test/../x',
    'https://example.test/?x',
    'https://example.test/#abc',
    'https://example.test/%23',
    'https://example.test/aas\\x',
    'https://example.test/' + sample.key,
    'https://example.test//x',
  ]) {
    assert('error' in validateConfig({ ...sample, base }), base);
  }
  for (const key of ['', 'line\nbreak', 'user key', 'a'.repeat(513)])
    assert('error' in validateConfig({ ...sample, key }));
  for (const model of ['', 'bad name', sample.key, '\nheader: xx'])
    assert('error' in validateConfig({ ...sample, model }));
});

test('tutor: no implicit attachments, unknown entries, credentials in answer, prior feedback or solutions', () => {
  const client = make(async () => hello());
  for (const attempt of [
    { ...work, answer: '' },
    { ...work, answer: sample.key },
    { ...work, id: 'net-ip' },
    { ...work, id: 'unknown' },
    { ...work, answer: '学号 12345678' },
    { ...work, answer: 'a'.repeat(801) },
  ]) {
    assert.equal(typeof client.review(attempt), 'string');
  }
  const target = client.current()!;
  const blank = passed(prepare(target, { ...work, answer: '', action: '提示一步' }));
  assert.equal(blank.answer, '');
  assert.match(blank.instruction, /提示/);
  const check = passed(prepare(target, { ...work, topic: '自测' }));
  assert.match(check.question, /192.0.2.150/);
  assert.match(check.question, /改用 \/27/);
  assert(!check.question.includes('192.0.2.159'));
  assert.equal(typeof prepare(target, { ...work, topic: '变式' }), 'string');
  const variation = passed(prepare(target, { ...work, topic: '变式', variation: '自选新题' }));
  assert.equal(variation.question, '自选新题');
});

test('tutor: discarded, disabled, changed and unreviewed requests cannot be sent', async () => {
  let calls = 0;
  const client = make(async () => {
    calls++;
    return hello();
  });
  const draft = () => passed(client.review(work));
  const a = draft();
  client.discard(a);
  assert(!(await client.confirm(a)).ok);
  const b = draft();
  client.enable({ ...sample, provider: 'qwen' });
  assert(!(await client.confirm(b)).ok);
  const c = draft();
  client.disable();
  client.enable(sample);
  assert(!(await client.confirm(c)).ok);
  assert(!(await client.confirm({} as Preview)).ok);
  assert.equal(calls, 0);
});

test('tutor: no retry or provider error disclosure on failure, invalid reply or oversized body', async () => {
  const failures = [
    ...[301, 400, 401, 402, 403, 404, 422, 429, 500].map(
      (status) => async () => new Response(sample.key, { status }),
    ),
    async () => hello(sample.key),
    async () => hello(''),
    async () => hello('x'.repeat(68000)),
    async () => Response.json({ error: { message: sample.key } }),
    async () => new Response('not JSON'),
    async () => {
      throw new Error(sample.key);
    },
  ];
  for (const fn of failures) {
    let n = 0;
    const client = make(async () => {
      n++;
      return fn();
    });
    const r = await client.confirm(passed(client.review(work)));
    assert(!r.ok && r.error && !r.error.includes(sample.key));
    assert.equal(n, 1);
  }
});
test('tutor: duplicate, cancellation, key removal and timeout terminate one in-flight operation', async () => {
  for (const stop of ['cancel', 'disable', 'timeout']) {
    let calls = 0;
    const client = make(
      async (_url, init) => {
        calls++;
        return new Promise<Response>((_, reject) =>
          init.signal!.addEventListener('abort', () => reject(new Error('stopped')), { once: true }),
        );
      },
      stop === 'timeout' ? 35 : 1500,
    );
    const p = passed(client.review(work)),
      running = client.confirm(p);
    assert(!(await client.confirm(p)).ok);
    assert(!(await client.confirm(passed(client.review(work)))).ok);
    if (stop === 'cancel') client.cancel(p);
    if (stop === 'disable') client.disable();
    const result = await running;
    assert(!result.ok && result.error.includes(stop === 'timeout' ? '超时' : '取消'));
    assert.equal(calls, 1);
  }
});
