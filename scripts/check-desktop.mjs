// Smoke test for the desktop backend: boots the local server on a throwaway
// data directory and walks the API the app uses.
import { createRequire } from 'node:module';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const require = createRequire(import.meta.url);
const { startLocalServer } = require('../electron/local-server.cjs');

const dataDir = mkdtempSync(path.join(tmpdir(), 'designcollab-'));
const server = await startLocalServer({ rootDir: process.cwd(), dataDir });
const base = server.url.replace(/\/$/, '');
const results = [];

function check(label, condition, detail = '') {
  results.push({ label, ok: Boolean(condition), detail });
}

try {
  const ready = await fetch(`${base}/api/health`);
  check('health', ready.ok, `${ready.status}`);

  const boot = await fetch(`${base}/api/bootstrap`);
  const bootstrap = await boot.json();
  check('bootstrap 200', boot.ok, `${boot.status}`);
  check('seeded projects', bootstrap.data?.projects?.length > 0, `${bootstrap.data?.projects?.length}`);
  check('local member', bootstrap.member?.id === 'u:local', `${bootstrap.member?.id} / ${bootstrap.member?.name}`);
  check('no clients key', !('clients' in (bootstrap.data || {})), '');

  const next = { ...bootstrap.data, projects: bootstrap.data.projects.slice(0, 2) };
  const put = await fetch(`${base}/api/workspace`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ data: next, rev: bootstrap.rev }),
  });
  const saved = await put.json();
  check('workspace save', put.ok && saved.rev === bootstrap.rev + 1, `${put.status} rev ${saved.rev}`);

  const stale = await fetch(`${base}/api/workspace`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ data: next, rev: bootstrap.rev }),
  });
  check('stale rev rejected', stale.status === 409, `${stale.status}`);

  const form = new FormData();
  form.append('projectId', bootstrap.data.projects[0].id);
  form.append('file', new Blob([Buffer.from('bonjour designcollab')], { type: 'text/plain' }), 'note.txt');
  const upload = await fetch(`${base}/api/files`, { method: 'POST', body: form });
  const uploaded = await upload.json();
  check('upload', upload.ok && uploaded.size === 20, `${upload.status} ${uploaded.id} ${uploaded.size}`);

  const download = await fetch(`${base}/api/files/${uploaded.id}`);
  const bytes = Buffer.from(await download.arrayBuffer());
  check('download', download.ok && bytes.toString() === 'bonjour designcollab', bytes.toString());

  const removal = await fetch(`${base}/api/files/${uploaded.id}`, { method: 'DELETE' });
  check('delete upload', removal.ok, `${removal.status}`);

  const exportResponse = await fetch(`${base}/api/export`);
  const exported = await exportResponse.json();
  check('export json', exportResponse.ok && Array.isArray(exported.projects), `${exportResponse.status}`);

  const page = await fetch(`${base}/`);
  const html = await page.text();
  check('spa served', page.ok && html.includes('<div id="root">'), `${page.status} ${html.length}o`);

  const ai = await fetch(`${base}/api/ai/plan`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ documents: [{ name: 'a.txt', text: 'test' }] }),
  });
  check('ai route without key is 503', ai.status === 503, `${ai.status} ${(await ai.json()).error}`);
} catch (error) {
  check('run', false, String(error));
} finally {
  await server.close();
  rmSync(dataDir, { recursive: true, force: true });
}

for (const result of results) {
  console.log(`${result.ok ? 'ok  ' : 'FAIL'} ${result.label}${result.detail ? ` — ${result.detail}` : ''}`);
}
const failed = results.filter((result) => !result.ok);
console.log(failed.length === 0 ? '\nall desktop API checks passed' : `\n${failed.length} check(s) failed`);
process.exit(failed.length === 0 ? 0 : 1);
