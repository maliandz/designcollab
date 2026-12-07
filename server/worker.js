// DesignCollab — Worker API.
// Serves the built SPA plus a small authenticated API backed by D1 and R2.
// Auth: Google sign-in issues the board's own session cookie (see google.js).
// Sign in with Freebuff stays available as a secondary entry point.
import { createFreebuffAuth, isSameOriginRequest } from '@freebuff/auth';
import {
  GOOGLE_ROUTES,
  handleGoogleRoutes,
  readSessionUser,
} from './google.js';
import {
  UPLOAD_URL_TTL,
  deleteObject,
  downloadUrl,
  headObject,
  storageMode,
  uploadUrl,
} from './storage.js';

const STUDIO_ID = 'studio';
// Demo mode: without a session a visitor is treated as this shared guest rather
// than being sent to the sign-in screen. Anyone with the URL can read and edit
// the studio — put the session gate back before real data returns.
const DEMO_USER = {
  sub: 'demo-guest',
  name: 'Invité',
  email: 'invite@designcollab.app',
  picture: null,
};
const MAX_DATA_BYTES = 2_000_000;
const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;
const MEMBER_COLORS = ['#0F1E33', '#1F5EA8', '#3E6E9E', '#4B7BB5', '#5A7C3A', '#2C4A6E'];
const MEMBER_ROLE_LABEL = { owner: 'Administrateur', member: "Membre de l'équipe" };

let auth;
let schemaReady;

const JSON_HEADERS = {
  'content-type': 'application/json; charset=utf-8',
  'cache-control': 'private, no-store',
};

function json(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: JSON_HEADERS });
}

function ensureSchema(env) {
  if (!schemaReady) {
    schemaReady = (async () => {
      await env.DB.batch([
      env.DB.prepare(
        `CREATE TABLE IF NOT EXISTS workspace (
           id TEXT PRIMARY KEY,
           data TEXT NOT NULL,
           rev INTEGER NOT NULL,
           updated_at TEXT NOT NULL
         )`,
      ),
      env.DB.prepare(
        `CREATE TABLE IF NOT EXISTS membership (
           user_sub TEXT PRIMARY KEY,
           email TEXT,
           name TEXT,
           picture TEXT,
           role TEXT NOT NULL,
           status TEXT NOT NULL DEFAULT 'pending',
           created_at TEXT NOT NULL,
           last_seen_at TEXT NOT NULL
         )`,
      ),
      env.DB.prepare(
        `CREATE TABLE IF NOT EXISTS uploads (
           id TEXT PRIMARY KEY,
           object_key TEXT NOT NULL,
           name TEXT NOT NULL,
           content_type TEXT,
           size INTEGER NOT NULL,
           uploaded_by TEXT NOT NULL,
           project_id TEXT,
           uploaded_at TEXT NOT NULL
         )`,
      ),
      ]);
      // Databases created before approval existed keep their members active.
      try {
        await env.DB.prepare(
          "ALTER TABLE membership ADD COLUMN status TEXT NOT NULL DEFAULT 'active'",
        ).run();
      } catch {
        /* column already present */
      }
    })().catch((error) => {
      schemaReady = undefined;
      throw error;
    });
  }
  return schemaReady;
}

function isWorkspaceData(value) {
  return (
    !!value &&
    typeof value === 'object' &&
    Array.isArray(value.members) &&
    Array.isArray(value.clients) &&
    Array.isArray(value.projects) &&
    Array.isArray(value.tasks) &&
    Array.isArray(value.files) &&
    Array.isArray(value.comments) &&
    Array.isArray(value.activity) &&
    !!value.preferences
  );
}

// Passwords from the old local demo mode never belong in shared storage.
function sanitize(data) {
  const clone = { ...data };
  delete clone.accounts;
  return clone;
}

function memberIdFor(sub) {
  return `u:${sub}`;
}

function colorFor(sub) {
  let hash = 0;
  for (let index = 0; index < sub.length; index += 1) {
    hash = (hash * 31 + sub.charCodeAt(index)) % 100000;
  }
  return MEMBER_COLORS[hash % MEMBER_COLORS.length];
}

