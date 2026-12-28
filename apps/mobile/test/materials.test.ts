import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import {
  allMaterials,
  findMaterial,
  findMaterials,
  searchMaterials,
  findFolder,
  materialUrl,
  studyKey,
  relatedMaterials,
  subjectIds,
  checkedOn,
  isSubject,
} from '../src/materials/catalog';
import { repositories } from '../src/materials/catalog/community';
import { browserLauncher } from '../src/platform/policy';
import { approvedUrl } from '@dut/domain';
import proof from '../../../docs/material-sources.json';

test('study shelf: every external record has a matching tree object or original-site receipt', () => {
  assert.equal(checkedOn, proof.checkedOn);
  assert.deepEqual(repositories, proof.repositories);
  const ids = new Set(allMaterials.map((m) => m.id));
  assert.equal(ids.size, 138);
  assert.equal(allMaterials.length, ids.size);
  assert.equal(proof.paths.length, 87);
  assert.equal(proof.pages.length, 26);
  assert.equal(proof.paths.filter((p) => p.type === 'tree').length, 24);
  const urls = new Set<string>();
  for (const m of allMaterials) {
    assert(isSubject(m.subject));
    assert(Object.isFrozen(m));
    assert(m.title.trim() && m.note.trim());
    if (m.exercise) {
      assert.equal(m.url, undefined);
      continue;
    }
    const url = materialUrl(m.id)!;
    assert(url && !urls.has(url));
    urls.add(url);
    const u = new URL(url);
    assert.equal(u.protocol, 'https:');
    assert.equal(u.username + u.password + u.search + u.hash + u.port, '');
    assert.equal(u.href, url);
    if (m.repository) {
      const record = proof.paths.find((c) => c.id === m.id)!;
      assert.equal(record.repository, m.repository);
      assert.equal(record.path, m.location);
      assert.match(record.sha, /^[0-9a-f]{40}$/);
      assert.equal(record.type, m.category === '目录' ? 'tree' : 'blob');
      const repo = repositories[m.repository];
      const kind = record.type === 'tree' ? 'tree' : 'blob';
      assert.equal(
        decodeURIComponent(url),
        'https://github.com/' + repo.slug + '/' + kind + '/' + repo.branch + '/' + record.path,
      );
      if (kind === 'blob') {
        assert.match(record.path, /\.(pdf|pptx?|docx?)$/i);
        const folder = findMaterial(m.folderId!)!;
        assert.equal(folder.repository, m.repository);
        assert.equal(folder.subject, m.subject);
        assert(record.path.startsWith(folder.location + '/'));
      }
    } else {
      const receipt = proof.pages.find((p) => p.id === m.id)!;
      assert.equal(receipt.url, m.url);
      assert.equal(receipt.status, 200);
      assert(receipt.title);
      const host = u.hostname;
      if (m.channel === '校方')
        assert(['lib.dlut.edu.cn', 'phyedu.dlut.edu.cn', 'ss.dlut.edu.cn'].includes(host));
      else assert(['www.icourse163.org', 'ocw.mit.edu', 'pages.cs.wisc.edu'].includes(host));
    }
  }
  assert.equal(urls.size, 113);
});

test('study shelf: preserve the original campus seed, dispatch all seven course directories by exact identity', () => {
  const seedBytes = readFileSync('packages/content/dut-campus.seed.json');
  assert.equal(
    createHash('sha256').update(seedBytes).digest('hex').toUpperCase(),
    '232EA30AC322117EB8A6DB930BE17C001BEFF27C61EF8D459C9B1BB3258ADF06',
  );
  let count = 0;
  for (const course of JSON.parse(seedBytes.toString()).courses) {
    for (const { sourceId, folder } of course.sourceFolders) {
      count++;
      const row = findFolder(course.id, sourceId, folder);
      assert(row && row.category === '目录' && row.repository === sourceId);
      assert(!findFolder(course.id, sourceId, folder + '/../'));
    }
  }
  assert.equal(count, 7);
  assert.equal(findFolder('arch', 'libdlut', '计算机组成'), undefined);
});

test('study shelf: combined queries, abbreviations, ownership, course, format and personal filters', () => {
  const ids = (query: string) => findMaterials({ query }).map((m) => m.id);
  assert(ids('计网  ＩＰ 地址计算').includes('net-ip'));
  assert(ids('计网IP').includes('practice-ip'));
  assert(ids('线代行列式').includes('lin-det'));
  assert(ids('操作系统 死锁').includes('os-deadlock'));
  assert(ids('数据库 ＳＱＬ').includes('db-sql'));
  assert(ids('大物A2').includes('phy-hw2') && !ids('大物A2').includes('phy-hw1'));
  assert.deepEqual(ids('大物 实验报告'), ['lab-form']);
  assert(ids('图书馆 馆际互借').includes('lib-loan'));
  assert.equal(ids('虚构教学班XYZ').length, 0);
  assert.equal(ids('校历').length, 0);
  assert(findMaterials({ channel: '校方' }).every((m) => m.url?.includes('.dlut.edu.cn/')));
  assert.equal(findMaterials({ channel: '开放', category: '网课' }).length, 16);
  assert.equal(findMaterials({ query: 'SQL', softwareOnly: true }).length, 0);
  assert.deepEqual(
    findMaterials({
      subject: 'net',
      channel: '社区',
      category: '习题',
      softwareOnly: true,
      query: 'IP 地址',
    }).map(studyKey),
    ['study:net-ip'],
  );
  assert.deepEqual(
    findMaterials({ query: '计网', savedOnly: true }, ['study:net-ip', 'course:net']).map(studyKey),
    ['study:net-ip'],
  );
  assert(!isSubject('constructor') && !isSubject('__proto__'));
});

