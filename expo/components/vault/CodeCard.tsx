import { SymbolView } from "expo-symbols";
import { memo, useEffect, useMemo, useRef, useState } from "react";
import { Pressable, View } from "react-native";

import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { success } from "@/lib/haptics";
import { clipboard } from "@/lib/native";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";
import { groupCode, totp } from "@/lib/totp";
import type { Account } from "@/lib/vault";

import { CodeRing } from "./CodeRing";
import { Monogram } from "./Monogram";

type Props = { account: Account; counter: number; onRemove: (account: Account) => void };

/** One account: its current code, the time it has left, and copy on a tap anywhere on the card. */
export const CodeCard = memo(function CodeCard({ account, counter, onRemove }: Props) {
  const c = useThemeColors();
  const toast = useToast();
  const [copied, setCopied] = useState(false);
  const reset = useRef<ReturnType<typeof setTimeout> | null>(null);
  const code = useMemo(() => totp(account.secret, counter), [account.secret, counter]);

  useEffect(() => () => {
    if (reset.current) clearTimeout(reset.current);
  }, []);

  const copy = async () => {
    if (!clipboard) {
      toast.show({ message: "Kopiering fungerar först när appen har uppdaterats", symbol: "exclamationmark.triangle" });
      return;
    }
    try {
      await clipboard.setStringAsync(code);
    } catch {
      toast.show({ message: "Koden kunde inte kopieras", symbol: "exclamationmark.triangle" });
      return;
    }
    success();
    setCopied(true);
    if (reset.current) clearTimeout(reset.current);
    reset.current = setTimeout(() => setCopied(false), 1800);
  };

  return (
    <Pressable
      onPress={copy}
      onLongPress={() => onRemove(account)}
      accessibilityRole="button"
      accessibilityLabel={`${account.service}, ${account.user}. Kod ${code.split("").join(" ")}`}
      accessibilityHint="Tryck för att kopiera koden. Håll in för att ta bort kontot."
      accessibilityActions={[{ name: "delete", label: "Ta bort konto" }]}
      onAccessibilityAction={(e) => {
        if (e.nativeEvent.actionName === "delete") onRemove(account);
      }}
      className="rounded-card border-hairline border-white/10 bg-card p-inset active:bg-secondary"
    >
      <View className="flex-row items-center gap-item">
        <Monogram name={account.service} />
        <View className="flex-1">
          <Text className="text-[17px] font-semibold leading-[22px]">{account.service}</Text>
          <Text className="text-[13px] leading-[18px] text-muted-foreground" numberOfLines={1}>
            {account.user}
          </Text>
        </View>
        <CodeRing counter={counter} />
      </View>

      <View className="mt-item flex-row items-center justify-between gap-item">
        <Text
          className="text-[34px] font-semibold leading-[42px]"
          style={{ fontVariant: ["tabular-nums"], letterSpacing: 1, color: copied ? c.success : c.foreground }}
        >
          {groupCode(code)}
        </Text>
        <View
          className={
            copied
              ? "min-h-[44px] flex-row items-center gap-inline rounded-control bg-success/15 px-inset"
              : "min-h-[44px] flex-row items-center gap-inline rounded-control bg-primary/15 px-inset"
          }
        >
          <SymbolView
            {...symbolProps(copied ? "checkmark" : "doc.on.doc")}
            size={16}
            tintColor={copied ? c.success : c.primary}
            style={{ width: 16, height: 16 }}
          />
          <Text className={copied ? "text-[15px] font-semibold text-success" : "text-[15px] font-semibold text-primary"}>
            {copied ? "Kopierad!" : "Kopiera"}
          </Text>
        </View>
      </View>
    </Pressable>
  );
});
