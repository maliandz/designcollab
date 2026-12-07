// Renders the studio seed data to JSON for the desktop build, which starts
// from it on first launch instead of shipping a second copy by hand.
import { build } from 'esbuild';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const outfile = path.resolve('electron/.seed.mjs');
mkdirSync('electron', { recursive: true });

await build({
  entryPoints: ['src/seed.ts'],
  outfile,
  bundle: true,
  format: 'esm',
  platform: 'node',
  target: 'node20',
  logLevel: 'silent',
});

const module = await import(`${pathToFileURL(outfile).href}?t=${Date.now()}`);
const data = module.createSeedData();
writeFileSync('electron/seed.json', JSON.stringify(data, null, 2));
rmSync(outfile);

console.log(`seed written: ${data.projects.length} projets, ${data.tasks.length} tâches`);
