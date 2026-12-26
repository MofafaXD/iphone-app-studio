import { expect, test } from "bun:test";

import { addEvent, cleanDetail, KEEP_DAYS, MAX_KEPT, MAX_SENT, newSince, type SignInEvent, toReport } from "./signInLog";

const now = 1_800_000_000_000;
const minute = 60_000;

test("a note never carries a personal number, a link or free text out of the phone", () => {
  expect(cleanDetail("http 400 invalid_grant")).toBe("http 400 invalid_grant");
  expect(cleanDetail("Sub 199011221234 denied")).toBe("sub denied");
  expect(cleanDetail("19901122-1234")).toBe("-1234");
  expect(cleanDetail("https://x.test/cb?code=AbC&state=Zz")).toBe("https: x.test cb code abc state zz");
  expect(cleanDetail("Åsa Öberg <b>!</b>")).toBe("sa berg b b");
  expect(cleanDetail("x".repeat(200))?.length).toBe(80);
  expect(cleanDetail("   ")).toBeUndefined();
  expect(cleanDetail(42)).toBeUndefined();
});

test("the log keeps the newest failures and drops old ones", () => {
  let list: SignInEvent[] = [];
  for (let i = 0; i < MAX_KEPT + 10; i += 1) list = addEvent(list, { at: now + i, code: "face_failed" }, now + i);
  expect(list.length).toBe(MAX_KEPT);
  expect(list[0]?.at).toBe(now + MAX_KEPT + 9);
  const later = now + (KEEP_DAYS + 1) * 24 * 60 * minute;
  expect(addEvent(list, { at: later, code: "bankid_network" }, later)).toEqual([{ at: later, code: "bankid_network" }]);
});

test("only failures after the last summary count as new", () => {
  const list: SignInEvent[] = [
    { at: now, code: "bankid_network" },
    { at: now - 5 * minute, code: "face_failed" },
  ];
  expect(newSince(list, now - minute)).toEqual([{ at: now, code: "bankid_network" }]);
  expect(newSince(list, now)).toEqual([]);
  expect(newSince(list, 0).length).toBe(2);
});

test("a report holds only the kind, the age and the cleaned note", () => {
  const report = toReport(
    [
      { at: now - 3 * minute, code: "bankid_token_rejected", detail: "HTTP 400 invalid_grant 199011221234" },
      { at: now + minute, code: "face_failed" },
    ],
    now,
  );
  expect(report).toEqual([
    { code: "bankid_token_rejected", minutesAgo: 3, detail: "http 400 invalid_grant" },
    { code: "face_failed", minutesAgo: 0 },
  ]);
  const many = Array.from({ length: MAX_SENT + 5 }, (_, i) => ({ at: now - i, code: "face_failed" as const }));
  expect(toReport(many, now).length).toBe(MAX_SENT);
});
