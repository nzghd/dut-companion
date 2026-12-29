import { build, transform } from 'esbuild';
import { mkdir, copyFile, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { checkFeed, stats, collect } from '../../packages/content/src/notices/model.ts';
const publicRoot = 'artifacts/notice-center';
const folder = join(publicRoot, 'kit');
const d = join(folder, 'notices');
const src = 'apps/notice-center/src/';
await mkdir(d, { recursive: true });
const raw = await readFile('packages/content/src/notices/snapshot.json', 'utf8');
const snap = checkFeed(JSON.parse(raw));
if (stats(snap).usable < 1) throw Error('缺少有效的通知索引');
const css = (
  await transform(await readFile(src + 'notice.css', 'utf8'), { loader: 'css', minify: true })
).code;
const projectLicense = await readFile('LICENSE', 'utf8');
const shell = (await readFile(src + 'shell.html', 'utf8')).replace('<!--PROJECT_LICENSE-->', () =>
  projectLicense.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;'),
);
const files = await build({
  entryPoints: [src + 'main.ts'],
  write: false,
  bundle: true,
  minify: true,
  legalComments: 'inline',
  target: 'es2022',
  platform: 'browser',
  format: 'iife',
});
const js = files.outputFiles[0].text;
const offline = shell
  .replace('<link rel="stylesheet" href="./notice.css">', () => '<style>' + css + '</style>')
  .replace(
    '<script src="./notice.js"></script>',
    () => '<script>' + js.replace(/<\/script/gi, '<\\/script') + '</script>',
  );
await copyFile(src + 'example.html', join(folder, 'example.html'));
await copyFile('scripts/notices/KIT.md', join(folder, 'README.md'));
await copyFile('LICENSE', join(folder, 'LICENSE'));
await writeFile(
  join(folder, 'demo.cmd'),
  [
    '@echo off',
    'setlocal',
    'cd /d "%~dp0"',
    'echo Open http://127.0.0.1:18861/ after startup. Press Ctrl+C to stop.',
    'node.exe server.mjs --demo',
    'if errorlevel 1 pause',
    'endlocal',
    '',
  ].join('\r\n'),
);
for (const label of ['embed.js', 'embed.css']) await copyFile(src + label, join(d, label));
for (const [name, data] of Object.entries({
  'index.html': shell,
  'notice.js': js,
  'notice.css': css,
  'feed.json': raw,
}))
  await writeFile(join(d, name), data);
const local = join(publicRoot, '校园通知中心.html');
await writeFile(local, offline);
// The server uses only the reviewed public catalog. Browser and collector code are separate bundles.
await build({
  entryPoints: ['scripts/notices/start.mts'],
  outfile: join(folder, 'server.mjs'),
  platform: 'node',
  format: 'esm',
  target: 'node22',
  bundle: true,
  legalComments: 'inline',
});
const license: string[] = [];
for (const name of [
  'htmlparser2',
  'domhandler',
  'domutils',
  'domelementtype',
  'dom-serializer',
  'entities',
]) {
  const path = 'node_modules/' + name + '/';
  const pkg = JSON.parse(await readFile(path + 'package.json', 'utf8'));
  let text = '';
  for (const f of ['LICENSE', 'LICENSE.md', 'LICENSE.txt'])
    try {
      text = await readFile(path + f, 'utf8');
      break;
    } catch {}
  if (!text) throw Error('Missing license for ' + name);
  license.push(name + ' ' + pkg.version + '\n' + text);
}
await writeFile(join(folder, 'THIRD-PARTY.txt'), license.join('\n\n'));
console.log(
  'Built',
  local,
  Buffer.byteLength(offline),
  'bytes',
  collect(snap).length,
  'notices',
  createHash('sha256').update(offline).digest('hex'),
);
