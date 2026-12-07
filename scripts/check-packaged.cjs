// Runs with the packaged Electron binary (ELECTRON_RUN_AS_NODE=1) so the real
// app.asar contents are exercised without opening a window.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const resources = process.resourcesPath || path.resolve(__dirname, '../release/win-unpacked/resources');
const appRoot = path.join(resources, 'app.asar');
const { startLocalServer } = require(path.join(appRoot, 'electron', 'local-server.cjs'));

(async () => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dc-pkg-'));
  const server = await startLocalServer({ rootDir: appRoot, dataDir });
  const base = server.url.replace(/\/$/, '');

  const bootResponse = await fetch(`${base}/api/bootstrap`);
  const boot = await bootResponse.json();
  console.log(`packaged bootstrap ${bootResponse.status} — projets: ${boot.data?.projects?.length} — membre: ${boot.member?.id}`);

  const page = await fetch(server.url);
  const html = await page.text();
  const asset = /assets\/index-[^"]+\.(js|css)/.exec(html);
  const assetResponse = asset ? await fetch(`${base}/${asset[0]}`) : null;
  console.log(`packaged spa ${page.status} (${html.length}o) — ${asset ? asset[0] : 'aucune asset'} ${assetResponse ? assetResponse.status : ''} ${assetResponse ? assetResponse.headers.get('content-type') : ''}`);

  const ai = await fetch(`${base}/api/ai/plan`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ documents: [{ name: 'a.txt', text: 'contrat' }] }),
  });
  console.log(`packaged ai ${ai.status} — ${(await ai.json()).error}`);

  await server.close();
  fs.rmSync(dataDir, { recursive: true, force: true });
  process.exit(page.ok && boot.data?.projects?.length > 0 ? 0 : 1);
})().catch((error) => {
  console.error('packaged check failed:', error);
  process.exit(1);
});
