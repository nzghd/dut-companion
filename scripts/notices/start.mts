import { listen, here } from './service.mts';
import { example } from './demo.mts';
import { join } from 'node:path';
const demo = process.argv.includes('--demo');
const online = !demo && !process.argv.includes('--offline');
const port = demo ? 18862 : Number(process.env.NOTICES_PORT || 18862);
const parent = (!demo && process.env.NOTICES_PARENT) || 'http://127.0.0.1:18861';
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw Error('端口无效');
const app = await listen({ root: here, cache: join(here, '.notice-cache'), port, parent, online });
const site = demo
  ? await example(here).catch(async (e) => {
      await app.close();
      throw e;
    })
  : undefined;
console.log('大工同行 · 校园通知  ' + app.origin + '/notices/');
if (demo) console.log('子页入口示例  http://127.0.0.1:18861/');
console.log(online ? '浏览时按需更新公开列表，按 Ctrl+C 停止。' : '离线展示模式，按 Ctrl+C 停止。');
for (const evt of ['SIGINT', 'SIGTERM'])
  process.once(evt, () => {
    site?.close();
    void app.close();
  });