function displayName(user) {
  const name = (user.name ?? '').trim();
  if (name) return name;
  const email = (user.email ?? '').trim();
  if (email) return email.split('@')[0];
  return 'Membre';
}

async function getMembership(env, user) {
  const now = new Date().toISOString();
  const existing = await env.DB.prepare('SELECT * FROM membership WHERE user_sub = ?')
    .bind(user.sub)
    .first();
  if (existing) {
    // The studio is open: accounts parked in the old approval queue are
    // promoted the next time they sign in. An explicit revoke still holds.
    const status = existing.status === 'revoked' ? 'revoked' : 'active';
    await env.DB.prepare(
      'UPDATE membership SET email = ?, name = ?, picture = ?, last_seen_at = ?, status = ? WHERE user_sub = ?',
    )
      .bind(user.email ?? existing.email ?? null, user.name ?? existing.name ?? null, user.picture ?? existing.picture ?? null, now, status, user.sub)
      .run();
    return {
      ...existing,
      email: user.email ?? existing.email,
      name: user.name ?? existing.name,
      status,
    };
  }
  const total = await env.DB.prepare('SELECT COUNT(*) AS total FROM membership').first();
  const firstAccount = Number(total?.total ?? 0) === 0;
  const role = firstAccount ? 'owner' : 'member';
  // The studio is open: any signed-in account gets straight in.
  const status = 'active';
  await env.DB.prepare(
    'INSERT INTO membership (user_sub, email, name, picture, role, status, created_at, last_seen_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
  )
    .bind(
      user.sub,
      user.email ?? null,
      user.name ?? null,
      user.picture ?? null,
      role,
      status,
      now,
      now,
    )
    .run();
  return {
    user_sub: user.sub,
    email: user.email ?? null,
    name: user.name ?? null,
    picture: user.picture ?? null,
    role,
    status,
    created_at: now,
    last_seen_at: now,
  };
}

// Adds the signed-in visitor to the studio roster the first time they appear.
function syncMember(data, user, role) {
  const id = memberIdFor(user.sub);
  const members = Array.isArray(data.members) ? data.members.slice() : [];
  const index = members.findIndex((item) => item.id === id);
  if (index !== -1) return data;
  members.push({
    id,
    name: displayName(user),
    role: MEMBER_ROLE_LABEL[role] ?? MEMBER_ROLE_LABEL.member,
    email: user.email ?? '',
    color: colorFor(user.sub),
  });
  return { ...data, members };
}

async function readWorkspace(env) {
  return env.DB.prepare('SELECT data, rev FROM workspace WHERE id = ?').bind(STUDIO_ID).first();
}

async function handleBootstrap(request, env, user) {
  await ensureSchema(env);
  const membership = await getMembership(env, user);

  if (membership.status !== 'active') {
    return json({
      pending: true,
      user: {
        sub: user.sub,
        name: user.name ?? null,
        email: user.email ?? null,
        picture: user.picture ?? null,
      },
      membership: { role: membership.role, status: membership.status },
      storage: storageMode(env),
      rev: 0,
      data: null,
    });
  }

  const row = await readWorkspace(env);

  if (!row) {
    const member = syncMember(
      { members: [], clients: [], projects: [], tasks: [], files: [], comments: [], activity: [], preferences: { density: 'confort', notifications: true } },
      user,
      membership.role,
    );
    return json({
      user: { sub: user.sub, name: user.name ?? null, email: user.email ?? null, picture: user.picture ?? null },
      membership: { role: membership.role, label: MEMBER_ROLE_LABEL[membership.role] ?? MEMBER_ROLE_LABEL.member },
      member: member.members[0],
      storage: storageMode(env),
      rev: 0,
      data: null,
    });
  }

  const parsed = JSON.parse(row.data);
  const withMember = syncMember(parsed, user, membership.role);
  let rev = row.rev;
  if (withMember !== parsed) {
    const now = new Date().toISOString();
    rev = row.rev + 1;
    await env.DB.prepare('UPDATE workspace SET data = ?, rev = ?, updated_at = ? WHERE id = ?')
      .bind(JSON.stringify(withMember), rev, now, STUDIO_ID)
      .run();
  }

  return json({
    user: { sub: user.sub, name: user.name ?? null, email: user.email ?? null, picture: user.picture ?? null },
    membership: { role: membership.role, label: MEMBER_ROLE_LABEL[membership.role] ?? MEMBER_ROLE_LABEL.member },
    member: withMember.members.find((item) => item.id === memberIdFor(user.sub)),
    storage: storageMode(env),
    rev,
    data: sanitize(withMember),
  });
}

