import { expect, test } from "bun:test";

import {
  authUrl,
  BANKID,
  base64url,
  isBankIdReturn,
  mayOpen,
  newAttempt,
  ownerMark,
  readCallback,
  readIdToken,
  tokenRequest,
} from "./bankid";

const counting = (bytes: number) => Uint8Array.from({ length: bytes }, (_, i) => i);
const attempt = newAttempt(counting);
const back = (query: string) => `${BANKID.redirectUri}?${query}`;

const token = (claims: Record<string, unknown>) =>
  `e30.${base64url(new TextEncoder().encode(JSON.stringify(claims)))}.sig`;
const good = { iss: BANKID.issuer, aud: BANKID.clientId, nonce: attempt.nonce, exp: 2000, sub: "person-1" };

test("the PKCE challenge is the SHA-256 of the verifier (RFC 7636 appendix B)", () => {
  const rfc = Uint8Array.from([
    116, 24, 223, 180, 151, 153, 224, 37, 79, 250, 96, 125, 216, 173, 187, 186, 22, 212, 37, 77, 105, 214, 191, 240,
    91, 88, 5, 88, 83, 132, 141, 121,
  ]);
  const made = newAttempt((bytes) => (bytes === 32 ? rfc : counting(bytes)));
  expect(made.verifier).toBe("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk");
  expect(made.challenge).toBe("E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM");
});

test("the sign-in asks for a fresh BankID check and nothing but the identity", () => {
  const url = authUrl(attempt);
  expect(url).toStartWith("https://nyckel.test.idura.broker/oauth2/authorize?");
  expect(url).toContain("scope=openid&");
  expect(url).toContain("prompt=login");
  expect(url).toContain("code_challenge_method=S256");
  expect(url).toContain(`redirect_uri=${encodeURIComponent(BANKID.redirectUri)}`);
  expect(url).toContain("acr_values=urn%3Agrn%3Aauthn%3Ase%3Abankid%3Asame-device");
  expect(url).toContain(`login_hint=${encodeURIComponent(`appswitch:resumeUrl:${BANKID.redirectUri}`)}`);
  expect(tokenRequest("abc", attempt).body).toContain(`code_verifier=${attempt.verifier}`);
});

test("only an answer to this attempt gives a code", () => {
  expect(readCallback(back(`code=abc&state=${attempt.state}`), attempt)).toEqual({ code: "abc" });
  expect(readCallback(back("code=abc&state=someone-elses"), attempt)).toBe("failed");
  expect(readCallback(back("code=abc"), attempt)).toBe("failed");
  expect(readCallback(`https://evil.example/?code=abc&state=${attempt.state}`, attempt)).toBe("failed");
  expect(readCallback(back(`error=access_denied&state=${attempt.state}`), attempt)).toBe("cancelled");
  expect(readCallback(back(`error=server_error&state=${attempt.state}`), attempt)).toBe("failed");
});

test("an ID token counts only when it is ours, fresh and for this attempt", () => {
  expect(readIdToken(token(good), attempt, 1000)).toBe("person-1");
  expect(readIdToken(token({ ...good, aud: [BANKID.clientId] }), attempt, 1000)).toBe("person-1");
  expect(readIdToken(token({ ...good, nonce: "other" }), attempt, 1000)).toBeNull();
  expect(readIdToken(token({ ...good, iss: "https://evil.example" }), attempt, 1000)).toBeNull();
  expect(readIdToken(token({ ...good, aud: "another-app" }), attempt, 1000)).toBeNull();
  expect(readIdToken(token(good), attempt, 2000)).toBeNull();
  expect(readIdToken(token({ ...good, sub: "" }), attempt, 1000)).toBeNull();
  expect(readIdToken("garbage", attempt, 1000)).toBeNull();
  expect(readIdToken(undefined, attempt, 1000)).toBeNull();
});

test("BankID opens the vault only for the person who linked it", () => {
  const linked = ownerMark("person-1");
  expect(mayOpen(linked, "person-1")).toBe("ok");
  expect(mayOpen(linked, "person-2")).toBe("wrong_person");
  expect(mayOpen(null, "person-1")).toBe("not_linked");
  expect(linked).not.toContain("person-1");
});

test("the link the BankID app returns with is not opened as a screen", () => {
  expect(isBankIdReturn(BANKID.redirectUri)).toBe(true);
  expect(isBankIdReturn(`${BANKID.redirectUri}/`)).toBe(true);
  expect(isBankIdReturn("/bankid")).toBe(true);
  expect(isBankIdReturn("/add")).toBe(false);
  expect(isBankIdReturn(`${BANKID.redirectUri.replace("bankid", "add")}`)).toBe(false);
});
