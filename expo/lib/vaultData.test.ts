import { expect, test } from "bun:test";

import { openVault, sampleAccounts } from "./vaultData";

test("a phone's first vault is empty; only Quick view shows example accounts", () => {
  expect(openVault(null, "ios")).toEqual([]);
  expect(openVault(null, "android")).toEqual([]);
  expect(openVault(null, "web")).toEqual(sampleAccounts);
});

test("saved accounts come back as they were saved", () => {
  const accounts = [{ id: "a-1", service: "Klarna", user: "elin", secret: "JBSWY3DPEHPK3PXP" }];
  expect(openVault(JSON.stringify({ accounts, devices: [] }), "ios")).toEqual(accounts);
  expect(openVault(JSON.stringify({ accounts: [] }), "web")).toEqual([]);
});

test("a damaged vault stays closed instead of being replaced", () => {
  expect(() => openVault("not json", "ios")).toThrow();
  expect(() => openVault("{}", "ios")).toThrow();
  expect(() => openVault(JSON.stringify({ accounts: [{ id: "a-1" }] }), "ios")).toThrow();
});

test("an account keeps its own code settings, and unknown ones keep the vault closed", () => {
  const accounts = [
    { id: "a-1", service: "Bank", user: "", secret: "JBSWY3DPEHPK3PXP", type: "hotp", counter: 4, algorithm: "SHA512", digits: 8 },
  ];
  expect(openVault(JSON.stringify({ accounts }), "ios")).toEqual(accounts as never);
  const odd = [{ id: "a-1", service: "Bank", user: "", secret: "JBSWY3DPEHPK3PXP", algorithm: "MD5" }];
  expect(() => openVault(JSON.stringify({ accounts: odd }), "ios")).toThrow();
});
