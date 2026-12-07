'use strict';
// Local backend for the desktop build: serves the built SPA and the same /api
// contract the Worker provides, backed by one JSON workspace plus a folder of
// uploads in the user's data directory. No sign-in: the computer's owner is the
// studio administrator.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');

const MAX_BODY_BYTES = 64 * 1024 * 1024;
const MAX_DATA_BYTES = 2_000_000;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

function localMember() {
  let name = 'Vous';
  try {
    const user = os.userInfo().username || '';
    if (user) name = user.replace(/[._-]+/g, ' ').replace(/\b\p{L}/gu, (c) => c.toUpperCase());
  } catch {
    /* keep the default */
  }
  return {
    id: 'u:local',
    name,
    role: 'Administrateur du studio',
    email: '',
    color: '#1F5EA8',
  };
}

function withLocalMember(data) {
  const member = localMember();
  const members = Array.isArray(data.members) ? data.members : [];
  const exists = members.some((item) => item && item.id === member.id);
  return { ...data, members: exists ? members.map((item) => (item && item.id === member.id ? { ...item, ...member } : item)) : [member, ...members] };
}

function createStore(dataDir, seedPath) {
  const workspacePath = path.join(dataDir, 'workspace.json');
  const uploadsDir = path.join(dataDir, 'uploads');
  fs.mkdirSync(uploadsDir, { recursive: true });

  function seedData() {
    try {
      const raw = fs.readFileSync(seedPath, 'utf8');
      return withLocalMember(JSON.parse(raw));
    } catch {
      return withLocalMember({
        members: [],
        projects: [],
        tasks: [],
        files: [],
        comments: [],
        activity: [],
        preferences: { density: 'confort', notifications: true },
      });
    }
  }

  function read() {
    try {
      const parsed = JSON.parse(fs.readFileSync(workspacePath, 'utf8'));
      if (parsed && parsed.data && typeof parsed.data === 'object') {
        return { rev: Number(parsed.rev) || 0, data: withLocalMember(parsed.data) };
      }
    } catch {
      /* first run or unreadable file */
    }
    const data = seedData();
    const created = { rev: 0, data };
    write(created);
    return created;
  }

  function write(workspace) {
    const payload = { rev: workspace.rev, updatedAt: new Date().toISOString(), data: workspace.data };
    const text = JSON.stringify(payload);
    const temp = `${workspacePath}.tmp`;
    fs.writeFileSync(temp, text);
    fs.renameSync(temp, workspacePath);
    return Buffer.byteLength(text);
  }

  function uploadPath(id) {
    return path.join(uploadsDir, String(id).replace(/[^A-Za-z0-9_-]/g, ''));
  }

  return { read, write, uploadPath, uploadsDir, seedData, workspacePath };
}

function readBody(request) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    request.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new Error('too large'));
        request.destroy();
        return;
      }
      chunks.push(chunk);
    });
    request.on('end', () => resolve(Buffer.concat(chunks)));
    request.on('error', reject);
  });
}

function parseMultipart(buffer, contentType) {
  const match = /boundary=(?:"([^"]+)"|([^;]+))/i.exec(contentType || '');
  const boundary = (match && (match[1] || match[2]) || '').trim();
  if (!boundary) return null;
  const delimiter = Buffer.from(`--${boundary}`);
  const parts = [];
  let cursor = buffer.indexOf(delimiter);
  while (cursor !== -1) {
    const start = cursor + delimiter.length;
    const next = buffer.indexOf(delimiter, start);
    if (next === -1) break;
    const chunk = buffer.subarray(start, next);
    const separator = chunk.indexOf('\r\n\r\n');
    if (separator !== -1) {
      const head = chunk.subarray(2, separator).toString('utf8');
      const body = chunk.subarray(separator + 4, chunk.length - 2);
      parts.push({
        name: (/name="([^"]+)"/i.exec(head) || [])[1] || '',
        filename: (/filename="([^"]*)"/i.exec(head) || [])[1] || null,
        contentType: (/content-type:\s*([^\r\n]+)/i.exec(head) || [])[1] || null,
        data: body,
      });
    }
    cursor = next;
  }
  return parts;
}

