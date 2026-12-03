// External R2 (S3 API) storage for DesignCollab.
//
// The board stores files in the FILES binding (Freebuff's 1 GB per environment).
// Setting R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY and R2_BUCKET
// switches it to a bucket on your own Cloudflare account: uploads go straight
// from the browser with a presigned PUT, downloads are presigned redirects, and
// deletes run from the Worker. Nothing here is used while those four are empty.
//
// No SDK: AWS Signature Version 4 is computed with WebCrypto.

const REGION = 'auto';
const SERVICE = 's3';
const UNSUPPORTED_CHAR = /[!'()*]/g;

export const UPLOAD_URL_TTL = 900;
export const DOWNLOAD_URL_TTL = 300;

const encoder = new TextEncoder();

/** 'external' once the four R2_* values are present, otherwise 'binding'. */
export function storageMode(env) {
  const ready =
    env.R2_ACCOUNT_ID && env.R2_ACCESS_KEY_ID && env.R2_SECRET_ACCESS_KEY && env.R2_BUCKET;
  return ready ? 'external' : 'binding';
}

function encodeComponent(value) {
  return encodeURIComponent(value).replace(
    UNSUPPORTED_CHAR,
    (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}

/** Every path segment is encoded, slashes between them are kept. */
export function encodeObjectPath(key) {
  return key.split('/').map(encodeComponent).join('/');
}

function toHex(bytes) {
  return [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function sha256Hex(text) {
  return toHex(new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(text))));
}

async function hmac(keyBytes, text) {
  const key = await crypto.subtle.importKey(
    'raw',
    keyBytes,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  return new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(text)));
}

async function signingKey(secretAccessKey, dateStamp, region, service) {
  const dateKey = await hmac(encoder.encode(`AWS4${secretAccessKey}`), dateStamp);
  const regionKey = await hmac(dateKey, region);
  const serviceKey = await hmac(regionKey, service);
  return hmac(serviceKey, 'aws4_request');
}

/** `2026-12-02T15:04:05.000Z` → `20261202T150405Z`. */
function amzTimestamp(date) {
  return date.toISOString().replace(/[:-]|\.\d{3}/g, '');
}

function canonicalQueryString(params) {
  return Object.keys(params)
    .sort()
    .map((name) => `${encodeComponent(name)}=${encodeComponent(params[name])}`)
    .join('&');
}

/**
 * Signature Version 4 for query-string authentication.
 * Kept separate from the bucket layout so it can be checked against published
 * test vectors.
 */
export async function signedQuery({
  method,
  host,
  path,
  params,
  accessKeyId,
  secretAccessKey,
  region = REGION,
  service = SERVICE,
  amzDate,
}) {
  const dateStamp = amzDate.slice(0, 8);
  const canonicalRequest = [
    method,
    path,
    canonicalQueryString(params),
    `host:${host}`,
    '',
    'host',
    'UNSIGNED-PAYLOAD',
  ].join('\n');
  const scope = `${dateStamp}/${region}/${service}/aws4_request`;
  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    scope,
    await sha256Hex(canonicalRequest),
  ].join('\n');
  const key = await signingKey(secretAccessKey, dateStamp, region, service);
  return toHex(await hmac(key, stringToSign));
}

function bucketHost(env) {
  return `${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`;
}

/** Presigned URL for one object. `extraParams` adds e.g. response-* overrides. */
export async function presignUrl(
  env,
  { method, key, expires = DOWNLOAD_URL_TTL, extraParams },
) {
  const host = bucketHost(env);
  const path = `/${encodeComponent(env.R2_BUCKET)}/${encodeObjectPath(key)}`;
  const amzDate = amzTimestamp(new Date());
  const params = {
    'X-Amz-Algorithm': 'AWS4-HMAC-SHA256',
    'X-Amz-Credential': `${env.R2_ACCESS_KEY_ID}/${amzDate.slice(0, 8)}/${REGION}/${SERVICE}/aws4_request`,
    'X-Amz-Date': amzDate,
    'X-Amz-Expires': String(expires),
    'X-Amz-SignedHeaders': 'host',
    ...(extraParams ?? {}),
  };
  const signature = await signedQuery({
    method,
    host,
    path,
    params,
    accessKeyId: env.R2_ACCESS_KEY_ID,
    secretAccessKey: env.R2_SECRET_ACCESS_KEY,
    amzDate,
  });
  return `https://${host}${path}?${canonicalQueryString(params)}&X-Amz-Signature=${signature}`;
}

/** Where the browser uploads: a PUT valid for `UPLOAD_URL_TTL` seconds. */
export function uploadUrl(env, key) {
  return presignUrl(env, { method: 'PUT', key, expires: UPLOAD_URL_TTL });
}

/** Where a download is redirected: R2 serves the bytes, not the Worker. */
export function downloadUrl(env, { object_key: objectKey, name, content_type: contentType }) {
  return presignUrl(env, {
    method: 'GET',
    key: objectKey,
    expires: DOWNLOAD_URL_TTL,
    extraParams: {
      'response-content-type': contentType || 'application/octet-stream',
      'response-content-disposition': `inline; filename*=UTF-8''${encodeURIComponent(name)}`,
    },
  });
}

/** Returns { size, contentType } or null when the object is not there. */
export async function headObject(env, key) {
  const url = await presignUrl(env, { method: 'HEAD', key, expires: 60 });
  const response = await fetch(url, { method: 'HEAD' });
  if (!response.ok) return null;
  return {
    size: Number(response.headers.get('content-length') ?? 0),
    contentType: response.headers.get('content-type') ?? null,
  };
}

export async function deleteObject(env, key) {
  const url = await presignUrl(env, { method: 'DELETE', key, expires: 60 });
  const response = await fetch(url, { method: 'DELETE' });
  // A missing object already satisfies the delete.
  if (!response.ok && response.status !== 404) {
    throw new Error(`R2 delete failed with ${response.status}`);
  }
}
