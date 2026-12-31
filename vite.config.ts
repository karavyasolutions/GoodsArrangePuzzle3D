import fs from 'node:fs';
import { defineConfig } from 'vitest/config';
const { version } = JSON.parse(fs.readFileSync('./package.json', 'utf8'));
export default defineConfig({ base: './', define: { __VERSION__: JSON.stringify(version) }, server: { port: 5190, host: true }, test: { testTimeout: 30000 }, build: { chunkSizeWarningLimit: 4000 } });
