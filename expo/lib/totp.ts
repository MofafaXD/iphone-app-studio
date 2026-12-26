// One-time codes the way Google Authenticator makes them: time-based (RFC 6238) and counter-based (RFC 4226),
// with SHA-1, SHA-256 or SHA-512 and six or eight digits. Plain TypeScript: the phone has no global `crypto`.
import { hmac } from "@noble/hashes/hmac";
import { sha1 } from "@noble/hashes/sha1";
import { sha256, sha512 } from "@noble/hashes/sha2";

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export type Algorithm = "SHA1" | "SHA256" | "SHA512";
export type OtpType = "totp" | "hotp";
export type Digits = 6 | 8;

/** How an account's codes are made. A field left out means Google Authenticator's default. */
export type OtpSettings = {
  type?: OtpType;
  algorithm?: Algorithm;
  digits?: Digits;
  /** Seconds a time-based code lasts. */
  period?: number;
  /** The next counter of a counter-based account. */
  counter?: number;
};

export const PERIOD = 30;
export const ALGORITHMS: readonly Algorithm[] = ["SHA1", "SHA256", "SHA512"];

export function settingsOf(s: OtpSettings): Required<OtpSettings> {
  return {
    type: s.type ?? "totp",
    algorithm: s.algorithm ?? "SHA1",
    digits: s.digits ?? 6,
    period: s.period ?? PERIOD,
    counter: s.counter ?? 0,
  };
}

/** A typed or pasted key as stored: no spaces or dashes, upper case, no padding. */
export function cleanSecret(input: string): string {
  return input.replace(/[\s-]/g, "").replace(/=+$/, "").toUpperCase();
}

const isBase32 = (secret: string) => /^[A-Z2-7]+$/.test(secret);

/** True when a typed key is base32 and long enough to be a real authenticator key. */
export function isValidSecret(input: string): boolean {
  const secret = cleanSecret(input);
  return secret.length >= 16 && isBase32(secret);
}

export function base32Decode(input: string): Uint8Array {
  const secret = cleanSecret(input);
  const out: number[] = [];
  let bits = 0;
  let value = 0;
  for (const char of secret) {
    const index = ALPHABET.indexOf(char);
    if (index < 0) throw new Error("Invalid base32 character");
    value = ((value << 5) | index) & 0xfff;
    bits += 5;
    if (bits >= 8) {
      bits -= 8;
      out.push((value >>> bits) & 0xff);
    }
  }
  return Uint8Array.from(out);
}

export function base32Encode(bytes: Uint8Array): string {
  let out = "";
  let bits = 0;
  let value = 0;
  for (const byte of bytes) {
    value = ((value << 8) | byte) & 0x1fff;
    bits += 8;
    while (bits >= 5) {
      bits -= 5;
      out += ALPHABET[(value >>> bits) & 31];
    }
  }
  if (bits > 0) out += ALPHABET[(value << (5 - bits)) & 31];
  return out;
}

const hashes = { SHA1: sha1, SHA256: sha256, SHA512: sha512 };

/** Which window a moment falls in. */
export function counterAt(ms: number, period = PERIOD): number {
  return Math.floor(ms / 1000 / period);
}

/** The code for one counter, as digits with leading zeros kept. */
export function hotp(secret: string, counter: number, digits: number = 6, algorithm: Algorithm = "SHA1"): string {
  const message = new Uint8Array(8);
  const view = new DataView(message.buffer);
  view.setUint32(0, Math.floor(counter / 0x100000000));
  view.setUint32(4, counter >>> 0);
  const hash = hmac(hashes[algorithm], base32Decode(secret), message);
  const offset = hash[hash.length - 1] & 0x0f;
  const binary =
    ((hash[offset] & 0x7f) << 24) | (hash[offset + 1] << 16) | (hash[offset + 2] << 8) | hash[offset + 3];
  return String(binary % 10 ** digits).padStart(digits, "0");
}

/** The code for one time window; the same sum as `hotp`, counted in time. */
export const totp = hotp;

/** The code an account shows at a moment: the current window's, or its stored counter's. */
export function codeFor(account: { secret: string } & OtpSettings, ms: number): string {
  const s = settingsOf(account);
  const counter = s.type === "hotp" ? s.counter : counterAt(ms, s.period);
  return hotp(account.secret, counter, s.digits, s.algorithm);
}

/** "482193" as people say it: "482 193". */
export function groupCode(code: string): string {
  const half = Math.ceil(code.length / 2);
  return `${code.slice(0, half)} ${code.slice(half)}`;
}

export type ScannedAccount = { service: string; user: string; secret: string } & OtpSettings;

function decode(part: string): string {
  try {
    return decodeURIComponent(part.replace(/\+/g, " "));
  } catch {
    return part;
  }
}

