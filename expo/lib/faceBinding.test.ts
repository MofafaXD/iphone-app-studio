import { expect, test } from "bun:test";

import { boundVerdict, mayBind } from "./faceBinding";

test("a vault is bound to Face ID only when it has a BankID to fall back on", () => {
  expect(mayBind({ os: "ios", bankIdLinked: true })).toBe(true);
  expect(mayBind({ os: "ios", bankIdLinked: false })).toBe(false);
});

test("Quick view and other systems are never bound", () => {
  expect(mayBind({ os: "web", bankIdLinked: true })).toBe(false);
  expect(mayBind({ os: "android", bankIdLinked: true })).toBe(false);
});

test("the same Face ID opens the vault, a changed one does not", () => {
  expect(boundVerdict("1")).toBe("ok");
  expect(boundVerdict(null)).toBe("changed");
  expect(boundVerdict("")).toBe("changed");
});
