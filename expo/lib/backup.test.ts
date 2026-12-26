import { expect, test } from "bun:test";

import { backupAllowed, fromBackup, toBackup } from "./backup";
import { BANKID } from "./bankid";
import type { Account } from "./vaultData";

test("the backup stays off in BankID's test environment", () => {
  expect(backupAllowed(BANKID.issuer)).toBe(false);
  expect(backupAllowed("https://nyckel.test.idura.broker")).toBe(false);
  expect(backupAllowed("http://nyckel.idura.broker")).toBe(false);
  expect(backupAllowed("https://nyckel.idura.broker")).toBe(true);
});

test("a backup holds the real accounts and comes back the same", () => {
  const accounts: Account[] = [
    { id: "a-1", service: "Google", user: "me@example.com", secret: "JBSWY3DPEHPK3PXPJBSWY3DP" },
    { id: "a-2", service: "Bank", user: "", secret: "KRSXG5CTMVRXEZLUKRSXG5CT", algorithm: "SHA256", digits: 8 },
    { id: "s-1", service: "Example", user: "", secret: "MFRGGZDFMZTWQ2LKMFRGGZDF", sample: true },
  ];
  const raw = toBackup(accounts, 1_800_000_000_000);
  expect(raw).not.toContain("a-1");
  expect(fromBackup(raw)).toEqual([
    { service: "Google", user: "me@example.com", secret: "JBSWY3DPEHPK3PXPJBSWY3DP" },
    { service: "Bank", user: "", secret: "KRSXG5CTMVRXEZLUKRSXG5CT", algorithm: "SHA256", digits: 8 },
  ]);
});

test("a broken or foreign backup is refused", () => {
  expect(() => fromBackup("not json")).toThrow();
  expect(() => fromBackup(JSON.stringify({ v: 2, accounts: [] }))).toThrow();
  expect(() => fromBackup(JSON.stringify({ v: 1, accounts: [{ service: "X", user: "", secret: "abc" }] }))).toThrow();
  expect(() => fromBackup(JSON.stringify({ v: 1, accounts: [{ service: "X", user: "" }] }))).toThrow();
});
