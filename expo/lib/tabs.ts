import type { AndroidSymbol, SFSymbol } from "expo-symbols";

// The one list both tab layouts map over, so Quick view and the phones cannot drift apart.
export const tabs: {
  name: string;
  /** The key of the tab's name in `lib/language.ts`. */
  title: "tabs.codes" | "tabs.devices";
  sf: { default: SFSymbol; selected: SFSymbol };
  md: AndroidSymbol;
  web: AndroidSymbol;
}[] = [
  { name: "(koder)", title: "tabs.codes", sf: { default: "key", selected: "key.fill" }, md: "key", web: "key" },
  {
    name: "(enheter)",
    title: "tabs.devices",
    sf: { default: "lock.shield", selected: "lock.shield.fill" },
    md: "security",
    web: "security",
  },
];
