import { expect, test } from "bun:test";

import {
  base32Decode,
  base32Encode,
  cleanSecret,
  codeFor,
  counterAt,
  groupCode,
  hotp,
  isValidSecret,
  parseOtpauth,
  exportCodes,
  parseScan,
  totp,
} from "./totp";

const ascii = (text: string) => Uint8Array.from(text, (c) => c.charCodeAt(0));
// The RFC 6238 test keys: "1234567890" repeated to 20, 32 and 64 bytes.
const KEY = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";
const KEY256 = base32Encode(ascii("12345678901234567890123456789012"));
const KEY512 = base32Encode(ascii("1234567890123456789012345678901234567890123456789012345678901234"));

test("codes match the RFC 6238 SHA-1 vectors", () => {
  expect(totp(KEY, counterAt(59_000))).toBe("287082");
  expect(totp(KEY, counterAt(1111111109_000))).toBe("081804");
  expect(totp(KEY, counterAt(1234567890_000))).toBe("005924");
  expect(totp(KEY, counterAt(20000000000_000))).toBe("353130");
  expect(totp(KEY, counterAt(59_000), 8)).toBe("94287082");
});

test("codes match the RFC 6238 SHA-256 and SHA-512 vectors", () => {
  expect(totp(KEY256, counterAt(59_000), 8, "SHA256")).toBe("46119246");
  expect(totp(KEY256, counterAt(1111111109_000), 8, "SHA256")).toBe("68084774");
  expect(totp(KEY256, counterAt(20000000000_000), 8, "SHA256")).toBe("77737706");
  expect(totp(KEY512, counterAt(59_000), 8, "SHA512")).toBe("90693936");
  expect(totp(KEY512, counterAt(1111111109_000), 8, "SHA512")).toBe("25091201");
  expect(totp(KEY512, counterAt(20000000000_000), 8, "SHA512")).toBe("47863826");
});

test("counter-based codes match the RFC 4226 vectors", () => {
  const expected = ["755224", "287082", "359152", "969429", "338314", "254676", "287922", "162583", "399871", "520489"];
  expect(expected.map((_, counter) => hotp(KEY, counter))).toEqual(expected);
});

test("an account's code follows its own settings", () => {
  expect(codeFor({ secret: KEY }, 59_000)).toBe("287082");
  expect(codeFor({ secret: KEY256, algorithm: "SHA256", digits: 8 }, 59_000)).toBe("46119246");
  expect(codeFor({ secret: KEY, type: "hotp", counter: 3 }, 59_000)).toBe("969429");
  // A 60-second account keeps its code for the whole minute.
  expect(codeFor({ secret: KEY, period: 60 }, 61_000)).toBe(codeFor({ secret: KEY, period: 60 }, 119_000));
  expect(codeFor({ secret: KEY, period: 60 }, 61_000)).not.toBe(codeFor({ secret: KEY, period: 60 }, 120_000));
});

test("a code holds for 30 seconds and then changes", () => {
  expect(counterAt(29_999)).toBe(counterAt(0));
  expect(counterAt(30_000)).toBe(counterAt(0) + 1);
  expect(totp(KEY, 1)).not.toBe(totp(KEY, 2));
});

test("keys are accepted the way people type them", () => {
  expect(cleanSecret("gezd gnbv-gy3t qojq")).toBe("GEZDGNBVGY3TQOJQ");
  expect(isValidSecret("gezd gnbv gy3t qojq")).toBe(true);
  expect(isValidSecret("abc")).toBe(false);
  expect(isValidSecret("1890189018901890")).toBe(false);
  expect(base32Encode(base32Decode(KEY))).toBe(KEY);
});

test("codes are shown in two groups", () => {
  expect(groupCode("482193")).toBe("482 193");
  expect(groupCode("94287082")).toBe("9428 7082");
});

test("a scanned authenticator QR code becomes an account", () => {
  expect(parseOtpauth("otpauth://totp/GitHub:elin%40lindqvist.se?secret=gezdgnbvgy3tqojq&issuer=GitHub")).toEqual({
    service: "GitHub",
    user: "elin@lindqvist.se",
    secret: "GEZDGNBVGY3TQOJQ",
  });
  expect(parseOtpauth("otpauth://totp/Avanza:elin?secret=GEZDGNBVGY3TQOJQ")).toEqual({
    service: "Avanza",
    user: "elin",
    secret: "GEZDGNBVGY3TQOJQ",
  });
});

