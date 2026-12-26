import { sha256 } from "@noble/hashes/sha2";
import { bytesToHex, utf8ToBytes } from "@noble/hashes/utils";

/**
 * BankID through Idura's test environment, as a plain OpenID Connect sign-in with PKCE that returns to the app's
 * own scheme. Idura's Expo SDK is not used: it needs an Apple Team ID, which a sideloaded app does not have.
 * None of these values is secret; a public app has no client secret, PKCE takes its place.
 */
export const BANKID = {
  issuer: "https://nyckel.test.idura.broker",
  clientId: "urn:my:application:identifier:717029",
  redirectUri: "p91a42d8daf4d437bb17bb89c0ba82d07://bankid",
  /** Swedish BankID in the BankID app on this same phone. */
  acr: "urn:grn:authn:se:bankid:same-device",
} as const;

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

export function base64url(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const n = (bytes[i] << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0);
    out += ALPHABET[n >> 18] + ALPHABET[(n >> 12) & 63];
    if (i + 1 < bytes.length) out += ALPHABET[(n >> 6) & 63];
    if (i + 2 < bytes.length) out += ALPHABET[n & 63];
  }
  return out;
}

function fromBase64url(text: string): Uint8Array {
  const out: number[] = [];
  let bits = 0;
  let value = 0;
  for (const ch of text.replace(/=+$/, "")) {
    const n = ALPHABET.indexOf(ch === "+" ? "-" : ch === "/" ? "_" : ch);
    if (n < 0) throw new Error("not base64url");
    value = (value << 6) | n;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out.push((value >> bits) & 255);
    }
  }
  return Uint8Array.from(out);
}

// The phone's JavaScript engine is not sure to have TextDecoder, so UTF-8 is read through percent-decoding.
const utf8 = (bytes: Uint8Array) =>
  decodeURIComponent(Array.from(bytes, (b) => `%${b.toString(16).padStart(2, "0")}`).join(""));

/** One sign-in attempt: fresh random values that tie the answer to the question this app asked. */
export type Attempt = { verifier: string; challenge: string; state: string; nonce: string };

export function newAttempt(random: (bytes: number) => Uint8Array): Attempt {
  const verifier = base64url(random(32));
  return {
    verifier,
    challenge: base64url(sha256(utf8ToBytes(verifier))),
    state: base64url(random(16)),
    nonce: base64url(random(16)),
  };
}

const form = (fields: Record<string, string>) =>
  Object.entries(fields)
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
    .join("&");

export function authUrl(attempt: Attempt): string {
  return `${BANKID.issuer}/oauth2/authorize?${form({
    client_id: BANKID.clientId,
    redirect_uri: BANKID.redirectUri,
    response_type: "code",
    // Only "openid": the app asks for who it is, never the name or personal number.
    scope: "openid",
    state: attempt.state,
    nonce: attempt.nonce,
    code_challenge: attempt.challenge,
    code_challenge_method: "S256",
    acr_values: BANKID.acr,
    // Without this Idura's page waits for the BankID app to reopen it in Safari, which the app's own sign-in
    // window never sees, so it loads forever. With it the BankID app returns here and the page finishes itself.
    login_hint: `appswitch:resumeUrl:${BANKID.redirectUri}`,
    // A remembered session must never stand in for a new BankID check.
    prompt: "login",
  })}`;
}

export function tokenRequest(code: string, attempt: Attempt): { url: string; body: string } {
  return {
    url: `${BANKID.issuer}/oauth2/token`,
    body: form({
      grant_type: "authorization_code",
      code,
      client_id: BANKID.clientId,
      redirect_uri: BANKID.redirectUri,
      code_verifier: attempt.verifier,
    }),
  };
}

/** True for the bare link the BankID app opens to bring this app back to the front; it is not a screen. */
export function isBankIdReturn(path: string): boolean {
  const rest = path.replace(/^[a-z][a-z0-9+.-]*:\/\//i, "").split(/[?#]/)[0];
  return rest.replace(/^\/+|\/+$/g, "") === "bankid";
}

/** Why a returned address was refused, for the troubleshooting log; the note is the broker's error code only. */
export function callbackFailure(url: string, attempt: Attempt): { reason: "state" | "denied" | "no_code"; note?: string } {
  const query = url.split(/[?#]/)[1] ?? "";
  const value = (name: string) => {
    const part = query.split("&").find((p) => p.startsWith(`${name}=`));
    try {
      return part ? decodeURIComponent(part.slice(name.length + 1)) : undefined;
    } catch {
      return undefined;
    }
  };
  if (!url.startsWith(BANKID.redirectUri) || value("state") !== attempt.state) return { reason: "state" };
  const error = value("error");
  return error ? { reason: "denied", note: error } : { reason: "no_code" };
}

/** The code from the address the sign-in returned to; an answer to another attempt is refused. */
export function readCallback(url: string, attempt: Attempt): { code: string } | "cancelled" | "failed" {
  if (!url.startsWith(BANKID.redirectUri)) return "failed";
  const params = new Map<string, string>();
  for (const part of (url.split(/[?#]/)[1] ?? "").split("&")) {
    const at = part.indexOf("=");
    if (at <= 0) continue;
    try {
      params.set(part.slice(0, at), decodeURIComponent(part.slice(at + 1).replace(/\+/g, " ")));
    } catch {
      return "failed";
    }
  }
  if (params.get("state") !== attempt.state) return "failed";
  if (params.has("error")) return params.get("error") === "access_denied" ? "cancelled" : "failed";
  const code = params.get("code");
  return code ? { code } : "failed";
}

/**
 * Who the ID token says signed in, or null when it is not an answer to this attempt.
 * The signature is not checked here: the token comes straight from Idura's token endpoint over TLS in exchange
 * for the PKCE code, which OpenID Connect accepts in place of a signature check for this flow.
 */
export function readIdToken(token: unknown, attempt: Attempt, nowSeconds: number): string | null {
  if (typeof token !== "string") return null;
  try {
    const payload = token.split(".")[1];
    if (!payload) return null;
    const claims = JSON.parse(utf8(fromBase64url(payload))) as Record<string, unknown>;
    const aud = claims.aud;
    const forUs = aud === BANKID.clientId || (Array.isArray(aud) && aud.includes(BANKID.clientId));
    if (claims.iss !== BANKID.issuer || !forUs) return null;
    if (claims.nonce !== attempt.nonce) return null;
    if (typeof claims.exp !== "number" || claims.exp <= nowSeconds) return null;
    return typeof claims.sub === "string" && claims.sub.length > 0 ? claims.sub : null;
  } catch {
    return null;
  }
}

/** What the phone keeps about the linked person: a fingerprint, never the personal number or name. */
export function ownerMark(subject: string): string {
  return bytesToHex(sha256(utf8ToBytes(`nyckel.bankid:${BANKID.issuer}:${subject}`)));
}

/** BankID opens the vault only for the person who linked it while the vault was open. */
export function mayOpen(linked: string | null, subject: string): "ok" | "not_linked" | "wrong_person" {
  if (!linked) return "not_linked";
  return linked === ownerMark(subject) ? "ok" : "wrong_person";
}