async function handleSaveWorkspace(request, env, user) {
  await ensureSchema(env);
  if (!isSameOriginRequest(request, env.APP_ORIGIN)) {
    return json({ error: 'Origine non autorisée.' }, 403);
  }
  const membership = await getMembership(env, user);
  if (membership.role === 'viewer') {
    return json({ error: 'Accès en lecture seule.' }, 403);
  }

  const raw = await request.text();
  if (raw.length > MAX_DATA_BYTES) {
    return json({ error: 'Espace de travail trop volumineux.' }, 413);
  }
  let body;
  try {
    body = JSON.parse(raw);
  } catch {
    return json({ error: 'Requête illisible.' }, 400);
  }
  if (!isWorkspaceData(body?.data)) {
    return json({ error: 'Données invalides.' }, 400);
  }

  const payload = JSON.stringify(sanitize(body.data));
  const expectedRev = Number(body.rev ?? 0);
  const now = new Date().toISOString();

  if (expectedRev === 0) {
    const inserted = await env.DB.prepare(
      'INSERT INTO workspace (id, data, rev, updated_at) VALUES (?, ?, 1, ?) ON CONFLICT(id) DO NOTHING',
    )
      .bind(STUDIO_ID, payload, now)
      .run();
    if (Number(inserted.meta?.changes ?? 0) === 0) {
      const current = await readWorkspace(env);
      return json({ error: 'Conflit de version.', rev: current?.rev ?? 0 }, 409);
    }
    return json({ rev: 1 });
  }

  const updated = await env.DB.prepare(
    'UPDATE workspace SET data = ?, rev = rev + 1, updated_at = ? WHERE id = ? AND rev = ?',
  )
    .bind(payload, now, STUDIO_ID, expectedRev)
    .run();
  if (Number(updated.meta?.changes ?? 0) === 0) {
    const current = await readWorkspace(env);
    return json({ error: 'Conflit de version.', rev: current?.rev ?? 0 }, 409);
  }
  return json({ rev: expectedRev + 1 });
}

// --- File storage ---------------------------------------------------------
// Files live in the FILES binding, or in an external R2 bucket once the R2_*
// values are configured (see storage.js). Both share the same uploads table.

function safeObjectName(name) {
  return name.replace(/[^\w.\-\u00C0-\u017F ]+/g, '_').slice(-160) || 'fichier';
}

async function deleteStoredObject(env, key) {
  if (storageMode(env) === 'external') {
    await deleteObject(env, key);
    return;
  }
  await env.FILES.delete(key);
}

// Both bucket endpoints and the presigned flow depend on the R2_* variables.
function externalStorageRequired(env) {
  if (storageMode(env) === 'external') return null;
  return json({ error: 'Stockage externe non configuré.' }, 409);
}

async function handlePresignUpload(request, env, user) {
  await ensureSchema(env);
  const missing = externalStorageRequired(env);
  if (missing) return missing;
  if (!isSameOriginRequest(request, env.APP_ORIGIN)) {
    return json({ error: 'Origine non autorisée.' }, 403);
  }
  const membership = await getMembership(env, user);
  if (membership.role === 'viewer') {
    return json({ error: 'Accès en lecture seule.' }, 403);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'Requête illisible.' }, 400);
  }
  const name = typeof body?.name === 'string' ? body.name.trim() : '';
  const size = Number(body?.size ?? 0);
  if (!name) return json({ error: 'Nom de fichier manquant.' }, 400);
  if (!Number.isFinite(size) || size <= 0) {
    return json({ error: 'Taille de fichier invalide.' }, 400);
  }
  if (size > MAX_UPLOAD_BYTES) {
    return json({ error: 'Fichier trop volumineux (25 Mo maximum).' }, 413);
  }

  const id = crypto.randomUUID();
  const objectKey = `uploads/${id}/${safeObjectName(name)}`;
  return json({
    id,
    objectKey,
    method: 'PUT',
    expiresIn: UPLOAD_URL_TTL,
    uploadUrl: await uploadUrl(env, objectKey),
  });
}

