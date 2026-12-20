import type { AndroidSymbol, SFSymbol } from "expo-symbols";

// The one list both tab layouts map over, so Quick view and the phones cannot drift apart.
export const accent = "#38bdf8";
export const accentTint = "#12384c";

export const tabs: {
  name: string;
  title: string;
  sf: { default: SFSymbol; selected: SFSymbol };
  md: AndroidSymbol;
  web: AndroidSymbol;
}[] = [
  { name: "(koder)", title: "Koder", sf: { default: "key", selected: "key.fill" }, md: "key", web: "key" },
  {
    name: "(enheter)",
    title: "Enheter",
    sf: { default: "lock.shield", selected: "lock.shield.fill" },
    md: "security",
    web: "security",
  },
];