test('study shelf: one fully local worked example + one self-test per topic, reachable offline from any linked record', () => {
  const rows = findMaterials({ channel: '原创' });
  assert.equal(rows.length, 25);
  for (const subject of subjectIds) {
    const exercises = rows.filter((m) => m.subject === subject);
    assert.equal(exercises.length, 1);
    const m = exercises[0];
    assert(m.exercise);
    for (const v of Object.values(m.exercise)) assert(v.trim().length > 8 && !/https?:/.test(v));
    assert(m.exercise.solution !== m.exercise.answer);
    assert.equal(materialUrl(m.id), undefined);
  }
  for (const row of allMaterials.filter((m) => m.url)) {
    const related = relatedMaterials(row);
    assert(related.every((x) => x.subject === row.subject && x.id !== row.id));
    assert(related.some((x) => x.exercise));
  }
  const ip = findMaterial('practice-ip')!.exercise!;
  assert(ip.solution.includes('192.0.2.191') && ip.solution.includes('62 个'));
  assert(ip.answer.includes('192.0.2.159') && ip.answer.includes('30 个'));
});

test('study launcher: only compiled IDs dispatch externally. Offline, forged IDs, URL suffixes and internal exercises never launch', async () => {
  let online = false;
  const requests: string[] = [];
  const client = browserLauncher({
    online: async () => online,
    external: async (u) => {
      requests.push(u);
    },
    panel: async () => {
      throw Error('not used');
    },
    copy: async () => {},
  });
  assert.match(await client.study('net-ip'), /离线/);
  online = true;
  const url = materialUrl('net-ip')!;
  for (const id of [
    url,
    'study:net-ip',
    'net-ip?share',
    'net-ip:suffix',
    'practice-ip',
    'unknown',
    '__proto__',
    'https://github.com/unknown',
  ])
    assert.match(await client.study(id), /拦截/);
  assert.deepEqual(requests, []);
  await client.study('net-ip');
  assert.deepEqual(requests, [url]);
  assert.equal(approvedUrl(url, 'community'), false);
});

test('资料库按整题优先、汉字和缩写拆分，精确标题可定位全部条目', () => {
  for (const item of allMaterials)
    assert.equal(findMaterials({ query: item.title })[0]?.id, item.id, item.title);
  const ids = (query: string) => findMaterials({ query }).map((x) => x.id);
  assert.deepEqual(ids('IP计算'), ids('IP 计算'));
  assert.deepEqual(ids('ＩＰ计算'), ids('IP 计算'));
  assert(ids('IP计算').includes('practice-ip'));
  assert.deepEqual(ids('计网ＩＰ'), ids('计网 IP'));
  assert.equal(ids('高数期末').length, ids('高数').length);
  for (const query of [
    '线代救命',
    '线代速成',
    '线性代数期末重点',
    '线代挂科怎么办？',
    '线代 期末 复习',
  ]) {
    const results = findMaterials({ query });
    assert.equal(results[0].id, 'lin-review');
    assert(results.every((x) => x.subject === 'linear'));
  }
  assert.deepEqual(ids('线代量子物理救命'), []);
  assert.deepEqual(ids('不存在的课程往年题'), []);
});

test('没有历年真题时明示替代资料，不突破课程、来源、收藏和类型限制', () => {
  for (const query of ['线代往年题', '线性代数历年期末试卷', '线代 期末真题', '线代历年真题及答案']) {
    const { items, hint } = searchMaterials({ query });
    assert.match(hint ?? '', /暂未收录.*真题/);
    assert(items.length && items.every((x) => x.subject === 'linear'));
    assert.deepEqual(findMaterials({ query, subject: 'net' }), []);
    assert.deepEqual(
      findMaterials({ query, savedOnly: true }, ['study:lin-review', 'study:net-ip']).map((x) => x.id),
      ['lin-review'],
    );
    assert(
      findMaterials({ query, channel: '原创', category: '习题' }).every(
        (x) => x.channel === '原创' && x.category === '习题',
      ),
    );
    assert.equal(searchMaterials({ query, savedOnly: true }).hint, undefined);
  }
  assert.match(searchMaterials({ query: '高数期末' }).hint ?? '', /同课复习资料/);
  assert.equal(searchMaterials({ query: '线代期末重点' }).hint, undefined);
  assert.equal(searchMaterials({ query: '成绩单' }).items.length, 0);
});