async function handleCompleteUpload(request, env, user) {
  await ensureSchema(env);
  const missing = externalStorageRequired(env);
  if (missing) return missing;
  if (!isSameOriginRequest(request, env.APP_ORIGIN)) {
    return json({ error: 'Origine non autorisée.' }, 403);
  }
  const membership = await getMembership(env, user);
  if (membership.role === 'viewer') {
    return json({ error: 'Accès en lecture seule.' }, 403);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'Requête illisible.' }, 400);
  }
  const id = typeof body?.id === 'string' ? body.id : '';
  const objectKey = typeof body?.objectKey === 'string' ? body.objectKey : '';
  const name = typeof body?.name === 'string' ? body.name.trim() : '';
  // The key must be the one this Worker handed out for that id.
  const keyMatches =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id) &&
    objectKey.startsWith(`uploads/${id}/`);
  if (!keyMatches || !name) {
    return json({ error: 'Téléversement inconnu.' }, 400);
  }

  // Retrying a confirmation must not create a second record.
  const existing = await env.DB.prepare('SELECT * FROM uploads WHERE id = ?').bind(id).first();
  if (existing) {
    return json({
      id,
      objectKey: existing.object_key,
      name: existing.name,
      size: existing.size,
      contentType: existing.content_type,
    });
  }

  const object = await headObject(env, objectKey);
  if (!object) return json({ error: 'Fichier absent du stockage.' }, 404);
  if (object.size > MAX_UPLOAD_BYTES) {
    await deleteObject(env, objectKey);
    return json({ error: 'Fichier trop volumineux (25 Mo maximum).' }, 413);
  }

  const contentType =
    object.contentType ||
    (typeof body?.contentType === 'string' && body.contentType.trim()) ||
    'application/octet-stream';
  const projectId = String(body?.projectId ?? '') || null;
  await env.DB.prepare(
    'INSERT INTO uploads (id, object_key, name, content_type, size, uploaded_by, project_id, uploaded_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
  )
    .bind(id, objectKey, name, contentType, object.size, user.sub, projectId, new Date().toISOString())
    .run();

  return json({ id, objectKey, name, size: object.size, contentType });
}

async function handleUpload(request, env, user) {
  await ensureSchema(env);
  if (!isSameOriginRequest(request, env.APP_ORIGIN)) {
    return json({ error: 'Origine non autorisée.' }, 403);
  }
  const form = await request.formData();
  const file = form.get('file');
  if (!(file instanceof File)) {
    return json({ error: 'Aucun fichier reçu.' }, 400);
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return json({ error: 'Fichier trop volumineux (25 Mo maximum).' }, 413);
  }

  const id = crypto.randomUUID();
  const objectKey = `uploads/${id}/${safeObjectName(file.name)}`;
  const contentType = file.type || 'application/octet-stream';
  await env.FILES.put(objectKey, file.stream(), {
    httpMetadata: { contentType, contentDisposition: `inline; filename*=UTF-8''${encodeURIComponent(file.name)}` },
  });

  const projectId = String(form.get('projectId') ?? '') || null;
  await env.DB.prepare(
    'INSERT INTO uploads (id, object_key, name, content_type, size, uploaded_by, project_id, uploaded_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
  )
    .bind(id, objectKey, file.name, contentType, file.size, user.sub, projectId, new Date().toISOString())
    .run();

  return json({ id, objectKey, name: file.name, size: file.size, contentType });
}

