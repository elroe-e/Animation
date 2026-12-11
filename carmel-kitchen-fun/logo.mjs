// LIB=<library> node logo.mjs → logo.png (transparent): serves this folder and screenshots the logo-only frame
import { createRequire } from 'module';
// use the library's own Playwright and headless browser
const LIB = process.env.LIB || '/root/lemo-opuscar';
const { chromium } = createRequire(LIB + '/package.json')('playwright-core');
import http from 'http'; import fs from 'fs'; import path from 'path';
const dir = path.dirname(new URL(import.meta.url).pathname);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.ttf': 'font/ttf' };
const srv = http.createServer((q, r) => { const f = path.join(dir, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(b); } }); }).listen(0);
const port = srv.address().port, b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
await p.goto(`http://localhost:${port}/index.html?logo=1`); await p.waitForFunction(() => window.READY);
await p.evaluate(() => { document.body.style.background = 'transparent'; document.documentElement.style.background = 'transparent'; window.render(0); });
await p.screenshot({ path: path.join(dir, 'logo.png'), omitBackground: true, clip: { x: 360, y: 50, width: 1200, height: 670 } });
await b.close(); srv.close(); console.log('wrote logo.png');
