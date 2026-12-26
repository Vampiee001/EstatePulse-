/**
 * Cloudflare R2 adapter for brochure PDFs + listing photos (S3-compatible).
 * Env-gated: without all R2_* vars, callers keep exact disk behaviour.
 * No SDK dependency — SigV4 signing with node:crypto + fetch.
 * Keys: brochures/<uuid>.pdf, listing-photos/<uuid>.<ext> (unguessable,
 * same public-link model as today). Secrets from env only, never logged.
 */
import crypto from 'crypto';

export interface R2Config {
  accountId: string; accessKeyId: string; secretAccessKey: string; bucket: string;
  publicBaseUrl?: string;
}
export function r2Config(): R2Config | null {
  const { R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET, R2_PUBLIC_BASE_URL } = process.env;
  if (!R2_ACCOUNT_ID || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY || !R2_BUCKET) return null;
  return {
    accountId: R2_ACCOUNT_ID, accessKeyId: R2_ACCESS_KEY_ID,
    secretAccessKey: R2_SECRET_ACCESS_KEY, bucket: R2_BUCKET,
    publicBaseUrl: R2_PUBLIC_BASE_URL?.replace(/\/$/, ''),
  };
}
export const r2Enabled = () => Boolean(r2Config());
export function r2Status() {
  const c = r2Config();
  return { enabled: Boolean(c), bucket: c?.bucket, publicBaseUrl: Boolean(c?.publicBaseUrl) };
}

const sha256 = (d: crypto.BinaryLike) => crypto.createHash('sha256').update(d).digest('hex');
const hmac = (key: crypto.BinaryLike, d: string) => crypto.createHmac('sha256', key).update(d).digest();

function signedRequest(cfg: R2Config, method: string, key: string, body?: Buffer, contentType?: string) {
  const host = `${cfg.accountId}.r2.cloudflarestorage.com`;
  const uri = `/${cfg.bucket}/${key.split('/').map(encodeURIComponent).join('/')}`;
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const date = amzDate.slice(0, 8);
  const payloadHash = sha256(body ?? '');
  const headers: Record<string, string> = {
    host, 'x-amz-content-sha256': payloadHash, 'x-amz-date': amzDate,
    ...(contentType ? { 'content-type': contentType } : {}),
  };
  const signedHeaders = Object.keys(headers).sort().join(';');
  const canonicalHeaders = Object.keys(headers).sort().map((h) => `${h}:${headers[h]}\n`).join('');
  const canonical = [method, uri, '', canonicalHeaders, signedHeaders, payloadHash].join('\n');
  const scope = `${date}/auto/s3/aws4_request`;
  const toSign = ['AWS4-HMAC-SHA256', amzDate, scope, sha256(canonical)].join('\n');
  const kSigning = hmac(hmac(hmac(hmac(`AWS4${cfg.secretAccessKey}`, date), 'auto'), 's3'), 'aws4_request');
  const signature = crypto.createHmac('sha256', kSigning).update(toSign).digest('hex');
  headers.authorization =
    `AWS4-HMAC-SHA256 Credential=${cfg.accessKeyId}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;
  return { url: `https://${host}${uri}`, headers };
}

export async function r2Put(key: string, body: Buffer, contentType: string): Promise<boolean> {
  const cfg = r2Config(); if (!cfg) return false;
  const { url, headers } = signedRequest(cfg, 'PUT', key, body, contentType);
  const r = await fetch(url, { method: 'PUT', headers, body: new Uint8Array(body), signal: AbortSignal.timeout(30_000) });
  if (!r.ok) throw new Error(`R2 PUT failed: ${r.status}`);
  return true;
}
export async function r2Get(key: string): Promise<Buffer | null> {
  const cfg = r2Config(); if (!cfg) return null;
  const { url, headers } = signedRequest(cfg, 'GET', key);
  const r = await fetch(url, { headers, signal: AbortSignal.timeout(30_000) });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`R2 GET failed: ${r.status}`);
  return Buffer.from(await r.arrayBuffer());
}
export async function r2Delete(key: string): Promise<void> {
  const cfg = r2Config(); if (!cfg) return;
  const { url, headers } = signedRequest(cfg, 'DELETE', key);
  const r = await fetch(url, { method: 'DELETE', headers, signal: AbortSignal.timeout(30_000) });
  if (!r.ok && r.status !== 404) throw new Error(`R2 DELETE failed: ${r.status}`);
}
/** Public URL if a public base (r2.dev / custom domain) is configured. */
export function r2PublicUrl(key: string): string | null {
  const cfg = r2Config();
  return cfg?.publicBaseUrl ? `${cfg.publicBaseUrl}/${key}` : null;
}