function named(label: string, issuer: string) {
  const colon = label.indexOf(":");
  const labelIssuer = colon > 0 ? label.slice(0, colon).trim() : "";
  const user = (colon > 0 ? label.slice(colon + 1) : label).trim();
  const service = issuer.trim() || labelIssuer || user;
  return { service, user: service === user ? "" : user };
}

/** Only what differs from the defaults is kept, so a plain account is stored as before. */
function trimmed(s: Required<OtpSettings>): OtpSettings {
  const out: OtpSettings = {};
  if (s.type === "hotp") {
    out.type = "hotp";
    out.counter = s.counter;
  } else if (s.period !== PERIOD) out.period = s.period;
  if (s.algorithm !== "SHA1") out.algorithm = s.algorithm;
  if (s.digits !== 6) out.digits = s.digits;
  return out;
}

const wholeNumber = (text: string) => (/^\d{1,15}$/.test(text) ? Number(text) : NaN);

/**
 * What one `otpauth://` code holds. "unknown" is not an authenticator code at all;
 * "unsupported" is one Google Authenticator's format does not cover.
 */
export function parseOtpauth(text: string): ScannedAccount | "unknown" | "unsupported" {
  const match = /^otpauth:\/\/([a-z]+)\/([^?]*)\?(.*)$/i.exec(text.trim());
  if (!match) return "unknown";
  const params = new Map<string, string>();
  for (const pair of match[3].split("&")) {
    const at = pair.indexOf("=");
    if (at > 0) params.set(pair.slice(0, at).toLowerCase(), decode(pair.slice(at + 1)));
  }
  const secret = cleanSecret(params.get("secret") ?? "");
  if (secret.length < 8 || !isBase32(secret)) return "unknown";

  const type = match[1].toLowerCase();
  if (type !== "totp" && type !== "hotp") return "unsupported";
  const algorithm = (params.get("algorithm") ?? "SHA1").toUpperCase().replace("-", "") as Algorithm;
  if (!ALGORITHMS.includes(algorithm)) return "unsupported";
  const digits = wholeNumber(params.get("digits") ?? "6");
  if (digits !== 6 && digits !== 8) return "unsupported";
  const period = wholeNumber(params.get("period") ?? String(PERIOD));
  if (!(period >= 1 && period <= 3600)) return "unsupported";
  const counter = wholeNumber(params.get("counter") ?? "0");
  if (Number.isNaN(counter)) return "unsupported";

  return {
    ...named(decode(match[2]), params.get("issuer") ?? ""),
    secret,
    ...trimmed({ type, algorithm, digits, period, counter }),
  };
}

function base64Decode(input: string): Uint8Array | null {
  const table = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  const text = input.replace(/-/g, "+").replace(/_/g, "/").replace(/[\s=]/g, "");
  const out: number[] = [];
  let bits = 0;
  let value = 0;
  for (const char of text) {
    const index = table.indexOf(char);
    if (index < 0) return null;
    value = ((value << 6) | index) & 0xffff;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out.push((value >>> bits) & 0xff);
    }
  }
  return Uint8Array.from(out);
}

function utf8(bytes: Uint8Array): string {
  let escaped = "";
  for (const byte of bytes) escaped += `%${byte.toString(16).padStart(2, "0")}`;
  return decode(escaped);
}

type Field = { number: number; value: number | Uint8Array };

/** The fields of one protobuf message; throws on anything cut short. */
function fields(bytes: Uint8Array): Field[] {
  const out: Field[] = [];
  let at = 0;
  const varint = () => {
    let value = 0;
    let scale = 1;
    for (;;) {
      if (at >= bytes.length) throw new Error("Cut short");
      const byte = bytes[at++];
      value += (byte & 0x7f) * scale;
      scale *= 128;
      if (byte < 0x80) return value;
    }
  };
  while (at < bytes.length) {
    const tag = varint();
    const wire = tag & 7;
    if (wire === 0) out.push({ number: tag >>> 3, value: varint() });
    else if (wire === 2) {
      const length = varint();
      if (at + length > bytes.length) throw new Error("Cut short");
      out.push({ number: tag >>> 3, value: bytes.subarray(at, at + length) });
      at += length;
    } else throw new Error("Unexpected field");
  }
  return out;
}

