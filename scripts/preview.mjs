// Turn the production Expo web export into a self-contained local preview.
// All application code, data and routes come from the same mobile entry point.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve('.work/web');
const read = (file) => fs.readFileSync(file, 'utf8');
const src = read(path.join(root, 'index.html'));
const entry = src.match(/src="\/(\_expo\/static\/js\/web\/index-[0-9a-f]+\.js)"/);
assert(entry, 'Run pnpm export:web first');
const name = '大工同行_离线交互预览.html';
const script = read(path.join(root, entry[1]));
const files = new Set();
function embed(file) {
  const p = path.resolve(root, file);
  assert(p.startsWith(root + path.sep) && file.endsWith('.png'));
  files.add(file);
  return 'data:image/png;base64,' + fs.readFileSync(p).toString('base64');
}
let js = script.replace(/"\/(assets\/[a-z0-9@_.\/-]+\.png)"/gi, (_, f) => JSON.stringify(embed(f)));
for (const id of ['linear', 'os', 'net', 'physics'])
  assert([...files].some((x) => x.startsWith('assets/assets/cards/' + id + '.')));
assert([...files].some((x) => x.startsWith('assets/assets/icon.')));
for (const scene of ['bay-light', 'bay-dark', 'campus-scenes'])
  assert([...files].some((x) => x.startsWith('assets/assets/' + scene + '.')));
assert(js.includes('dut-companion:personal') && js.includes('dut-companion:content'));
assert(!js.includes('DutApi36') && !js.includes('loadFixture'));
js = js.replace(/<\/script/gi, () => '<\\/script').replace(/\r\n?/g, '\n');
const hash = createHash('sha256').update(js).digest('base64');
const logo = fs.readFileSync(path.join(root, 'favicon.ico')).toString('base64');
const worker = fs.readFileSync(path.join(root, 'dut-reader.js')).toString('base64');
const responsive = process.argv.includes('--responsive');
const html = `<!doctype html><html lang="zh-CN" data-dut-preview="paper"${responsive ? ' data-responsive' : ''}><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'sha256-${hash}' 'wasm-unsafe-eval'; worker-src blob:; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; connect-src 'none'; object-src 'none'; base-uri 'none'">
<meta name="referrer" content="no-referrer">
<meta name="color-scheme" content="only light">
<title>大工同行 · ${responsive ? '离线体验' : '白底蓝色'}</title>
<link rel="icon" href="data:image/x-icon;base64,${logo}">
<style>
html,body{width:100%;height:100%;margin:0;overflow:hidden;color-scheme:only light;background:#fff}
body{display:flex;align-items:center;justify-content:center}
#root{display:flex;flex:1;width:100%;height:100%;min-height:0;position:relative;background:#f2f6fc}
@media(min-width:600px){
 html:not([data-responsive]) #root{max-width:390px;height:calc(100% - 36px);max-height:844px;border-radius:28px;overflow:hidden;outline:1px solid #dce5ee;box-shadow:0 12px 38px #142e4814}
}
@media(min-width:600px) and (max-height:610px){#root{height:100%;border-radius:0}}
#boot-note{position:absolute;max-width:min(300px,80%);font:16px/1.65 system-ui,sans-serif;color:#33485e;text-align:center}
#boot-note strong{display:block;font-size:24px;color:#12263f}
#root:not(:empty) + #boot-note{display:none}
</style></head><body>
<script id="dut-pdf-worker" type="application/octet-stream">${worker}</script><div id="root"></div><div id="boot-note" role="status"><strong>大工同行</strong>若页面未启动，请用 Chrome 或 Edge 直接打开此 HTML 文件，并允许 JavaScript 和本地存储。</div><script>${js}</script></body></html>`;
const dir = responsive ? 'artifacts/cross-platform' : 'artifacts';
fs.mkdirSync(dir, { recursive: true });
const digest = createHash('sha256').update(html).digest('hex');
// Keep both earlier file URLs so students can continue to use their browser records.
for (const label of responsive
  ? ['大工同行_离线体验.html']
  : ['大工同行_白底蓝色.html', '大工同行_蓝色版.html', name]) {
  const file = dir + '/' + label;
  fs.writeFileSync(file, html);
  fs.writeFileSync(file + '.sha256', digest + '  ' + label + '\n');
  console.log(file, fs.statSync(file).size, files.size, 'images embedded. SHA-256', digest);
}
