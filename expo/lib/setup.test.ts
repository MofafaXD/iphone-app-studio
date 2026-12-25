import { expect, test } from "bun:test";

import { setupNeeded } from "./setup";

const phone = { os: "ios", bankIdAvailable: true, bankIdLinked: false, hasVault: false, previewPassed: false };

test("a new phone creates its vault by signing in with BankID", () => {
  expect(setupNeeded(phone)).toBe(true);
});

test("once BankID is linked the start screen is not shown again", () => {
  expect(setupNeeded({ ...phone, bankIdLinked: true, hasVault: true })).toBe(false);
});

test("a phone that already has a vault is never shut out behind the start screen", () => {
  expect(setupNeeded({ ...phone, hasVault: true })).toBe(false);
  expect(setupNeeded({ ...phone, bankIdAvailable: false })).toBe(false);
});

test("Quick view shows the start screen until it has been passed", () => {
  expect(setupNeeded({ ...phone, os: "web" })).toBe(true);
  expect(setupNeeded({ ...phone, os: "web", previewPassed: true })).toBe(false);
});
