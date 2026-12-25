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

import { mono } from "./mono";

type Props = { account: Account; counter: number; onRemove: (account: Account) => void };

/** One account as a line on the code card: its name, its code, and copy on a tap anywhere on the row. */
export const CodeRow = memo(function CodeRow({ account, counter, onRemove }: Props) {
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
      accessibilityLabel={`${[account.service, account.user].filter(Boolean).join(", ")}. Kod ${code.split("").join(" ")}`}
      accessibilityHint="Tryck för att kopiera koden. Håll in för att ta bort kontot."
      accessibilityActions={[{ name: "delete", label: "Ta bort konto" }]}
      onAccessibilityAction={(e) => {
        if (e.nativeEvent.actionName === "delete") onRemove(account);
      }}
      className="px-margin py-inset active:bg-secondary"
    >
      <Text className="text-[17px] font-semibold leading-[22px]" numberOfLines={1}>
        {account.service}
      </Text>
      {account.user ? (
        <Text className="text-[13px] leading-[18px] text-muted-foreground" numberOfLines={1}>
          {account.user}
        </Text>
      ) : null}

      <View className="mt-stack flex-row items-center justify-between gap-item">
        <Text
          className="text-[38px] leading-[46px]"
          style={{ fontFamily: mono, fontWeight: "700", color: copied ? c.success : c.foreground }}
        >
          {groupCode(code)}
        </Text>
        <View
          className={
            copied
              ? "min-h-[36px] flex-row items-center gap-inline rounded-control bg-success/15 px-item"
              : "min-h-[36px] flex-row items-center gap-inline rounded-control bg-secondary px-item"
          }
        >
          <SymbolView
            {...symbolProps(copied ? "checkmark" : "doc.on.doc")}
            size={16}
            tintColor={copied ? c.success : c.foreground}
            style={{ width: 16, height: 16 }}
          />
          <Text className={copied ? "text-[15px] font-semibold text-success" : "text-[15px] font-semibold"}>
            {copied ? "Kopierad!" : "Kopiera"}
          </Text>
        </View>
      </View>
    </Pressable>
  );
});