/** The accounts in the QR code Google Authenticator shows under "Transfer accounts". */
function parseMigration(text: string): ScannedAccount[] | "unknown" | "unsupported" {
  const match = /[?&]data=([^&]+)/.exec(text);
  const bytes = match ? base64Decode(decode(match[1].replace(/\+/g, "%2B"))) : null;
  if (!bytes) return "unknown";
  const accounts: ScannedAccount[] = [];
  let skipped = 0;
  try {
    for (const entry of fields(bytes)) {
      if (entry.number !== 1 || typeof entry.value === "number") continue;
      let secret = "";
      let name = "";
      let issuer = "";
      let algorithm = 1;
      let digits = 1;
      let type = 2;
      let counter = 0;
      for (const f of fields(entry.value)) {
        if (typeof f.value === "number") {
          if (f.number === 4) algorithm = f.value;
          else if (f.number === 5) digits = f.value;
          else if (f.number === 6) type = f.value;
          else if (f.number === 7) counter = f.value;
        } else if (f.number === 1) secret = base32Encode(f.value);
        else if (f.number === 2) name = utf8(f.value);
        else if (f.number === 3) issuer = utf8(f.value);
      }
      // 0 means "not said", which Google Authenticator reads as its default.
      const algorithmName = ALGORITHMS[(algorithm || 1) - 1];
      if (!secret || !algorithmName || digits > 2 || type > 2) {
        skipped++;
        continue;
      }
      accounts.push({
        ...named(name, issuer),
        secret,
        ...trimmed({
          type: type === 1 ? "hotp" : "totp",
          algorithm: algorithmName,
          digits: digits === 2 ? 8 : 6,
          period: PERIOD,
          counter,
        }),
      });
    }
  } catch {
    return "unknown";
  }
  if (accounts.length === 0) return skipped > 0 ? "unsupported" : "unknown";
  return accounts;
}

function base64Encode(bytes: Uint8Array): string {
  const table = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const n = (bytes[i] << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0);
    out += table[n >> 18] + table[(n >> 12) & 63];
    out += i + 1 < bytes.length ? table[(n >> 6) & 63] : "=";
    out += i + 2 < bytes.length ? table[n & 63] : "=";
  }
  return out;
}

function toUtf8(text: string): number[] {
  const escaped = encodeURIComponent(text);
  const out: number[] = [];
  for (let i = 0; i < escaped.length; i++) {
    if (escaped[i] === "%") {
      out.push(parseInt(escaped.slice(i + 1, i + 3), 16));
      i += 2;
    } else out.push(escaped.charCodeAt(i));
  }
  return out;
}

function varint(value: number): number[] {
  const out: number[] = [];
  let rest = value;
  while (rest >= 128) {
    out.push((rest % 128) | 0x80);
    rest = Math.floor(rest / 128);
  }
  out.push(rest);
  return out;
}

const number = (field: number, value: number) => [field << 3, ...varint(value)];
const bytes = (field: number, value: readonly number[]) => [(field << 3) | 2, ...varint(value.length), ...value];

/** One account as the `otpauth://` code a service would show. */
export function toOtpauth(account: ScannedAccount): string {
  const s = settingsOf(account);
  const label = account.user ? `${account.service}:${account.user}` : account.service;
  const extra = s.type === "hotp" ? `&counter=${s.counter}` : `&period=${s.period}`;
  return (
    `otpauth://${s.type}/${encodeURIComponent(label)}?secret=${cleanSecret(account.secret)}` +
    `&issuer=${encodeURIComponent(account.service)}&algorithm=${s.algorithm}&digits=${s.digits}${extra}`
  );
}

/** How many accounts go into one export QR code, so that it stays easy to scan from another screen. */
const PER_CODE = 6;

/**
 * The texts of the QR codes that move accounts to another phone: Google Authenticator's own transfer format, so
 * Nyckel and Google Authenticator can both scan them. That format has no place for a code's lifetime, so an account
 * whose codes do not last 30 seconds gets a QR code of its own in the ordinary format.
 */
export function exportCodes(accounts: readonly ScannedAccount[]): string[] {
  const plain = accounts.filter((a) => settingsOf(a).type === "hotp" || settingsOf(a).period === PERIOD);
  const own = accounts.filter((a) => !plain.includes(a));
  const batches = Math.ceil(plain.length / PER_CODE);
  const out: string[] = [];
  for (let index = 0; index < batches; index++) {
    const payload: number[] = [];
    for (const account of plain.slice(index * PER_CODE, (index + 1) * PER_CODE)) {
      const s = settingsOf(account);
      payload.push(
        ...bytes(1, [
          ...bytes(1, Array.from(base32Decode(account.secret))),
          ...bytes(2, toUtf8(account.user || account.service)),
          ...bytes(3, toUtf8(account.service)),
          ...number(4, ALGORITHMS.indexOf(s.algorithm) + 1),
          ...number(5, s.digits === 8 ? 2 : 1),
          ...number(6, s.type === "hotp" ? 1 : 2),
          ...(s.type === "hotp" ? number(7, s.counter) : []),
        ]),
      );
    }
    payload.push(...number(2, 1), ...number(3, batches), ...number(4, index));
    out.push(`otpauth-migration://offline?data=${encodeURIComponent(base64Encode(Uint8Array.from(payload)))}`);
  }
  return [...out, ...own.map(toOtpauth)];
}

/** Every account a scanned QR code holds: one from a service, or several from Google Authenticator's export. */
export function parseScan(text: string): ScannedAccount[] | "unknown" | "unsupported" {
  if (/^otpauth-migration:\/\//i.test(text.trim())) return parseMigration(text.trim());
  const one = parseOtpauth(text);
  return typeof one === "string" ? one : [one];
}
