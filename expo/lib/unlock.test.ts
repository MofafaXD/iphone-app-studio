import { expect, test } from "bun:test";

import { deviceCheck, type DeviceAuth } from "./unlock";

const answering = (result: { success: boolean; error?: string }, enrolled = true): DeviceAuth => ({
  isEnrolledAsync: async () => enrolled,
  authenticateAsync: async () => result,
});

test("a phone never opens the vault without its own check", async () => {
  expect(await deviceCheck("ios", null)).toBe("unavailable");
  expect(await deviceCheck("android", null)).toBe("unavailable");
  expect(await deviceCheck("ios", answering({ success: false, error: "authentication_failed" }))).toBe("failed");
  expect(await deviceCheck("ios", answering({ success: false, error: "user_cancel" }))).toBe("cancelled");
  expect(await deviceCheck("ios", answering({ success: false, error: "not_enrolled" }))).toBe("not_set_up");
  const throwing: DeviceAuth = {
    isEnrolledAsync: async () => true,
    authenticateAsync: async () => {
      throw new Error("no sensor");
    },
  };
  expect(await deviceCheck("ios", throwing)).toBe("failed");
});

test("the phone's passcode is never accepted instead of biometrics", async () => {
  let asked: Parameters<DeviceAuth["authenticateAsync"]>[0] | undefined;
  const auth: DeviceAuth = {
    isEnrolledAsync: async () => true,
    authenticateAsync: async (options) => {
      asked = options;
      return { success: true };
    },
  };
  await deviceCheck("ios", auth);
  expect(asked?.disableDeviceFallback).toBe(true);
  expect(asked?.fallbackLabel).toBe("");
  expect(await deviceCheck("ios", answering({ success: false, error: "user_fallback" }))).toBe("cancelled");
  expect(await deviceCheck("ios", answering({ success: false, error: "lockout" }))).toBe("locked_out");
  // A phone with only a passcode set up never gets a prompt, so a passcode cannot pass.
  expect(await deviceCheck("ios", answering({ success: true }, false))).toBe("not_set_up");
});

test("a passed check opens the vault", async () => {
  expect(await deviceCheck("ios", answering({ success: true }))).toBe("ok");
});

test("Quick view, which has no Face ID, keeps its stand-in", async () => {
  expect(await deviceCheck("web", null)).toBe("ok");
});