async function handleDownload(request, env, user, id) {
  await ensureSchema(env);
  const row = await env.DB.prepare('SELECT * FROM uploads WHERE id = ?').bind(id).first();
  if (!row) return json({ error: 'Fichier introuvable.' }, 404);
  // External bucket: hand out a presigned URL so R2 serves the bytes itself.
  if (storageMode(env) === 'external') {
    return new Response(null, {
      status: 302,
      headers: {
        location: await downloadUrl(env, row),
        'cache-control': 'private, max-age=300',
      },
    });
  }
  const object = await env.FILES.get(row.object_key);
  if (!object) return json({ error: 'Fichier introuvable.' }, 404);
  const headers = new Headers();
  headers.set('content-type', row.content_type || 'application/octet-stream');
  headers.set('content-disposition', `inline; filename*=UTF-8''${encodeURIComponent(row.name)}`);
  headers.set('cache-control', 'private, max-age=300');
  headers.set('etag', object.httpEtag);
  return new Response(object.body, { headers });
}

async function handleDeleteFile(request, env, user, id) {
  await ensureSchema(env);
  if (!isSameOriginRequest(request, env.APP_ORIGIN)) {
    return json({ error: 'Origine non autorisée.' }, 403);
  }
  const membership = await getMembership(env, user);
  if (membership.role === 'viewer') {
    return json({ error: 'Accès en lecture seule.' }, 403);
  }

  // The stored object and its upload row go first; the workspace record follows.
  const row = await env.DB.prepare('SELECT * FROM uploads WHERE id = ?').bind(id).first();
  if (row) {
    await deleteStoredObject(env, row.object_key);
    await env.DB.prepare('DELETE FROM uploads WHERE id = ?').bind(id).run();
  }

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const current = await readWorkspace(env);
    if (!current) {
      return json({ ok: true, removed: 0, objectDeleted: Boolean(row), rev: 0 });
    }
    const data = JSON.parse(current.data);
    const files = Array.isArray(data.files) ? data.files : [];
    const doomed = files.filter((item) => item.remoteId === id || item.id === id);
    if (doomed.length === 0) {
      return json({
        ok: true,
        removed: 0,
        objectDeleted: Boolean(row),
        rev: current.rev,
      });
    }

    const doomedIds = new Set(doomed.map((item) => item.id));
    data.files = files.filter((item) => !doomedIds.has(item.id));
    if (Array.isArray(data.comments)) {
      data.comments = data.comments.filter(
        (item) => !(item.targetType === 'file' && doomedIds.has(item.targetId)),
      );
    }

    const updated = await env.DB.prepare(
      'UPDATE workspace SET data = ?, rev = rev + 1, updated_at = ? WHERE id = ? AND rev = ?',
    )
      .bind(JSON.stringify(data), new Date().toISOString(), STUDIO_ID, current.rev)
      .run();
    if (Number(updated.meta?.changes ?? 0) > 0) {
      return json({
        ok: true,
        removed: doomed.length,
        objectDeleted: Boolean(row),
        rev: current.rev + 1,
      });
    }
  }

  const current = await readWorkspace(env);
  return json({ error: 'Conflit de version.', rev: current?.rev ?? 0 }, 409);
}

async function handleMembers(env, user) {
  const membership = await getMembership(env, user);
  if (membership.role !== 'owner' || membership.status !== 'active') {
    return json({ error: 'Réservé à l’administrateur.' }, 403);
  }
  const rows = await env.DB.prepare(
    'SELECT user_sub, name, email, role, status, created_at, last_seen_at FROM membership ORDER BY status ASC, created_at ASC',
  ).all();
  return json({ members: rows.results ?? [] });
}

