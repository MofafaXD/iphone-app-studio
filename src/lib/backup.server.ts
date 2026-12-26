import type { BackupRequest } from "./backup";

/**
 * The server side of the account backup. It is built complete but switched off: every request is refused until
 * the server is given a production BankID issuer, its client ID and a key (`backupSwitch`), and the test
 * environment is never accepted, because there anyone can issue a test BankID for the same personal number.
 * The backup opens with BankID alone (the user's choice), so its key lives on the server: `seal` and `open` use a
 * key from the server's secrets, and the server checks the BankID answer itself.
 */

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function fromBase64url(text: string): Uint8Array<ArrayBuffer> {
  const padded = text.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(text.length / 4) * 4, "=");
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) out[i] = binary.charCodeAt(i);
  return out;
}

function toBase64url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** True only for a production BankID issuer and a 32-byte key; until then every backup request must be refused. */
export function backupReady(env: { issuer?: string | undefined; key?: string | undefined }): boolean {
  if (!env.issuer || !env.key) return false;
  try {
    const url = new URL(env.issuer);
    if (url.protocol !== "https:" || /(^|\.)test\./.test(url.hostname)) return false;
    return fromBase64url(env.key).length === 32;
  } catch {
    return false;
  }
}

export type Jwk = JsonWebKey & { kid?: string };

/**
 * Who a BankID answer belongs to, or null. Unlike the phone, the server did not fetch the token itself, so it
 * checks the broker's signature, and takes only a token issued in the last few minutes for this app.
 */
export async function verifyIdToken(
  token: string,
  expected: { issuer: string; clientId: string; keys: readonly Jwk[]; nowSeconds: number; maxAgeSeconds?: number },
): Promise<string | null> {
  try {
    const [head, body, signature] = token.split(".");
    if (!head || !body || !signature) return null;
    const header = JSON.parse(decoder.decode(fromBase64url(head))) as { alg?: unknown; kid?: unknown };
    // Only the broker's RSA signature; "none" and shared-key algorithms are refused.
    if (header.alg !== "RS256") return null;
    const jwk = expected.keys.find((key) => key.kid === header.kid && key.kty === "RSA");
    if (!jwk) return null;
    const key = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
    const signed = encoder.encode(`${head}.${body}`);
    if (!(await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, fromBase64url(signature), signed))) return null;
    const claims = JSON.parse(decoder.decode(fromBase64url(body))) as Record<string, unknown>;
    const aud = claims["aud"];
    const forUs = aud === expected.clientId || (Array.isArray(aud) && aud.includes(expected.clientId));
    if (claims["iss"] !== expected.issuer || !forUs) return null;
    const exp = claims["exp"];
    const iat = claims["iat"];
    if (typeof exp !== "number" || exp <= expected.nowSeconds) return null;
    if (typeof iat !== "number" || expected.nowSeconds - iat > (expected.maxAgeSeconds ?? 300)) return null;
    const sub = claims["sub"];
    return typeof sub === "string" && sub.length > 0 ? sub : null;
  } catch {
    return null;
  }
}

/** The name a person's backup is stored under: a fingerprint, never the personal number. */
export async function backupOwner(issuer: string, subject: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(`nyckel.backup:${issuer}:${subject}`));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

const aesKey = (key: string, use: "encrypt" | "decrypt") =>
  crypto.subtle.importKey("raw", fromBase64url(key), "AES-GCM", false, [use]);

/** Locks a backup to its owner: opened under another owner's name it fails, so a stored copy cannot be moved. */
export async function seal(plain: string, key: string, owner: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const sealed = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: encoder.encode(owner) },
    await aesKey(key, "encrypt"),
    encoder.encode(plain),
  );
  return `v1.${toBase64url(iv)}.${toBase64url(new Uint8Array(sealed))}`;
}

/** The backup's text, or null when it was changed, belongs to someone else or was sealed with another key. */
export async function open(sealed: string, key: string, owner: string): Promise<string | null> {
  try {
    const [version, iv, data] = sealed.split(".");
    if (version !== "v1" || !iv || !data) return null;
    const plain = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: fromBase64url(iv), additionalData: encoder.encode(owner) },
      await aesKey(key, "decrypt"),
      fromBase64url(data),
    );
    return decoder.decode(plain);
  } catch {
    return null;
  }
}

export type BackupEnv = { issuer?: string | undefined; clientId?: string | undefined; key?: string | undefined };

/** The settings that switch the backup on, or null while any is missing or the issuer is a test environment. */
export function backupSwitch(env: BackupEnv): { issuer: string; clientId: string; key: string } | null {
  if (!backupReady(env) || !env.clientId) return null;
  return { issuer: env.issuer!.replace(/\/+$/, ""), clientId: env.clientId, key: env.key! };
}

export type BackupStore = {
  read: (owner: string) => Promise<string | null>;
  write: (owner: string, sealed: string) => Promise<void>;
  remove: (owner: string) => Promise<void>;
};

export type BackupAnswer = { status: number; body: { error: string } | { saved: true } | { deleted: true } | { backup: string } };

const looksLikeBackup = (text: string) => {
  try {
    const file = JSON.parse(text) as { v?: unknown; accounts?: unknown } | null;
    return file?.v === 1 && Array.isArray(file.accounts);
  } catch {
    return false;
  }
};

/**
 * One backup request from start to end. Nothing is read or written before the BankID answer has been checked, and
 * a person only ever reaches the copy stored under their own BankID.
 */
export async function handleBackup(
  request: BackupRequest,
  deps: { env: BackupEnv; keys: (issuer: string) => Promise<readonly Jwk[]>; store: BackupStore; nowSeconds: number },
): Promise<BackupAnswer> {
  const on = backupSwitch(deps.env);
  if (!on) return { status: 503, body: { error: "off" } };
  let keys: readonly Jwk[];
  try {
    keys = await deps.keys(on.issuer);
  } catch {
    return { status: 502, body: { error: "bankid_unreachable" } };
  }
  const subject = await verifyIdToken(request.idToken, {
    issuer: on.issuer,
    clientId: on.clientId,
    keys,
    nowSeconds: deps.nowSeconds,
  });
  if (!subject) return { status: 401, body: { error: "bankid" } };
  const owner = await backupOwner(on.issuer, subject);
  if (request.action === "save") {
    if (!looksLikeBackup(request.backup)) return { status: 400, body: { error: "invalid" } };
    await deps.store.write(owner, await seal(request.backup, on.key, owner));
    return { status: 200, body: { saved: true } };
  }
  if (request.action === "delete") {
    await deps.store.remove(owner);
    return { status: 200, body: { deleted: true } };
  }
  const sealed = await deps.store.read(owner);
  if (!sealed) return { status: 404, body: { error: "none" } };
  const backup = await open(sealed, on.key, owner);
  return backup === null ? { status: 500, body: { error: "unreadable" } } : { status: 200, body: { backup } };
}

/** The broker's public signing keys, fetched fresh for each request. */
export async function fetchKeys(issuer: string): Promise<Jwk[]> {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), 8000);
  try {
    const response = await fetch(`${issuer}/.well-known/jwks`, { signal: stop.signal });
    if (!response.ok) throw new Error("keys unavailable");
    const body = (await response.json()) as { keys?: unknown };
    if (!Array.isArray(body.keys)) throw new Error("keys unavailable");
    return body.keys as Jwk[];
  } finally {
    clearTimeout(timer);
  }
}
