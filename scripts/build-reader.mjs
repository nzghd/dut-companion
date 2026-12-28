// Build one hermetic worker for both Chromium/WebView and the web preview.
// Dependencies are pinned by pnpm-lock.yaml. No code, models or fonts are fetched at runtime.
import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { readFileSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const require = createRequire(import.meta.url);
const pack = (p) => dirname(require.resolve(p + '/package.json'));
const model = gunzipSync(
  readFileSync(join(pack('@tesseract.js-data/chi_sim'), '4.0.0_best_int/chi_sim.traineddata.gz')),
);
const wasm = readFileSync(join(pack('tesseract.js-core'), 'tesseract-core-lstm.wasm'));
const cmaps = join(pack('pdfjs-dist'), 'cmaps');
const table = Object.fromEntries(
  readdirSync(cmaps)
    .filter((f) => /^(Adobe-GB1|GB|UniGB).+\.bcmap$/.test(f))
    .sort()
    .map((f) => [f, readFileSync(join(cmaps, f)).toString('base64')]),
);
const { outputFiles } = await build({
  entryPoints: [join(root, 'scripts/reader/worker.js')],
  write: false,
  bundle: true,
  format: 'iife',
  minify: true,
  legalComments: 'inline',
  platform: 'browser',
  external: ['fs', 'crypto'],
  target: 'es2022',
  charset: 'utf8',
  define: {
    'import.meta.url': JSON.stringify('https://reader.invalid/worker.js'),
    'process.versions.node': 'undefined',
  },
  plugins: [
    {
      name: 'offline-reader',
      setup(api) {
        api.onResolve({ filter: /^dut:local-data$/ }, () => ({ path: 'offline', namespace: 'binary' }));
        api.onLoad({ filter: /.*/, namespace: 'binary' }, () => ({
          contents:
            'export const data=' +
            JSON.stringify({ ch: model.toString('base64'), wasm: wasm.toString('base64'), table }),
        }));
        // We supply both halves of PDF.js within the same, disposable worker. Do not
        // let the engine also bind itself as a second message listener on the port.
        api.onLoad({ filter: /pdf\.worker\.mjs$/ }, ({ path }) => ({
          contents: 'const window = {};\n' + readFileSync(path, 'utf8'),
        }));
      },
    },
  ],
});
const out = outputFiles[0].contents;
for (const folder of [
  'apps/mobile/public',
  'apps/mobile/modules/card-preview/android/src/main/assets',
]) {
  mkdirSync(join(root, folder), { recursive: true });
  writeFileSync(join(root, folder, 'dut-reader.js'), out);
}
console.log('Offline reader', out.length, 'bytes', createHash('sha256').update(out).digest('hex'));