async function handleMemberAction(request, env, user) {
  if (!isSameOriginRequest(request, env.APP_ORIGIN)) {
    return json({ error: 'Origine non autorisée.' }, 403);
  }
  const membership = await getMembership(env, user);
  if (membership.role !== 'owner' || membership.status !== 'active') {
    return json({ error: 'Réservé à l’administrateur.' }, 403);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'Requête illisible.' }, 400);
  }
  const sub = String(body?.sub ?? '');
  const requested = String(body?.action ?? '');
  const action = ['approve', 'revoke', 'promote', 'demote'].includes(requested)
    ? requested
    : 'approve';
  if (!sub) return json({ error: 'Compte manquant.' }, 400);
  if (sub === user.sub) {
    return json({ error: 'Vous ne pouvez pas modifier votre propre accès.' }, 400);
  }

  const target = await env.DB.prepare('SELECT * FROM membership WHERE user_sub = ?')
    .bind(sub)
    .first();
  if (!target) return json({ error: 'Compte introuvable.' }, 404);

  // Handing administration over: promote an approved member, or step an
  // administrator back down to a regular member.
  if (action === 'promote') {
    if (target.status !== 'active') {
      return json({ error: 'Seul un membre approuvé peut devenir administrateur.' }, 400);
    }
    await env.DB.prepare("UPDATE membership SET role = 'owner' WHERE user_sub = ?")
      .bind(sub)
      .run();
    return json({ ok: true, sub, role: 'owner' });
  }

  if (action === 'demote') {
    if (target.role !== 'owner') {
      return json({ error: 'Ce compte n’est pas administrateur.' }, 400);
    }
    await env.DB.prepare("UPDATE membership SET role = 'member' WHERE user_sub = ?")
      .bind(sub)
      .run();
    return json({ ok: true, sub, role: 'member' });
  }

  if (target.role === 'owner') {
    return json({ error: 'Retirez d’abord l’administration de ce compte.' }, 400);
  }

  const status = action === 'approve' ? 'active' : 'revoked';
  await env.DB.prepare('UPDATE membership SET status = ? WHERE user_sub = ?')
    .bind(status, sub)
    .run();

  // A revoked account disappears from the studio roster.
  if (status !== 'active') {
    const row = await readWorkspace(env);
    if (row) {
      const data = JSON.parse(row.data);
      const memberKey = memberIdFor(sub);
      if (Array.isArray(data.members) && data.members.some((item) => item.id === memberKey)) {
        data.members = data.members.filter((item) => item.id !== memberKey);
        await env.DB.prepare(
          'UPDATE workspace SET data = ?, rev = rev + 1, updated_at = ? WHERE id = ? AND rev = ?',
        )
          .bind(JSON.stringify(data), new Date().toISOString(), STUDIO_ID, row.rev)
          .run();
      }
    }
  }

  return json({ ok: true, sub, status });
}

async function handleExport(env, user) {
  await ensureSchema(env);
  const row = await readWorkspace(env);
  const headers = {
    'content-type': 'application/json; charset=utf-8',
    'content-disposition': `attachment; filename="designcollab-${new Date().toISOString().slice(0, 10)}.json"`,
    'cache-control': 'private, no-store',
  };
  return new Response(row?.data ?? '{}', { headers });
}

// ---------- Assistant IA : documents → projets et tâches ----------

const AI_MAX_CHARS = 24000;
const AI_DEFAULT_BASE = 'https://api.z.ai/api/paas/v4';
const AI_DEFAULT_MODEL = 'glm-4-flash';

const AI_SYSTEM_PROMPT = `Tu es l'assistant de planification d'un studio de création.
À partir de documents (présentation, document Word, classeur Excel) et d'une consigne, tu proposes des projets et des tâches.
Réponds UNIQUEMENT par un objet JSON valide, sans texte autour, de cette forme :
{"projects":[{"name":"...","description":"...","client":"nom du client ou null","deadline":"AAAA-MM-JJ ou null"}],"tasks":[{"title":"...","description":"...","project":"nom du projet","assignee":"nom du membre ou null","dueDate":"AAAA-MM-JJ ou null","priority":"haute|moyenne|basse"}]}
Règles :
- Chaque demande d'un collaborateur ou d'un client décrite dans les documents devient un projet, avec les tâches nécessaires pour la traiter.
- Rattaché chaque tâche à un projet existant ou à un projet que tu proposes.
- N'assigne une tâche qu'à un membre figurant dans l'équipe fournie ; sinon mets null.
- Les dates sont au format AAAA-MM-JJ, jamais dans le passé et jamais à plus de 180 jours.
- Un intitulé de tâche est une action concrète, courte (moins de 90 caractères).
- Pas de doublons, 12 projets et 40 tâches au maximum.`;

function clipText(value, max) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

function isoDate(value) {
  const text = typeof value === 'string' ? value.trim() : '';
  return /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : null;
}

