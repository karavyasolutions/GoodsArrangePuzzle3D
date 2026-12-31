import fs from 'node:fs';
import { LEVEL_COUNT } from '../src/core/content';
import { generate, recipe } from '../src/core/levels';
const all = Array.from({ length: LEVEL_COUNT }, (_, i) => generate(i + 1, recipe(i + 1), i + 1, 150));
fs.writeFileSync(new URL('../src/core/levels.data.json', import.meta.url), `[\n${all.map((l) => JSON.stringify(l)).join(',\n')}\n]\n`);
for (const l of all) console.log(String(l.id).padStart(3), l.tier.padEnd(12), `${l.cols}x${l.shelves.length / l.cols}`, 'types', l.types, 'goods', l.shelves.flat(2).filter((c) => c >= 0).length, 'par', l.par, 'time', l.time ?? '-', 'moves', l.moves ?? '-', l.order ? 'order' : '', l.locks.some(Boolean) ? 'locks' : '', l.mystery ? 'mystery' : '');
