// Package only the Expo output consumed by this app. Don't copy a working tree,
// sourcemaps, user files or another site's notification service into the PWA.
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const files = new Map();
const from = (p) => fs.readFileSync(path.join('.work/web', p));
const output = path.resolve('artifacts/cross-platform/web');
const site = path.join(output, 'site');
const hash = (data) => createHash('sha256').update(data).digest('hex');
const add = (p, data) => {
  assert(/^[\w@.-]+(?:\/[\w@.-]+)*$/.test(p) && !p.split('/').includes('..'));
  files.set(p, Buffer.from(data));
};
const index = from('index.html').toString();
const entry = index.match(/src="\/(_expo\/static\/js\/web\/index-[a-f0-9]+\.js)"/)?.[1];
assert(entry, '请先在项目根目录运行 pnpm export:web');
const bundle = from(entry)
  .toString()
  .replace(/"\/(assets\/[a-z0-9@_.\/-]+\.png)"/gi, (_, file) => {
    add(file, from(file));
    return JSON.stringify('./' + file);
  });
assert(!bundle.includes('"/assets/'), 'Expo 导出路径有变化，请更新资源检查');
assert(!/DutApi36|loadFixture|\.work[\\/]|wxid_|-----BEGIN [A-Z ]*PRIVATE KEY-----/.test(bundle));
for (const key of [
  'campus-scenes',
  'bay-dark',
  'bay-light',
  'icon',
  'cards/net',
  'cards/linear',
  'cards/os',
  'cards/physics',
])
  assert(
    Array.from(files.keys()).some((f) => f.startsWith('assets/assets/' + key + '.')),
    '缺少 ' + key,
  );
const main = 'app.' + hash(bundle).slice(0, 20) + '.js';
add(main, bundle);
add('dut-reader.js', from('dut-reader.js'));
add('favicon.ico', from('favicon.ico'));
add('start.js', fs.readFileSync('scripts/web/start.js'));
const icons = [];
for (const size of [180, 192, 512]) {
  const file = 'icon-' + size + '.png';
  add(file, await sharp('apps/mobile/assets/icon.png').resize(size, size).png().toBuffer());
  if (size !== 180)
    icons.push({ src: './' + file, sizes: size + 'x' + size, type: 'image/png', purpose: 'any' });
}
const manifest = {
  id: './',
  name: '大工同行',
  short_name: '大工同行',
  lang: 'zh-CN',
  description: '大连理工大学学生维护的非官方校园工具，查资料、读通知、安排学习计划。',
  start_url: './',
  scope: './',
  display: 'standalone',
  background_color: '#ffffff',
  theme_color: '#1459ba',
  icons,
};
add('manifest.webmanifest', JSON.stringify(manifest, null, 2) + '\n');
const html = fs.readFileSync('scripts/web/index.html', 'utf8').replace('__APP__', main);
assert(html.includes('./' + main));
add('index.html', html);
const inventory = Object.fromEntries(
  Array.from(files.entries())
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([key, data]) => [key, hash(data)]),
);
const worker = fs.readFileSync('scripts/web/offline.js', 'utf8');
const version = hash(JSON.stringify(inventory) + worker).slice(0, 20);
add(
  'sw.js',
  'const build=' +
    JSON.stringify(version) +
    ';\nconst assets=' +
    JSON.stringify(inventory) +
    ';\n' +
    worker,
);
// Refuse to clean an operator's directory or follow links.
fs.mkdirSync(site, { recursive: true });
assert(!fs.lstatSync(site).isSymbolicLink() && fs.realpathSync(site) === site);
for (const entry of fs.readdirSync(site, { recursive: true, withFileTypes: true })) {
  assert(!entry.isSymbolicLink());
  if (entry.isDirectory()) continue;
  const file = path.join(entry.parentPath, entry.name);
  const name = path.relative(site, file).replaceAll('\\', '/');
  if (!files.has(name)) {
    assert(
      /^app\.[a-f0-9]{20}\.js$/.test(name) ||
        /^assets\/[\w@./-]+\.[a-f0-9]{32}(?:@[\d.]+x)?\.png$/.test(name),
      '意外文件，请单独保存后再构建 ' + name,
    );
    fs.unlinkSync(file);
  }
}
for (const [p, data] of files) {
  const target = path.join(site, p);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, data);
}
for (const file of ['serve.mjs', 'README.md'])
  fs.copyFileSync('scripts/web/' + file, path.join(output, file));
fs.copyFileSync('LICENSE', path.join(output, 'LICENSE'));
console.log(
  '网页版',
  version,
  '·',
  files.size,
  '个静态文件 ·',
  Array.from(files.values()).reduce((n, f) => n + f.length, 0),
  '字节，输出到 artifacts/cross-platform/web/site',
);
