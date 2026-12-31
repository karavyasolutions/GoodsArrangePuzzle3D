// Pictures of the products for menus and orders. Needs `npm run dev` running and Chrome (CHROME=path to override).
import fs from 'node:fs';
import { chromium } from 'playwright-core';
const out = new URL('../public/goods/', import.meta.url); fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage(); p.on('pageerror', (e) => console.error(e.message));
await p.goto('http://localhost:5190/tools/thumbs.html'); await p.waitForFunction(() => window.make); const r = await p.evaluate(() => window.make()); await b.close();
for (const [id, u] of Object.entries(r)) fs.writeFileSync(new URL(`${id}.webp`, out), Buffer.from(u.split(',')[1], 'base64')); console.log(Object.keys(r).length, 'pictures');
