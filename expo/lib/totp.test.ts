import { expect, test } from "bun:test";

import { cleanSecret, counterAt, groupCode, isValidSecret, parseOtpauth, totp } from "./totp";

// RFC 6238 test key "12345678901234567890" in base32.
const KEY = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";

test("codes match the RFC 6238 SHA-1 vectors", () => {
  expect(totp(KEY, counterAt(59_000))).toBe("287082");
  expect(totp(KEY, counterAt(1111111109_000))).toBe("081804");
  expect(totp(KEY, counterAt(1234567890_000))).toBe("005924");
  expect(totp(KEY, counterAt(20000000000_000))).toBe("353130");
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
});

test("codes are shown in two groups", () => {
  expect(groupCode("482193")).toBe("482 193");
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

test("other QR codes are turned away", () => {
  expect(parseOtpauth("https://nyckel.se")).toBe("unknown");
  expect(parseOtpauth("otpauth://totp/X:y?secret=abc")).toBe("unknown");
  expect(parseOtpauth("otpauth://hotp/X:y?secret=GEZDGNBVGY3TQOJQ&counter=1")).toBe("unsupported");
  expect(parseOtpauth("otpauth://totp/X:y?secret=GEZDGNBVGY3TQOJQ&digits=8")).toBe("unsupported");
  expect(parseOtpauth("otpauth://totp/X:y?secret=GEZDGNBVGY3TQOJQ&algorithm=SHA256")).toBe("unsupported");
});
