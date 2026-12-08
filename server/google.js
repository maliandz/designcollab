// Google sign-in for DesignCollab.
//
// The board's own door: OpenID Connect authorization-code flow with PKCE,
// followed by a session cookie this Worker signs and verifies itself. Freebuff
// stays available as a secondary entry point, but nothing here depends on it.
//
// Required configuration (see README):
//   GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET  — Google Cloud OAuth client
//   SESSION_SECRET                          — random string used to sign cookies
//   APP_ORIGIN                              — canonical origin (injected on Sites)

const SESSION_COOKIE = 'dc_session';
const OAUTH_COOKIE = 'dc_oauth';
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30;
const OAUTH_TTL_SECONDS = 600;
const GOOGLE_AUTHORIZE_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const GOOGLE_ISSUERS = new Set(['accounts.google.com', 'https://accounts.google.com']);

const encoder = new TextEncoder();
const decoder = new TextDecoder();

const JSON_HEADERS = {
  'content-type': 'application/json; charset=utf-8',
  'cache-control': 'private, no-store',
};

function json(body, status = 200, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...JSON_HEADERS, ...headers },
  });
}

function nowSeconds() {
  return Math.floor(Date.now() / 1000);
}

function base64url(bytes) {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64url(value) {
  const normalised = value.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalised + '='.repeat((4 - (normalised.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function randomToken(bytes = 32) {
  return base64url(crypto.getRandomValues(new Uint8Array(bytes)));
}

function equalBytes(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a[i] ^ b[i];
  return diff === 0;
}

function readCookie(request, name) {
  const header = request.headers.get('cookie');
  if (!header) return null;
  for (const part of header.split(';')) {
    const index = part.indexOf('=');
    if (index === -1) continue;
    if (part.slice(0, index).trim() !== name) continue;
    return part.slice(index + 1).trim();
  }
  return null;
}

function cookie(name, value, { maxAge, secure }) {
  const parts = [`${name}=${value}`, 'Path=/', 'HttpOnly', 'SameSite=Lax'];
  if (typeof maxAge === 'number') parts.push(`Max-Age=${maxAge}`);
  if (secure) parts.push('Secure');
  return parts.join('; ');
}

function secureCookies(env) {
  return String(env.APP_ORIGIN ?? '').startsWith('https://');
}

/** Signed session cookie shared by every sign-in route of this Worker. */
export async function issueSessionCookie(env, user) {
  const session = await sign(env, {
    sub: user.sub,
    email: user.email ?? null,
    name: user.name ?? null,
    picture: user.picture ?? null,
    provider: user.provider ?? 'password',
    iat: nowSeconds(),
    exp: nowSeconds() + SESSION_TTL_SECONDS,
  });
  return cookie(SESSION_COOKIE, session, {
    maxAge: SESSION_TTL_SECONDS,
    secure: secureCookies(env),
  });
}

async function signingKey(env) {
  return crypto.subtle.importKey(
    'raw',
    encoder.encode(String(env.SESSION_SECRET)),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify'],
  );
}

async function sign(env, payload) {
  const body = base64url(encoder.encode(JSON.stringify(payload)));
  const signature = await crypto.subtle.sign(
    'HMAC',
    await signingKey(env),
    encoder.encode(body),
  );
  return `${body}.${base64url(new Uint8Array(signature))}`;
}

async function verify(env, token) {
  const parts = String(token).split('.');
  if (parts.length !== 2) return null;
  const [body, signature] = parts;
  let valid;
  try {
    valid = await crypto.subtle.verify(
      'HMAC',
      await signingKey(env),
      fromBase64url(signature),
      encoder.encode(body),
    );
  } catch {
    return null;
  }
  if (!valid) return null;
  try {
    return JSON.parse(decoder.decode(fromBase64url(body)));
  } catch {
    return null;
  }
}

function configured(env) {
  return Boolean(
    env?.GOOGLE_CLIENT_ID && env?.GOOGLE_CLIENT_SECRET && env?.SESSION_SECRET,
  );
}

export function googleReady(env) {
  return configured(env);
}

function redirectTo(env, path, extraHeaders = []) {
  const headers = new Headers({ location: new URL(path, env.APP_ORIGIN).toString() });
  headers.set('cache-control', 'no-store');
  for (const value of extraHeaders) headers.append('set-cookie', value);
  return new Response(null, { status: 303, headers });
}

function safeReturnTo(value) {
  const path = typeof value === 'string' ? value : '';
  if (!path.startsWith('/') || path.startsWith('//')) return '/';
  return path.slice(0, 512);
}

/** Identity from our own signed cookie; null when signed out or unconfigured. */
export async function readSessionUser(request, env) {
  if (!env?.SESSION_SECRET) return null;
  const token = readCookie(request, SESSION_COOKIE);
  if (!token) return null;
  const payload = await verify(env, token);
  if (!payload || typeof payload.sub !== 'string' || !payload.sub) return null;
  if (typeof payload.exp !== 'number' || payload.exp < nowSeconds()) return null;
  return {
    sub: payload.sub,
    email: typeof payload.email === 'string' ? payload.email : null,
    name: typeof payload.name === 'string' ? payload.name : null,
    picture: typeof payload.picture === 'string' ? payload.picture : null,
    provider: payload.provider ?? 'google',
  };
}

async function handleStart(request, env, url) {
  if (!configured(env)) {
    return redirectTo(env, '/?auth=unconfigured');
  }

  const state = randomToken(24);
  const verifier = randomToken(32);
  const challenge = base64url(
    new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(verifier))),
  );
  const returnTo = safeReturnTo(url.searchParams.get('returnTo'));

  const handshake = await sign(env, {
    s: state,
    v: verifier,
    r: returnTo,
    exp: nowSeconds() + OAUTH_TTL_SECONDS,
  });

  const authorize = new URL(GOOGLE_AUTHORIZE_URL);
  authorize.searchParams.set('client_id', env.GOOGLE_CLIENT_ID);
  authorize.searchParams.set('redirect_uri', `${env.APP_ORIGIN}/auth/google/callback`);
  authorize.searchParams.set('response_type', 'code');
  authorize.searchParams.set('scope', 'openid email profile');
  authorize.searchParams.set('state', state);
  authorize.searchParams.set('code_challenge', challenge);
  authorize.searchParams.set('code_challenge_method', 'S256');
  authorize.searchParams.set('prompt', 'select_account');

  const headers = new Headers({ location: authorize.toString() });
  headers.set('cache-control', 'no-store');
  headers.append(
    'set-cookie',
    cookie(OAUTH_COOKIE, handshake, {
      maxAge: OAUTH_TTL_SECONDS,
      secure: secureCookies(env),
    }),
  );
  return new Response(null, { status: 303, headers });
}

function decodeIdToken(idToken) {
  const parts = String(idToken ?? '').split('.');
  if (parts.length < 2) return null;
  try {
    return JSON.parse(decoder.decode(fromBase64url(parts[1])));
  } catch {
    return null;
  }
}

async function handleCallback(request, env, url) {
  if (!configured(env)) return redirectTo(env, '/?auth=unconfigured');

  const clearHandshake = cookie(OAUTH_COOKIE, '', { maxAge: 0, secure: secureCookies(env) });

  if (url.searchParams.get('error')) {
    return redirectTo(env, '/?auth=denied', [clearHandshake]);
  }

  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  if (!code || !state) return redirectTo(env, '/?auth=invalid', [clearHandshake]);

  const handshake = await verify(env, readCookie(request, OAUTH_COOKIE) ?? '');
  if (!handshake || typeof handshake.exp !== 'number' || handshake.exp < nowSeconds()) {
    return redirectTo(env, '/?auth=invalid', [clearHandshake]);
  }
  const expectedState = encoder.encode(String(handshake.s ?? ''));
  const givenState = encoder.encode(state);
  if (!equalBytes(expectedState, givenState)) {
    return redirectTo(env, '/?auth=invalid', [clearHandshake]);
  }

  const tokenResponse = await fetch(GOOGLE_TOKEN_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: env.GOOGLE_CLIENT_ID,
      client_secret: env.GOOGLE_CLIENT_SECRET,
      redirect_uri: `${env.APP_ORIGIN}/auth/google/callback`,
      grant_type: 'authorization_code',
      code_verifier: String(handshake.v ?? ''),
    }).toString(),
  });

  if (!tokenResponse.ok) {
    console.error('Google token exchange failed', tokenResponse.status);
    return redirectTo(env, '/?auth=failed', [clearHandshake]);
  }

  const tokens = await tokenResponse.json();
  const claims = decodeIdToken(tokens.id_token);
  // The ID token came straight from Google's token endpoint over TLS, so its
  // signature is already vouched for; the claims below still have to hold.
  if (
    !claims ||
    !GOOGLE_ISSUERS.has(String(claims.iss)) ||
    claims.aud !== env.GOOGLE_CLIENT_ID ||
    typeof claims.exp !== 'number' ||
    claims.exp < nowSeconds() ||
    typeof claims.sub !== 'string' ||
    !claims.email
  ) {
    console.error('Google ID token rejected', {
      iss: claims?.iss,
      aud: claims?.aud,
    });
    return redirectTo(env, '/?auth=failed', [clearHandshake]);
  }

  const session = await sign(env, {
    sub: `google:${claims.sub}`,
    email: typeof claims.email === 'string' ? claims.email : null,
    name: typeof claims.name === 'string' ? claims.name : null,
    picture: typeof claims.picture === 'string' ? claims.picture : null,
    provider: 'google',
    iat: nowSeconds(),
    exp: nowSeconds() + SESSION_TTL_SECONDS,
  });

  return redirectTo(env, safeReturnTo(handshake.r), [
    clearHandshake,
    cookie(SESSION_COOKIE, session, {
      maxAge: SESSION_TTL_SECONDS,
      secure: secureCookies(env),
    }),
  ]);
}

function handleSignOut(request, env) {
  const origin = request.headers.get('origin');
  if (origin && origin !== env.APP_ORIGIN) {
    return json({ error: 'Origine non autorisée.' }, 403);
  }
  return json({ ok: true }, 200, {
    'set-cookie': cookie(SESSION_COOKIE, '', {
      maxAge: 0,
      secure: secureCookies(env),
    }),
  });
}

export async function handleGoogleRoutes(request, env, url) {
  if (url.pathname === '/auth/google/start' && request.method === 'GET') {
    return handleStart(request, env, url);
  }
  if (url.pathname === '/auth/google/callback' && request.method === 'GET') {
    return handleCallback(request, env, url);
  }
  if (url.pathname === '/auth/signout' && request.method === 'POST') {
    return handleSignOut(request, env);
  }
  return json({ error: 'Méthode non autorisée.' }, 405);
}

export const GOOGLE_ROUTES = new Set([
  '/auth/google/start',
  '/auth/google/callback',
  '/auth/signout',
]);