async function handleAiPlan(request, env) {
  if (!isSameOriginRequest(request, env.APP_ORIGIN)) {
    return json({ error: 'Origine non autorisée.' }, 403);
  }

  const key = String(env.ZAI_API_KEY ?? '').trim();
  if (!key) {
    return json(
      { error: 'Assistant IA non configuré : ajoutez ZAI_API_KEY dans les secrets du site.' },
      503,
    );
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'Requête illisible.' }, 400);
  }

  const documents = Array.isArray(body?.documents) ? body.documents.slice(0, 6) : [];
  const instruction = clipText(body?.instruction, 1000);
  const today = isoDate(body?.today) ?? new Date().toISOString().slice(0, 10);
  const members = Array.isArray(body?.members) ? body.members.slice(0, 40) : [];
  const existingProjects = Array.isArray(body?.projects) ? body.projects.slice(0, 60) : [];
  const clientNames = Array.isArray(body?.clients) ? body.clients.slice(0, 60) : [];

  let budget = AI_MAX_CHARS;
  const blocks = [];
  for (const document of documents) {
    if (budget <= 0) break;
    const text = clipText(document?.text, budget);
    if (!text) continue;
    budget -= text.length;
    blocks.push(`### ${clipText(document?.name, 120) || 'Document'}\n${text}`);
  }
  if (blocks.length === 0) {
    return json({ error: 'Les documents ne contiennent pas de texte exploitable.' }, 400);
  }

  const roster =
    members
      .map((member) => {
        const name = clipText(member?.name, 80);
        if (!name) return null;
        const role = clipText(member?.role, 60);
        return `- ${name}${role ? ` (${role})` : ''}`;
      })
      .filter(Boolean)
      .join('\n') || '- (aucun membre pour le moment)';

  const projectList =
    existingProjects
      .map((name) => clipText(name, 120))
      .filter(Boolean)
      .map((name) => `- ${name}`)
      .join('\n') || '- (aucun projet existant)';

  const clientList =
    clientNames.map((name) => clipText(name, 120)).filter(Boolean).join(', ') ||
    '(aucun client enregistré)';

  const userPrompt = [
    `Date du jour : ${today}.`,
    `Équipe :\n${roster}`,
    `Projets existants :\n${projectList}`,
    `Clients enregistrés : ${clientList}`,
    instruction ? `Consigne du studio : ${instruction}` : 'Aucune consigne supplémentaire.',
    'Documents :',
    blocks.join('\n\n'),
  ].join('\n\n');

  const base = String(env.ZAI_API_BASE ?? AI_DEFAULT_BASE).replace(/\/+$/, '');
  const model = String(env.ZAI_MODEL ?? AI_DEFAULT_MODEL).trim() || AI_DEFAULT_MODEL;

  let response;
  try {
    response = await fetch(`${base}/chat/completions`, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${key}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        model,
        temperature: 0.2,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: AI_SYSTEM_PROMPT },
          { role: 'user', content: userPrompt },
        ],
      }),
      signal: AbortSignal.timeout(45000),
    });
  } catch (error) {
    console.error('AI request failed', error);
    return json({ error: 'L’assistant est injoignable pour le moment.' }, 502);
  }

  if (!response.ok) {
    console.error('AI provider error', response.status, await response.text().catch(() => ''));
    return json({ error: 'Le fournisseur IA a refusé la demande.' }, 502);
  }

  const payload = await response.json().catch(() => null);
  const content = payload?.choices?.[0]?.message?.content;
  if (typeof content !== 'string') {
    return json({ error: 'Réponse IA illisible.' }, 502);
  }

  const stripped = content.trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  let plan;
  try {
    plan = JSON.parse(stripped);
  } catch {
    return json({ error: 'Réponse IA illisible.' }, 502);
  }

  const priorities = new Set(['haute', 'moyenne', 'basse']);
  const projects = (Array.isArray(plan?.projects) ? plan.projects : [])
    .slice(0, 12)
    .map((project) => ({
      name: clipText(project?.name, 120),
      description: clipText(project?.description, 600),
      client: clipText(project?.client, 120) || null,
      deadline: isoDate(project?.deadline),
    }))
    .filter((project) => project.name);

  const tasks = (Array.isArray(plan?.tasks) ? plan.tasks : [])
    .slice(0, 40)
    .map((task) => ({
      title: clipText(task?.title, 160),
      description: clipText(task?.description, 600),
      project: clipText(task?.project, 120) || null,
      assignee: clipText(task?.assignee, 120) || null,
      dueDate: isoDate(task?.dueDate),
      priority: priorities.has(task?.priority) ? task.priority : 'moyenne',
    }))
    .filter((task) => task.title);

  return json({ model, projects, tasks });
}

