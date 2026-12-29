import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
export async function example(root: string) {
  const routes = new Map([
    ['/', ['example.html', 'text/html']],
    ['/embed.js', ['notices/embed.js', 'text/javascript']],
    ['/embed.css', ['notices/embed.css', 'text/css']],
  ]);
  const site = createServer(async (req, res) => {
    const route = routes.get(req.url || '');
    if (!route || req.method !== 'GET' || req.headers.host !== '127.0.0.1:18861') {
      res.writeHead(404).end();
      return;
    }
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'none'; img-src data:; frame-src http://127.0.0.1:18862; script-src 'self'; style-src 'self' 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'",
    );
    try {
      const bytes = await readFile(join(root, route[0]));
      res.writeHead(200, { 'Content-Type': route[1] + '; charset=utf-8' }).end(bytes);
    } catch {
      res.writeHead(500).end();
    }
  });
  await new Promise<void>((ok, fail) => {
    site.once('error', fail);
    site.listen(18861, '127.0.0.1', ok);
  });
  return site;
}