function send(res, status, body, headers) {
  if (Buffer.isBuffer(body)) {
    res.writeHead(status, { 'content-type': 'application/octet-stream', ...headers });
    res.end(body);
    return;
  }
  const text = JSON.stringify(body ?? null);
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'private, no-store',
    ...headers,
  });
  res.end(text);
}

function serveStatic(res, rootDir, pathname) {
  const rel = pathname === '/' ? 'index.html' : decodeURIComponent(pathname).replace(/^\/+/, '');
  const target = path.resolve(rootDir, rel);
  if (!target.startsWith(path.resolve(rootDir))) {
    res.writeHead(403).end('Forbidden');
    return;
  }
  fs.readFile(target, (error, file) => {
    if (error) {
      fs.readFile(path.join(rootDir, 'index.html'), (fallbackError, fallback) => {
        if (fallbackError) {
          res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('Introuvable');
          return;
        }
        res.writeHead(200, { 'content-type': MIME['.html'], 'cache-control': 'no-cache' }).end(fallback);
      });
      return;
    }
    const type = MIME[path.extname(target).toLowerCase()] || 'application/octet-stream';
    res.writeHead(200, {
      'content-type': type,
      'cache-control': rel.startsWith('assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
    }).end(file);
  });
}

async function startLocalServer({ rootDir, dataDir }) {
  const store = createStore(dataDir, path.join(rootDir, 'electron', 'seed.json'));
  const distDir = path.join(rootDir, 'dist');
  const member = localMember();

  const server = http.createServer(async (request, response) => {
    const url = new URL(request.url, 'http://127.0.0.1');

    if (!url.pathname.startsWith('/api/') && !url.pathname.startsWith('/auth/')) {
      serveStatic(response, distDir, url.pathname);
      return;
    }

    try {
      if (url.pathname === '/api/health') {
        send(response, 200, { ok: true, storage: 'local', rev: store.read().rev });
        return;
      }

      if (url.pathname === '/api/bootstrap') {
        const workspace = store.read();
        send(response, 200, {
          user: { sub: 'local', name: member.name, email: member.email, picture: null },
          membership: { role: 'owner', label: 'Administrateur du studio' },
          member: workspace.data.members.find((item) => item.id === member.id) || member,
          storage: 'local',
          rev: workspace.rev,
          data: workspace.data,
        });
        return;
      }

      if (url.pathname === '/api/workspace' && request.method === 'PUT') {
        const raw = await readBody(request);
        if (raw.length > MAX_DATA_BYTES) {
          send(response, 413, { error: 'Espace de travail trop volumineux.' });
          return;
        }
        let body;
        try {
          body = JSON.parse(raw.toString('utf8'));
        } catch {
          send(response, 400, { error: 'Requête illisible.' });
          return;
        }
        const current = store.read();
        if (Number(body && body.rev) !== current.rev) {
          send(response, 409, { error: 'Conflit de version.', rev: current.rev });
          return;
        }
        const next = withLocalMember(body.data || current.data);
        const rev = current.rev + 1;
        store.write({ rev, data: next });
        send(response, 200, { ok: true, rev });
        return;
      }

      if (url.pathname === '/api/members') {
        send(response, 200, {
          members: [
            {
              user_sub: 'local',
              name: member.name,
              email: member.email,
              role: 'owner',
              status: 'active',
              created_at: new Date().toISOString(),
              last_seen_at: new Date().toISOString(),
            },
          ],
        });
        return;
      }

      if (url.pathname === '/api/members/action' && request.method === 'POST') {
        send(response, 400, { error: "Cette version de bureau n'a qu'un seul compte." });
        return;
      }

      if (url.pathname === '/api/export') {
        const workspace = store.read();
        const stamp = new Date().toISOString().slice(0, 10);
        send(response, 200, workspace.data, {
          'content-disposition': `attachment; filename="designcollab-${stamp}.json"`,
        });
        return;
      }

      if (url.pathname === '/api/files' && request.method === 'POST') {
        const raw = await readBody(request);
        const parts = parseMultipart(raw, request.headers['content-type']);
        const file = parts && parts.find((part) => part.filename !== null);
        if (!file || !file.data.length) {
          send(response, 400, { error: 'Aucun fichier reçu.' });
          return;
        }
        const id = `upl_${crypto.randomUUID().replace(/-/g, '')}`;
        fs.writeFileSync(store.uploadPath(id), file.data);
        fs.writeFileSync(
          `${store.uploadPath(id)}.json`,
          JSON.stringify({ name: file.filename || 'fichier', contentType: file.contentType || 'application/octet-stream' }),
        );
        send(response, 200, {
          id,
          name: file.filename || 'fichier',
          size: file.data.length,
          contentType: file.contentType || 'application/octet-stream',
        });
        return;
      }

      if (url.pathname.startsWith('/api/files/')) {
        const id = url.pathname.slice('/api/files/'.length);
        if (!/^[A-Za-z0-9_-]+$/.test(id)) {
          send(response, 400, { error: 'Identifiant invalide.' });
          return;
        }
        const filePath = store.uploadPath(id);

        if (request.method === 'GET') {
          let meta = { name: id, contentType: 'application/octet-stream' };
          try {
            meta = { ...meta, ...JSON.parse(fs.readFileSync(`${filePath}.json`, 'utf8')) };
          } catch {
            /* meta is optional */
          }
          let bytes;
          try {
            bytes = fs.readFileSync(filePath);
          } catch {
            send(response, 404, { error: 'Fichier introuvable.' });
            return;
          }
          response.writeHead(200, {
            'content-type': meta.contentType || 'application/octet-stream',
            'content-length': bytes.length,
            'cache-control': 'private, max-age=3600',
          });
          response.end(bytes);
          return;
        }

        if (request.method === 'DELETE') {
          try {
            fs.unlinkSync(filePath);
          } catch {
            /* already gone */
          }
          try {
            fs.unlinkSync(`${filePath}.json`);
          } catch {
            /* already gone */
          }
          const workspace = store.read();
          const next = {
            ...workspace.data,
            files: (workspace.data.files || []).filter((item) => item && item.remoteId !== id),
          };
          store.write({ rev: workspace.rev + 1, data: next });
          send(response, 200, { ok: true });
          return;
        }
      }

      if (url.pathname === '/api/ai/plan' && request.method === 'POST') {
        const raw = await readBody(request);
        let body;
        try {
          body = JSON.parse(raw.toString('utf8'));
        } catch {
          send(response, 400, { error: 'Requête illisible.' });
          return;
        }
        const { planDocuments } = await import('../server/ai.js');
        const result = await planDocuments(
          {
            DESKTOP: true,
            ZAI_API_KEY: process.env.ZAI_API_KEY || '',
            ZAI_API_BASE: process.env.ZAI_API_BASE || '',
            ZAI_MODEL: process.env.ZAI_MODEL || '',
          },
          body,
        );
        send(response, result.status, result.payload);
        return;
      }

      // No accounts on the desktop build; these routes only close the session UI.
      if (url.pathname === '/auth/signout') {
        send(response, 200, { ok: true });
        return;
      }

      send(response, 404, { error: 'Route inconnue.' });
    } catch (error) {
      console.error('local request failed', url.pathname, error);
      send(response, 500, { error: 'Erreur interne.' });
    }
  });

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });

  const { port } = server.address();
  return {
    url: `http://127.0.0.1:${port}/`,
    port,
    workspacePath: store.workspacePath,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

module.exports = { startLocalServer };
