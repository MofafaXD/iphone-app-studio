import { StatusBar } from "expo-status-bar";
import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Text } from "@/components/ui/Text";
import { tick } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { symbolProps } from "@/lib/symbols";
import { space, useThemeColors } from "@/lib/theme";
import { useVault } from "@/lib/vault";

import { VerifyModal, type VerifyMethod } from "./VerifyModal";

/** The closed vault, yellow as a key tag in either appearance: no fields, only the two ways in. */
export function LockScreen() {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const { unlock } = useVault();
  const [method, setMethod] = useState<VerifyMethod | null>(null);

  const start = (next: VerifyMethod) => {
    tick();
    setMethod(next);
  };

  return (
    <View
      className="flex-1 bg-key"
      style={{ paddingTop: insets.top + space.inset, paddingBottom: insets.bottom + space.margin }}
    >
      <StatusBar style="dark" />
      <View style={[{ flex: 1, paddingHorizontal: space.margin }, readable]}>
        <View className="flex-row items-center gap-stack">
          <SymbolView {...symbolProps("lock.fill")} size={16} tintColor={c.keyForeground} style={{ width: 16, height: 16 }} />
          <Text className="text-[15px] font-semibold leading-[20px] text-key-foreground">Valvet är låst</Text>
        </View>

        <View className="flex-1 justify-end pb-group">
          <Text
            accessibilityRole="header"
            className="text-[76px] leading-[88px] text-key-foreground"
            style={{ fontWeight: "900", letterSpacing: -3.5 }}
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            Nyckel
          </Text>
          <Text className="mt-inline text-[17px] leading-[22px] text-key-foreground">
            Dina tvåstegskoder. Inga lösenord, inga SMS-koder.
          </Text>
        </View>

        <View className="gap-item">
          <Pressable
            accessibilityRole="button"
            onPress={() => start("bankid")}
            className="min-h-[56px] items-center justify-center rounded-control bg-key-foreground px-inset active:opacity-80"
          >
            <Text className="text-[17px] font-semibold text-key">Lås upp med BankID</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => start("biometri")}
            className="min-h-[56px] items-center justify-center rounded-control bg-key-foreground/10 px-inset active:bg-key-foreground/20"
          >
            <Text className="text-[17px] font-semibold text-key-foreground">Lås upp med Face ID</Text>
          </Pressable>
        </View>
      </View>

      <VerifyModal
        method={method}
        onCancel={() => setMethod(null)}
        onDone={() => {
          setMethod(null);
          unlock();
        }}
      />
    </View>
  );
}
