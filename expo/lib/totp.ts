// Time-based one-time codes (RFC 6238, HMAC-SHA1), in plain TypeScript: the phone has no global `crypto`.

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

/** A typed or pasted key as stored: no spaces or dashes, upper case, no padding. */
export function cleanSecret(input: string): string {
  return input.replace(/[\s-]/g, "").replace(/=+$/, "").toUpperCase();
}

/** True when the key is base32 and long enough to be a real authenticator key. */
export function isValidSecret(input: string): boolean {
  const secret = cleanSecret(input);
  return secret.length >= 16 && /^[A-Z2-7]+$/.test(secret);
}

export function base32Decode(input: string): Uint8Array {
  const secret = cleanSecret(input);
  const out: number[] = [];
  let bits = 0;
  let value = 0;
  for (const char of secret) {
    const index = ALPHABET.indexOf(char);
    if (index < 0) throw new Error("Invalid base32 character");
    value = (value << 5) | index;
    bits += 5;
    if (bits >= 8) {
      bits -= 8;
      out.push((value >>> bits) & 0xff);
    }
  }
  return Uint8Array.from(out);
}

function sha1(bytes: Uint8Array): Uint8Array {
  const length = bytes.length;
  const padded = new Uint8Array((((length + 8) >> 6) << 6) + 64);
  padded.set(bytes);
  padded[length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(padded.length - 8, Math.floor(length / 0x20000000));
  view.setUint32(padded.length - 4, (length * 8) >>> 0);

  let h0 = 0x67452301;
  let h1 = 0xefcdab89;
  let h2 = 0x98badcfe;
  let h3 = 0x10325476;
  let h4 = 0xc3d2e1f0;
  const w = new Uint32Array(80);

  for (let offset = 0; offset < padded.length; offset += 64) {
    for (let t = 0; t < 16; t++) w[t] = view.getUint32(offset + t * 4);
    for (let t = 16; t < 80; t++) {
      const x = w[t - 3] ^ w[t - 8] ^ w[t - 14] ^ w[t - 16];
      w[t] = (x << 1) | (x >>> 31);
    }
    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    for (let t = 0; t < 80; t++) {
      let f: number;
      let k: number;
      if (t < 20) {
        f = (b & c) | (~b & d);
        k = 0x5a827999;
      } else if (t < 40) {
        f = b ^ c ^ d;
        k = 0x6ed9eba1;
      } else if (t < 60) {
        f = (b & c) | (b & d) | (c & d);
        k = 0x8f1bbcdc;
      } else {
        f = b ^ c ^ d;
        k = 0xca62c1d6;
      }
      const next = (((a << 5) | (a >>> 27)) + f + e + k + w[t]) >>> 0;
      e = d;
      d = c;
      c = (b << 30) | (b >>> 2);
      b = a;
      a = next;
    }
    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
  }

  const digest = new Uint8Array(20);
  const out = new DataView(digest.buffer);
  [h0, h1, h2, h3, h4].forEach((h, i) => out.setUint32(i * 4, h));
  return digest;
}

function hmacSha1(key: Uint8Array, message: Uint8Array): Uint8Array {
  const block = new Uint8Array(64);
  block.set(key.length > 64 ? sha1(key) : key);
  const inner = new Uint8Array(64 + message.length);
  const outer = new Uint8Array(64 + 20);
  for (let i = 0; i < 64; i++) {
    inner[i] = block[i] ^ 0x36;
    outer[i] = block[i] ^ 0x5c;
  }
  inner.set(message, 64);
  outer.set(sha1(inner), 64);
  return sha1(outer);
}

export const PERIOD = 30;

/** Which 30-second window a moment falls in. */
export function counterAt(ms: number, period = PERIOD): number {
  return Math.floor(ms / 1000 / period);
}

/** The code for one window, as digits with leading zeros kept. */
export function totp(secret: string, counter: number, digits = 6): string {
  const message = new Uint8Array(8);
  const view = new DataView(message.buffer);
  view.setUint32(0, Math.floor(counter / 0x100000000));
  view.setUint32(4, counter >>> 0);
  const hash = hmacSha1(base32Decode(secret), message);
  const offset = hash[19] & 0x0f;
  const binary =
    ((hash[offset] & 0x7f) << 24) | (hash[offset + 1] << 16) | (hash[offset + 2] << 8) | hash[offset + 3];
  return String(binary % 10 ** digits).padStart(digits, "0");
}

/** "482193" as people say it: "482 193". */
export function groupCode(code: string): string {
  const half = Math.ceil(code.length / 2);
  return `${code.slice(0, half)} ${code.slice(half)}`;
}

export type ScannedAccount = { service: string; user: string; secret: string };

function decode(part: string): string {
  try {
    return decodeURIComponent(part.replace(/\+/g, " "));
  } catch {
    return part;
  }
}

/**
 * What a scanned QR code holds. "unknown" is not an authenticator code at all;
 * "unsupported" is one whose codes are not six digits every 30 seconds with SHA-1.
 */
export function parseOtpauth(text: string): ScannedAccount | "unknown" | "unsupported" {
  const match = /^otpauth:\/\/([a-z]+)\/([^?]*)\?(.*)$/i.exec(text.trim());
  if (!match) return "unknown";
  const params = new Map<string, string>();
  for (const pair of match[3].split("&")) {
    const at = pair.indexOf("=");
    if (at > 0) params.set(pair.slice(0, at).toLowerCase(), decode(pair.slice(at + 1)));
  }
  const secret = params.get("secret") ?? "";
  if (!isValidSecret(secret)) return "unknown";
  if (match[1].toLowerCase() !== "totp") return "unsupported";
  if ((params.get("algorithm") ?? "SHA1").toUpperCase() !== "SHA1") return "unsupported";
  if ((params.get("digits") ?? "6") !== "6" || (params.get("period") ?? "30") !== String(PERIOD)) return "unsupported";

  const label = decode(match[2]);
  const colon = label.indexOf(":");
  const labelIssuer = colon > 0 ? label.slice(0, colon).trim() : "";
  const user = (colon > 0 ? label.slice(colon + 1) : label).trim();
  const service = (params.get("issuer") ?? "").trim() || labelIssuer || user;
  return { service, user: service === user ? "" : user, secret: cleanSecret(secret) };
}