function createHandler(instance) {
  const appHandler = instance.wrap(async (request, env) => {
    const url = new URL(request.url);

    if (url.pathname.startsWith('/api/')) {
      const user =
        (await readSessionUser(request, env)) ??
        (await instance.getUser(request)) ??
        DEMO_USER;
      if (!user) return json({ error: 'Connexion requise.' }, 401);

      try {
        if (url.pathname === '/api/bootstrap' && request.method === 'GET') {
          return await handleBootstrap(request, env, user);
        }
        if (url.pathname === '/api/health') {
          return json({ ok: true });
        }

        // Blocked accounts read nothing and write nothing.
        const membership = await getMembership(env, user);
        if (membership.status !== 'active') {
          return json({ error: 'Compte en attente d’approbation.' }, 403);
        }

        if (url.pathname === '/api/ai/plan' && request.method === 'POST') {
          return await handleAiPlan(request, env);
        }
        if (url.pathname === '/api/members' && request.method === 'GET') {
          return await handleMembers(env, user);
        }
        if (url.pathname === '/api/members/action' && request.method === 'POST') {
          return await handleMemberAction(request, env, user);
        }
        if (url.pathname === '/api/workspace' && request.method === 'PUT') {
          return await handleSaveWorkspace(request, env, user);
        }
        if (url.pathname === '/api/files' && request.method === 'POST') {
          return await handleUpload(request, env, user);
        }
        if (url.pathname === '/api/files/presign' && request.method === 'POST') {
          return await handlePresignUpload(request, env, user);
        }
        if (url.pathname === '/api/files/complete' && request.method === 'POST') {
          return await handleCompleteUpload(request, env, user);
        }
        if (url.pathname.startsWith('/api/files/') && request.method === 'GET') {
          return await handleDownload(request, env, user, url.pathname.slice('/api/files/'.length));
        }
        if (url.pathname.startsWith('/api/files/') && request.method === 'DELETE') {
          return await handleDeleteFile(
            request,
            env,
            user,
            url.pathname.slice('/api/files/'.length),
          );
        }
        if (url.pathname === '/api/export' && request.method === 'GET') {
          return await handleExport(env, user);
        }
        return json({ error: 'Route inconnue.' }, 404);
      } catch (error) {
        console.error('API error', url.pathname, error);
        return json({ error: 'Erreur serveur.' }, 500);
      }
    }

    const asset = await env.ASSETS.fetch(request);
    if (asset.status === 404 && request.method === 'GET' && !/\.[a-z0-9]+$/i.test(url.pathname)) {
      const indexUrl = new URL('/index.html', url);
      return env.ASSETS.fetch(new Request(indexUrl, request));
    }
    return asset;
  });

  return async (request, env) => {
    const url = new URL(request.url);
    // Google sign-in lives beside the app, ahead of the Freebuff wrapper.
    if (GOOGLE_ROUTES.has(url.pathname)) {
      return handleGoogleRoutes(request, env, url);
    }
    return appHandler(request, env);
  };
}

function setup(env) {
  if (!auth) {
    auth = createFreebuffAuth({
      clientId: env.FREEBUFF_CLIENT_ID,
      issuer: env.FREEBUFF_ISSUER,
      baseUrl: env.APP_ORIGIN,
      allowInsecureLocalhost: /^http:\/\/(127\.0\.0\.1|localhost|\[::1\])(:\d+)?$/.test(env.APP_ORIGIN),
    });
  }
  return createHandler(auth);
}

export default {
  fetch(request, env) {
    return setup(env)(request, env);
  },
};