test("every Google Authenticator setting is read from a QR code", () => {
  expect(parseOtpauth("otpauth://hotp/X:y?secret=GEZDGNBVGY3TQOJQ&counter=7")).toMatchObject({ type: "hotp", counter: 7 });
  expect(parseOtpauth("otpauth://totp/X:y?secret=GEZDGNBVGY3TQOJQ&digits=8")).toMatchObject({ digits: 8 });
  expect(parseOtpauth("otpauth://totp/X:y?secret=GEZDGNBVGY3TQOJQ&algorithm=SHA256")).toMatchObject({ algorithm: "SHA256" });
  expect(parseOtpauth("otpauth://totp/X:y?secret=GEZDGNBVGY3TQOJQ&algorithm=sha512&period=60")).toMatchObject({
    algorithm: "SHA512",
    period: 60,
  });
});

test("other QR codes are turned away", () => {
  expect(parseOtpauth("https://nyckel.se")).toBe("unknown");
  expect(parseOtpauth("otpauth://totp/X:y?secret=abc")).toBe("unknown");
  expect(parseOtpauth("otpauth://totp/X:y?secret=GEZDGNBVGY3TQOJQ&digits=5")).toBe("unsupported");
  expect(parseOtpauth("otpauth://totp/X:y?secret=GEZDGNBVGY3TQOJQ&algorithm=MD5")).toBe("unsupported");
  expect(parseOtpauth("otpauth://totp/X:y?secret=GEZDGNBVGY3TQOJQ&period=0")).toBe("unsupported");
  expect(parseScan("otpauth-migration://offline?data=%%%")).toBe("unknown");
});

// A Google Authenticator export built by hand from its published message layout.
function migration(entries: number[][]): string {
  const payload = entries.flatMap((e) => [0x0a, e.length, ...e]);
  const base64 = Buffer.from(Uint8Array.from(payload)).toString("base64");
  return `otpauth-migration://offline?data=${encodeURIComponent(base64)}`;
}
const text = (field: number, value: string) => [(field << 3) | 2, value.length, ...ascii(value)];

test("Google Authenticator's export QR code brings every account over", () => {
  const first = [...text(1, "12345678901234567890"), ...text(2, "GitHub:elin"), ...text(3, "GitHub"), 0x20, 1, 0x28, 1, 0x30, 2];
  const second = [...text(1, "12345678901234567890"), ...text(2, "bank"), 0x20, 2, 0x28, 2, 0x30, 1, 0x38, 5];
  expect(parseScan(migration([first, second]))).toEqual([
    { service: "GitHub", user: "elin", secret: KEY },
    { service: "bank", user: "", secret: KEY, type: "hotp", counter: 5, algorithm: "SHA256", digits: 8 },
  ]);
  // MD5 is in the export format but not in any code Nyckel can make.
  expect(parseScan(migration([[...text(1, "1234567890"), ...text(2, "old"), 0x20, 4]]))).toBe("unsupported");
});

test("the QR codes that move accounts to another phone bring every account over unchanged", () => {
  const accounts = [
    { service: "GitHub", user: "elin", secret: KEY },
    { service: "Åhléns", user: "", secret: KEY, algorithm: "SHA512" as const, digits: 8 as const },
    { service: "bank", user: "kund 7", secret: KEY, type: "hotp" as const, counter: 300 },
    { service: "Steam", user: "elin", secret: KEY, period: 60 },
    ...Array.from({ length: 9 }, (_, i) => ({ service: `Tjänst ${i}`, user: "", secret: KEY })),
  ];
  const codes = exportCodes(accounts);
  // Twelve ordinary accounts in two codes, and the 60-second one on its own.
  expect(codes.length).toBe(3);
  expect(codes[0].startsWith("otpauth-migration://offline?data=")).toBe(true);
  expect(codes[2].startsWith("otpauth://totp/")).toBe(true);
  const back = codes.flatMap((code) => parseScan(code) as never[]);
  const steam = accounts[3];
  expect(back).toEqual([...accounts.filter((a) => a !== steam), steam]);
  expect(exportCodes([])).toEqual([]);
});
