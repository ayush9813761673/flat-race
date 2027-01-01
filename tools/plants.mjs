// Opens tools/plants.html and tools/rocks.html in a browser, and saves what they make. Needs Playwright.
// node tools/plants.mjs <work folder> plants spruce,pine     node tools/plants.mjs <work folder> rocks '{"a":{"model":"namaqualand_boulder_02","tris":700,"low":120}}'
// The work folder holds m/<model>/ (glTF from Poly Haven), and node_modules with three and meshoptimizer. The results go to out/ in it; plants.py and rocks.py pack them.
import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const here = dirname(fileURLToPath(import.meta.url)), work = resolve(process.argv[2]), [what, which] = process.argv.slice(3), out = join(work, 'out');
mkdirSync(out, { recursive: true });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.gltf': 'model/gltf+json', '.jpg': 'image/jpeg', '.png': 'image/png' };
const server = createServer((q, r) => {
  const path = decodeURIComponent(q.url.split('?')[0]), f = join(path.endsWith('.html') ? here : work, path);
  if (path.includes('..') || !existsSync(f)) return r.writeHead(404).end();
  r.writeHead(200, { 'content-type': TYPES[extname(f)] ?? 'application/octet-stream' }).end(readFileSync(f));
}).listen(0, '127.0.0.1');
await new Promise((go) => server.once('listening', go));
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--js-flags=--max-old-space-size=9000'] });
const jobs = what === 'rocks' ? JSON.parse(which) : Object.fromEntries(which.split(',').map((k) => [k, JSON.parse(readFileSync(join(here, 'plants.json')))[k]]));
for (const [kind, job] of Object.entries(jobs)) {
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.error(e.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/${what}.html`); await page.waitForFunction(() => window.ready);
  const made = await page.evaluate(([w, o]) => w === 'rocks' ? window.thin(o) : window.bake(o), [what, job]);
  for (const [name, shot] of Object.entries(made.shots ?? {})) { writeFileSync(join(out, `${kind}_${name}.raw`), Buffer.from(shot.data, 'base64')); writeFileSync(join(out, `${kind}_${name}.size`), `${shot.w} ${shot.h}`); }
  delete made.shots;
  writeFileSync(join(out, what === 'rocks' ? `rock_${kind}.json` : `${kind}.json`), JSON.stringify(made));
  console.log(kind, 'done'); await page.close();
}
await browser.close(); server.close();
