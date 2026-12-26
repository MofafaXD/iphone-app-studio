import { describe, expect, it } from "vitest";

import { backupRequest } from "@/lib/backup";
import { backupOwner, backupReady, type BackupStore, handleBackup, type Jwk, open, seal, verifyIdToken } from "@/lib/backup.server";

const b64 = (bytes: Uint8Array | string) =>
  Buffer.from(typeof bytes === "string" ? new TextEncoder().encode(bytes) : bytes).toString("base64url");
const KEY = b64(new Uint8Array(32).fill(7));
const issuer = "https://nyckel.idura.broker";
const clientId = "urn:nyckel";
const now = 1_800_000_000;

async function signer() {
  const pair = await crypto.subtle.generateKey(
    { name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" },
    true,
    ["sign", "verify"],
  );
  const jwk: Jwk = { ...(await crypto.subtle.exportKey("jwk", pair.publicKey)), kid: "k1" };
  const token = async (claims: Record<string, unknown>, alg = "RS256") => {
    const head = `${b64(JSON.stringify({ alg, kid: "k1" }))}.${b64(JSON.stringify(claims))}`;
    const signature = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", pair.privateKey, new TextEncoder().encode(head));
    return `${head}.${b64(new Uint8Array(signature))}`;
  };
  return { jwk, token };
}

const claims = { iss: issuer, aud: clientId, sub: "person-1", iat: now - 10, exp: now + 600 };

describe("the backup is off until production BankID", () => {
  it("refuses the test environment and a missing or short key", () => {
    expect(backupReady({ issuer: "https://nyckel.test.idura.broker", key: KEY })).toBe(false);
    expect(backupReady({ issuer, key: undefined })).toBe(false);
    expect(backupReady({ issuer: undefined, key: KEY })).toBe(false);
    expect(backupReady({ issuer, key: b64(new Uint8Array(16)) })).toBe(false);
    expect(backupReady({ issuer: "http://nyckel.idura.broker", key: KEY })).toBe(false);
    expect(backupReady({ issuer, key: KEY })).toBe(true);
  });
});

describe("the server checks the BankID answer itself", () => {
  it("takes a fresh token signed by the broker for this app", async () => {
    const { jwk, token } = await signer();
    const expected = { issuer, clientId, keys: [jwk], nowSeconds: now };
    expect(await verifyIdToken(await token(claims), expected)).toBe("person-1");
  });

  it("refuses a forged, foreign, old or unsigned token", async () => {
    const { jwk, token } = await signer();
    const other = await signer();
    const expected = { issuer, clientId, keys: [jwk], nowSeconds: now };
    expect(await verifyIdToken(await other.token(claims), expected)).toBeNull();
    expect(await verifyIdToken(await token({ ...claims, aud: "another-app" }), expected)).toBeNull();
    expect(await verifyIdToken(await token({ ...claims, iss: "https://nyckel.test.idura.broker" }), expected)).toBeNull();
    expect(await verifyIdToken(await token({ ...claims, iat: now - 3600 }), expected)).toBeNull();
    expect(await verifyIdToken(await token({ ...claims, exp: now - 1 }), expected)).toBeNull();
    expect(await verifyIdToken(await token(claims, "none"), expected)).toBeNull();
    const [head, , signature] = (await token(claims)).split(".");
    const swapped = `${head}.${b64(JSON.stringify({ ...claims, sub: "person-2" }))}.${signature}`;
    expect(await verifyIdToken(swapped, expected)).toBeNull();
  });
});

describe("a stored backup", () => {
  it("opens only for its owner and only unchanged", async () => {
    const owner = await backupOwner(issuer, "person-1");
    const sealed = await seal('{"accounts":[]}', KEY, owner);
    expect(sealed).not.toContain("accounts");
    expect(await open(sealed, KEY, owner)).toBe('{"accounts":[]}');
    expect(await open(sealed, KEY, await backupOwner(issuer, "person-2"))).toBeNull();
    expect(await open(sealed, b64(new Uint8Array(32).fill(8)), owner)).toBeNull();
    expect(await open(`${sealed.slice(0, -2)}AA`, KEY, owner)).toBeNull();
  });
});

describe("a backup request", () => {
  const memory = () => {
    const rows = new Map<string, string>();
    const store: BackupStore = {
      read: async (owner) => rows.get(owner) ?? null,
      write: async (owner, sealed) => void rows.set(owner, sealed),
      remove: async (owner) => void rows.delete(owner),
    };
    return { rows, store };
  };
  const backup = JSON.stringify({ v: 1, savedAt: 1, accounts: [{ service: "Google", user: "", secret: "JBSWY3DPEHPK3PXP" }] });

  it("is refused while the backup is off, before any key is fetched or row is touched", async () => {
    const { jwk, token } = await signer();
    const { rows, store } = memory();
    let fetched = 0;
    const keys = async () => (fetched++, [jwk]);
    const idToken = await token({ ...claims, iss: "https://nyckel.test.idura.broker" });
    for (const env of [
      {},
      { issuer: "https://nyckel.test.idura.broker", clientId, key: KEY },
      { issuer, clientId, key: undefined },
      { issuer, clientId: undefined, key: KEY },
    ]) {
      const result = await handleBackup({ action: "save", idToken, backup }, { env, keys, store, nowSeconds: now });
      expect(result).toEqual({ status: 503, body: { error: "off" } });
    }
    expect(fetched).toBe(0);
    expect(rows.size).toBe(0);
  });

  it("saves a person's copy sealed and gives it back only to the same BankID", async () => {
    const { jwk, token } = await signer();
    const { rows, store } = memory();
    const deps = { env: { issuer, clientId, key: KEY }, keys: async () => [jwk], store, nowSeconds: now };
    const mine = await token(claims);
    expect(await handleBackup({ action: "restore", idToken: mine }, deps)).toEqual({ status: 404, body: { error: "none" } });
    expect(await handleBackup({ action: "save", idToken: mine, backup }, deps)).toEqual({ status: 200, body: { saved: true } });
    expect([...rows.values()].join()).not.toContain("JBSWY3DPEHPK3PXP");
    expect([...rows.keys()].join()).not.toContain("person-1");
    expect(await handleBackup({ action: "restore", idToken: mine }, deps)).toEqual({ status: 200, body: { backup } });
    const theirs = await token({ ...claims, sub: "person-2" });
    expect(await handleBackup({ action: "restore", idToken: theirs }, deps)).toEqual({ status: 404, body: { error: "none" } });
    // Another person's removal leaves my copy alone; my own takes it away.
    expect((await handleBackup({ action: "delete", idToken: theirs }, deps)).status).toBe(200);
    expect(rows.size).toBe(1);
    expect(await handleBackup({ action: "delete", idToken: mine }, deps)).toEqual({ status: 200, body: { deleted: true } });
    expect(rows.size).toBe(0);
  });

  it("refuses a BankID answer it cannot verify, and anything that is not a backup", async () => {
    const { jwk, token } = await signer();
    const other = await signer();
    const { rows, store } = memory();
    const deps = { env: { issuer, clientId, key: KEY }, keys: async () => [jwk], store, nowSeconds: now };
    const forged = await other.token(claims);
    expect((await handleBackup({ action: "save", idToken: forged, backup }, deps)).status).toBe(401);
    expect((await handleBackup({ action: "restore", idToken: forged }, deps)).status).toBe(401);
    expect((await handleBackup({ action: "save", idToken: await token(claims), backup: "hello" }, deps)).status).toBe(400);
    expect(rows.size).toBe(0);
    const down = { ...deps, keys: async () => Promise.reject(new Error("down")) };
    expect((await handleBackup({ action: "restore", idToken: await token(claims) }, down)).status).toBe(502);
  });

  it("takes only the three known requests", () => {
    const idToken = "a".repeat(40);
    expect(backupRequest.safeParse({ action: "restore", idToken }).success).toBe(true);
    expect(backupRequest.safeParse({ action: "delete", idToken }).success).toBe(true);
    expect(backupRequest.safeParse({ action: "list", idToken }).success).toBe(false);
    expect(backupRequest.safeParse({ action: "restore", idToken, owner: "x" }).success).toBe(false);
    expect(backupRequest.safeParse({ action: "save", idToken }).success).toBe(false);
  });
});
