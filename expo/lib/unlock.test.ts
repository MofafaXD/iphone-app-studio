import { expect, test } from "bun:test";

import { deviceCheck, type DeviceAuth } from "./unlock";

const answering = (result: { success: boolean; error?: string }): DeviceAuth => ({
  authenticateAsync: async () => result,
});

test("a phone never opens the vault without its own check", async () => {
  expect(await deviceCheck("ios", null)).toBe("unavailable");
  expect(await deviceCheck("android", null)).toBe("unavailable");
  expect(await deviceCheck("ios", answering({ success: false, error: "authentication_failed" }))).toBe("failed");
  expect(await deviceCheck("ios", answering({ success: false, error: "user_cancel" }))).toBe("cancelled");
  expect(await deviceCheck("ios", answering({ success: false, error: "not_enrolled" }))).toBe("not_set_up");
  const throwing: DeviceAuth = {
    authenticateAsync: async () => {
      throw new Error("no sensor");
    },
  };
  expect(await deviceCheck("ios", throwing)).toBe("failed");
});

test("a passed check opens the vault", async () => {
  expect(await deviceCheck("ios", answering({ success: true }))).toBe("ok");
});

test("Quick view, which has no Face ID, keeps its stand-in", async () => {
  expect(await deviceCheck("web", null)).toBe("ok");
});
