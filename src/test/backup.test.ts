import { describe, expect, it } from "vitest";

import { backupOwner, backupReady, type Jwk, open, seal, verifyIdToken } from "@/lib/backup.server";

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
