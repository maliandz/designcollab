// Email + password accounts for DesignCollab.
//
// Passwords are never stored in the workspace JSON: each account keeps a
// PBKDF2-SHA256 derivation (120 000 iterations) in its own D1 table. The
// session cookie is the same signed cookie Google sign-in issues.

// The Sites runtime rejects PBKDF2 above 100 000 iterations.
const ITERATIONS = 100_000;
const KEY_LENGTH = 32;
const MIN_PASSWORD = 8;

export const STUDIO_ROLES = new Set([
  'directeur',
  'responsable_hub',
  'chef_projet',
  'charge_accompagnement',
  'graphiste',
  'charge_com',
  'videaste',
]);

const encoder = new TextEncoder();
let tableReady;

export function ensureAccountsSchema(env) {
  if (!tableReady) {
    tableReady = env.DB.prepare(
      `CREATE TABLE IF NOT EXISTS studio_credentials (
         email TEXT PRIMARY KEY,
         user_sub TEXT NOT NULL UNIQUE,
         name TEXT NOT NULL,
         salt TEXT NOT NULL,
         hash TEXT NOT NULL,
         role TEXT NOT NULL,
         created_at TEXT NOT NULL
       )`,
    )
      .run()
      .catch((error) => {
        tableReady = undefined;
        throw error;
      });
  }
  return tableReady;
}

function toBase64(bytes) {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function fromBase64(value) {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

function normaliseEmail(value) {
  return String(value ?? '').trim().toLowerCase();
}

function randomSalt() {
  return toBase64(crypto.getRandomValues(new Uint8Array(16)));
}

async function derive(password, salt) {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: fromBase64(salt), iterations: ITERATIONS, hash: 'SHA-256' },
    key,
    KEY_LENGTH * 8,
  );
  return toBase64(new Uint8Array(bits));
}

function equalText(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let index = 0; index < a.length; index += 1) {
    diff |= a.charCodeAt(index) ^ b.charCodeAt(index);
  }
  return diff === 0;
}

function publicUser(row) {
  return {
    sub: row.user_sub,
    name: row.name,
    email: row.email,
    picture: null,
    provider: 'password',
  };
}

export async function registerAccount(env, input) {
  await ensureAccountsSchema(env);

  const name = String(input?.name ?? '').trim();
  const email = normaliseEmail(input?.email);
  const password = String(input?.password ?? '');
  const role = STUDIO_ROLES.has(String(input?.role)) ? String(input.role) : '';

  if (name.length < 2) {
    return { error: 'Indiquez votre nom complet.', status: 400 };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    return { error: 'Cette adresse e-mail n’est pas valide.', status: 400 };
  }
  if (password.length < MIN_PASSWORD) {
    return { error: `Le mot de passe doit contenir au moins ${MIN_PASSWORD} caractères.`, status: 400 };
  }
  if (!role) {
    return { error: 'Choisissez un rôle dans l’entreprise.', status: 400 };
  }

  const existing = await env.DB.prepare('SELECT email FROM studio_credentials WHERE email = ?')
    .bind(email)
    .first();
  if (existing) {
    return { error: 'Un compte existe déjà avec cette adresse.', status: 409 };
  }

  const salt = randomSalt();
  const hash = await derive(password, salt);
  const sub = `local:${crypto.randomUUID()}`;
  const now = new Date().toISOString();

  await env.DB.prepare(
    'INSERT INTO studio_credentials (email, user_sub, name, salt, hash, role, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
  )
    .bind(email, sub, name, salt, hash, role, now)
    .run();

  return {
    ok: true,
    user: { sub, name, email, picture: null, provider: 'password' },
    role,
    createdAt: now,
  };
}

export async function verifyAccount(env, input) {
  await ensureAccountsSchema(env);
  const email = normaliseEmail(input?.email);
  const password = String(input?.password ?? '');
  if (!email || !password) {
    return { error: 'Renseignez votre adresse et votre mot de passe.', status: 400 };
  }

  const row = await env.DB.prepare('SELECT * FROM studio_credentials WHERE email = ?').bind(email).first();
  if (!row) {
    return { error: 'Adresse ou mot de passe incorrect.', status: 401 };
  }
  const hash = await derive(password, row.salt);
  if (!equalText(hash, row.hash)) {
    return { error: 'Adresse ou mot de passe incorrect.', status: 401 };
  }
  return { ok: true, user: publicUser(row), role: row.role };
}

/** Changes the sign-in address of a password account. */
export async function updateAccountEmail(env, sub, input) {
  await ensureAccountsSchema(env);
  const email = normaliseEmail(input?.email);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    return { error: 'Cette adresse e-mail n’est pas valide.', status: 400 };
  }

  const row = await env.DB.prepare('SELECT email FROM studio_credentials WHERE user_sub = ?')
    .bind(sub)
    .first();
  if (!row) {
    return {
      error: 'Cette connexion n’a pas de mot de passe : l’adresse est gérée par Google ou par la démo.',
      status: 400,
    };
  }
  if (row.email === email) return { ok: true, email };

  const clash = await env.DB.prepare('SELECT email FROM studio_credentials WHERE email = ?')
    .bind(email)
    .first();
  if (clash) return { error: 'Un compte existe déjà avec cette adresse.', status: 409 };

  // The studio roster holds addresses too: the demo and Google accounts have no
  // password row, so the credentials table alone does not catch every duplicate.
  const inStudio = await env.DB.prepare(
    'SELECT user_sub FROM membership WHERE lower(email) = ? AND user_sub <> ?',
  )
    .bind(email, sub)
    .first();
  if (inStudio) {
    return { error: 'Un membre du studio utilise déjà cette adresse.', status: 409 };
  }

  await env.DB.prepare('UPDATE studio_credentials SET email = ? WHERE user_sub = ?')
    .bind(email, sub)
    .run();
  return { ok: true, email };
}

/** Replaces the password of a password account after checking the old one. */
export async function changeAccountPassword(env, sub, input) {
  await ensureAccountsSchema(env);
  const current = String(input?.currentPassword ?? '');
  const next = String(input?.newPassword ?? '');

  if (next.length < MIN_PASSWORD) {
    return { error: `Le mot de passe doit contenir au moins ${MIN_PASSWORD} caractères.`, status: 400 };
  }

  const row = await env.DB.prepare('SELECT salt, hash FROM studio_credentials WHERE user_sub = ?')
    .bind(sub)
    .first();
  if (!row) {
    return {
      error: 'Cette connexion n’a pas de mot de passe : le compte est géré par Google ou par la démo.',
      status: 400,
    };
  }

  const currentHash = await derive(current, row.salt);
  if (!equalText(currentHash, row.hash)) {
    return { error: 'Mot de passe actuel incorrect.', status: 401 };
  }

  const salt = randomSalt();
  const hash = await derive(next, salt);
  await env.DB.prepare('UPDATE studio_credentials SET salt = ?, hash = ? WHERE user_sub = ?')
    .bind(salt, hash, sub)
    .run();
  return { ok: true };
}
