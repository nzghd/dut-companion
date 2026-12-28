// The preview serves the public site directory only. Never expose the
// project root, the source archive, local data or credentials.
import http from 'node:http';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
const dir = fileURLToPath(new URL('site/', import.meta.url));
const types = {
  '.html': 'text/html; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};
export function preview({ root = dir, prefix = '/', port = 0 } = {}) {
  if (!/^\/(?:[a-zA-Z0-9_-]+\/)*$/.test(prefix)) throw Error('路径示例 /dut-companion/');
  const site = fs.realpathSync(root);
  const files = new Map();
  for (const item of fs.readdirSync(site, { recursive: true, withFileTypes: true })) {
    if (!item.isFile() || !Object.hasOwn(types, path.extname(item.name))) continue;
    const file = path.join(item.parentPath, item.name);
    if (fs.realpathSync(file) !== file || !file.startsWith(site + path.sep))
      throw Error('目录含有外部链接');
    files.set(prefix + path.relative(site, file).replaceAll('\\', '/'), file);
  }
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const h = req.headers.host;
      const endpoint = server.address().port;
      if (!['127.0.0.1:' + endpoint, 'localhost:' + endpoint].includes(h)) {
        res.writeHead(403).end();
        return;
      }
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Referrer-Policy', 'no-referrer');
      if (req.method !== 'HEAD' && req.method !== 'GET') {
        res.writeHead(405).end();
        return;
      }
      const p = req.url.split('?')[0];
      if (prefix !== '/' && p === prefix.slice(0, -1)) {
        res.writeHead(308, { Location: prefix }).end();
        return;
      }
      const file = files.get(p === prefix ? prefix + 'index.html' : p);
      if (!file || !fs.existsSync(file)) {
        res.writeHead(404).end();
        return;
      }
      const size = fs.statSync(file).size;
      res.writeHead(200, { 'Content-Type': types[path.extname(file)], 'Content-Length': size });
      if (req.method === 'HEAD') res.end();
      else
        fs.createReadStream(file)
          .on('error', () => res.destroy())
          .pipe(res);
    });
    server.on('error', reject);
    server.listen(port, '127.0.0.1', () =>
      resolve({ server, url: 'http://127.0.0.1:' + server.address().port + prefix }),
    );
  });
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const { url } = await preview({
    port: Number(process.env.PORT || 18129),
    prefix: process.env.WEB_PATH || '/',
  });
  console.log('大工同行 · 仅本机预览 ' + url + '\n按 Ctrl+C 停止。');
}
