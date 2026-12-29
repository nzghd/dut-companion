import { chromium } from 'playwright-core';
import { createServer } from 'node:http';
import { readFile, mkdir, writeFile, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
const root = path.resolve('.work/web');
const browserPath = [
  process.env.BROWSER_PATH,
  ...(process.env.PLAYWRIGHT_BROWSERS_PATH && existsSync(process.env.PLAYWRIGHT_BROWSERS_PATH)
    ? (await readdir(process.env.PLAYWRIGHT_BROWSERS_PATH))
        .filter((x) => x.startsWith('chromium_headless_shell-'))
        .flatMap((x) =>
          [
            'chrome-headless-shell-win64/chrome-headless-shell.exe',
            'chrome-headless-shell-win64/headless_shell.exe',
          ].map((f) => path.join(process.env.PLAYWRIGHT_BROWSERS_PATH, x, f)),
        )
    : []),
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].find((f) => f && existsSync(f));

export async function openUI(
  stage,
  {
    width = 390,
    height = 844,
    zone = 'Asia/Shanghai',
    at = '2026-12-27T08:00:00Z',
    dark = false,
    scale = 1, pixelRatio=1,
    video = false,
    interactive = false,
    serviceWorker = true,
  } = {},
) {
  const base = interactive ? '.work/trials' : 'docs/evidence';
  const output = path.resolve(base, stage);
  if (!output.startsWith(path.resolve(base) + path.sep))
    throw Error('仅可在项目内生成测试证据');
  await mkdir(output, { recursive: true });
  const assets = (await readdir(root, { recursive: true, withFileTypes: true }))
    .filter((x) => x.isFile())
    .map((x) => '/' + path.relative(root, path.join(x.parentPath, x.name)).replaceAll('\\', '/'));
  // This worker belongs exclusively to the browser test rig. Native apps embed their own files.
  const worker =
    "self.addEventListener('install',e=>e.waitUntil(caches.open('test').then(c=>c.addAll(" +
    JSON.stringify(['/', ...assets]) +
    ")).then(()=>self.skipWaiting())));self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));self.addEventListener('fetch',e=>e.respondWith(caches.match(e.request).then(v=>v||fetch(e.request))));";
  const server = createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    try {
      const f = path.resolve(root, '.' + decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname));
      if (!f.startsWith(root + path.sep)) throw Error('path');
      const data = url.pathname === '/test-worker.js' ? worker : await readFile(f);
      const type =
        {
          '.html': 'text/html; charset=utf-8',
          '.js': 'application/javascript',
          '.png': 'image/png',
          '.json': 'application/json',
          '.ico': 'image/x-icon',
          '.pdf': 'application/pdf',
          '.css': 'text/css',
        }[path.extname(f)] || 'application/octet-stream';
      res.writeHead(200, { 'Content-Type': type });
      res.end(data);
    } catch {
      res.writeHead(404);
      res.end();
    }
  });
  await new Promise((resolve, reject) => server.on('error', reject).listen(0, '127.0.0.1', resolve));
  const url = 'http://127.0.0.1:' + server.address().port;
  const browser = await chromium
    .launch({
      executablePath: interactive ? process.env.TRIAL_BROWSER : browserPath,
      headless: !interactive,
      args: [
        '--disable-background-networking',
        '--no-first-run',
        '--disable-sync',
        '--disable-default-apps',
      ],
    })
    .catch((e) => {
      server.close();
      throw e;
    });
  const ctx = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: pixelRatio,
    colorScheme: dark ? 'dark' : 'light',
    timezoneId: zone,
    locale: 'zh-CN',
    permissions: interactive?[]:['clipboard-read', 'clipboard-write'],
    ...(video ? { recordVideo: { dir: output, size: { width, height } } } : {}),
  });
  const page = await ctx.newPage();
  const log = [
    'Browser ' +
      browser.version() +
      ' · ' +
      width +
      'x' +
      height +
      ' · ' +
      zone +
      ' · ' +
      at +
      ' · font ' +
      scale +
      ' · dark ' +
      dark,
  ];
  const errors = [];
  page.setDefaultTimeout(5200);
  page.on('pageerror', (e) => {
    errors.push(e.message);
    console.error(e.stack?.slice(0, 1200));
  });
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text().slice(0, 300));
  });
  await page.clock.setFixedTime(new Date(at));
  if (scale !== 1)
    await page.addInitScript(
      (n) =>
        document.addEventListener('readystatechange', () => {
          document.documentElement.style.fontSize = 16 * n + 'px';
        }),
      scale,
    );
  const note = (x) => {
    console.log(x);
    log.push(x);
  };
  const shot = async (name) => {
    await page.waitForTimeout(180);
    await page.screenshot({ path: path.join(output, name + '.png') });
  };
  const text = () => page.locator('body').innerText();
  const btn = (label) =>
    page.getByRole('button', { name: label, exact: typeof label === 'string' }).first();
  const click = (label) => btn(label).click();
  const see = async (str) => {
    await page
      .getByText(str, { exact: false })
      .filter({ visible: true })
      .first()
      .waitFor({ state: 'visible' });
  };
  const id = (x) => page.getByTestId(x).filter({ visible: true }).first();
  const tap = (x) => id(x).click();
  const state = () =>
    page.evaluate(() => JSON.parse(localStorage.getItem('dut-companion:personal')).state);
  async function close(){
    try {await ctx.close();} finally {await browser.close();server.close();}
  }
  async function finish(error) {
    try {
      if (error) {
        await shot('failed').catch(() => {});
        console.log((await text().catch(() => '')).slice(-1400));
        note('FAIL ' + error.stack);
      } else {
        note('Completed. Page errors = ' + errors.length);
      }
      if (errors.length) note('Errors: ' + JSON.stringify(errors));
      await writeFile(path.join(output, 'run.log'), log.join('\n') + '\n', 'utf8');
    } finally {
      await close();
    }
    if (error) throw error;
    assert.deepEqual(errors, []);
  }
  try {
    await page.goto(url);
    if (serviceWorker) await page.evaluate(async () => {
      await navigator.serviceWorker.register('/test-worker.js');
      await navigator.serviceWorker.ready;
    });
    await page.waitForTimeout(320);
  } catch (e) {
    if(interactive){await close();throw e;}
    await finish(e);
  }
  return { ctx, page, close, shot, click, btn, id, tap, see, state, note, finish, text, output, url };
}
