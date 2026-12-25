import { expect, test } from "bun:test";

import { pickLanguage, texts, translate } from "./language";

test("the app follows the phone's language: Swedish on a Swedish phone, otherwise English", () => {
  expect(pickLanguage("system", ["sv-SE", "en-US"])).toBe("sv");
  expect(pickLanguage("system", ["sv"])).toBe("sv");
  expect(pickLanguage("system", ["en-SE", "sv-SE"])).toBe("en");
  expect(pickLanguage("system", ["de-DE"])).toBe("en");
  expect(pickLanguage("system", [])).toBe("en");
});

test("a language chosen in the app wins over the phone's", () => {
  expect(pickLanguage("en", ["sv-SE"])).toBe("en");
  expect(pickLanguage("sv", ["en-US"])).toBe("sv");
});

test("every text exists in both languages with the same blanks to fill in", () => {
  const blanks = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort().join();
  for (const key of Object.keys(texts.sv) as (keyof typeof texts.sv)[]) {
    expect(texts.en[key].length).toBeGreaterThan(0);
    expect(blanks(texts.en[key])).toBe(blanks(texts.sv[key]));
  }
  expect(translate("en", "codes.removed", { service: "GitHub" })).toBe("GitHub removed");
  expect(translate("sv", "codes.removed", { service: "GitHub" })).toBe("GitHub borttaget");
});
