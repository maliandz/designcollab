// Bundles the Worker (including @freebuff/auth) into a single ESM module
// that Sites can deploy next to the built client assets.
import { build } from 'esbuild';

await build({
  entryPoints: ['server/worker.js'],
  outfile: 'dist-worker/worker.js',
  bundle: true,
  format: 'esm',
  platform: 'neutral',
  target: 'es2022',
  conditions: ['worker', 'browser'],
  legalComments: 'none',
});
