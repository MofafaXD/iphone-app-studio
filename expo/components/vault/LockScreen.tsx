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

/** The closed vault: no fields, only the two ways in. */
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
      className="flex-1 bg-background"
      style={{ paddingTop: insets.top, paddingBottom: insets.bottom + space.margin }}
    >
      <View style={[{ flex: 1, paddingHorizontal: space.margin }, readable]}>
        <View className="flex-1 items-center justify-center gap-inset">
          <View
            className="items-center justify-center rounded-hero border-hairline border-white/10 bg-card"
            style={{ width: 112, height: 112 }}
          >
            <SymbolView {...symbolProps("key.fill")} size={52} tintColor={c.primary} style={{ width: 52, height: 52 }} />
          </View>
          <View className="items-center gap-stack">
            <Text
              accessibilityRole="header"
              className="text-[44px] font-bold leading-[52px]"
              style={{ letterSpacing: -1.2 }}
            >
              Nyckel
            </Text>
            <Text className="text-center text-[17px] leading-[22px] text-muted-foreground">
              Dina tvåstegskoder, låsta bakom{"\n"}BankID och biometri.
            </Text>
          </View>
        </View>

        <View className="gap-item">
          <Pressable
            accessibilityRole="button"
            onPress={() => start("bankid")}
            className="min-h-[56px] flex-row items-center justify-center gap-stack rounded-control bg-primary px-inset active:opacity-80"
          >
            <SymbolView
              {...symbolProps("qrcode")}
              size={20}
              tintColor={c.primaryForeground}
              style={{ width: 20, height: 20 }}
            />
            <Text className="text-[17px] font-semibold text-primary-foreground">Lås upp med BankID</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => start("biometri")}
            className="min-h-[56px] flex-row items-center justify-center gap-stack rounded-control bg-primary/15 px-inset active:bg-primary/20"
          >
            <SymbolView
              name={{ ios: "faceid", android: "face", web: "face" }}
              size={20}
              tintColor={c.primary}
              style={{ width: 20, height: 20 }}
            />
            <Text className="text-[17px] font-semibold text-primary">Lås upp med Face ID</Text>
          </Pressable>
          <Text className="mt-stack text-center text-[13px] leading-[18px] text-muted-foreground">
            Inga lösenord och inga SMS-koder.
          </Text>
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
