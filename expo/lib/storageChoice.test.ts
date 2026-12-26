import { expect, mock, test } from "bun:test";

mock.module("./backupFlow", () => ({ backupOn: false }));
mock.module("@react-native-async-storage/async-storage", () => ({ default: {} }));

const { storageChoiceFrom } = await import("./storageChoice");

test("the codes stay on the phone only unless the server was chosen and can be used", () => {
  expect(storageChoiceFrom(null, true)).toBe("local");
  expect(storageChoiceFrom("local", true)).toBe("local");
  expect(storageChoiceFrom("server", true)).toBe("server");
  // With a test BankID the server cannot be used, whatever was saved.
  expect(storageChoiceFrom("server", false)).toBe("local");
});
