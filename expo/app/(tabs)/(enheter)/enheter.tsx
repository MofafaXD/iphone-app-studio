import { SymbolView } from "expo-symbols";
import { Platform, ScrollView, View } from "react-native";

import { useTabBarClearance } from "@/components/floating-tab-bar";
import { HeaderActions, SegmentedControl } from "@/components/native";
import { Text } from "@/components/ui/Text";
import { useBiometryName } from "@/components/vault/useBiometryName";
import { type Appearance, setAppearance, useAppearance } from "@/lib/appearance";
import { readable } from "@/lib/layout";
import { symbolProps } from "@/lib/symbols";
import { space, useThemeColors } from "@/lib/theme";
import { AUTOLOCK_MINUTES, useVault } from "@/lib/vault";

const principles = [
  "Nycklarna sparas bara på den här telefonen, i dess säkra lagring.",
  "Ingenting skickas till någon server och inga lösenord lagras.",
  "Valvet öppnas bara med Face ID eller fingeravtryck, aldrig med en kod eller ett lösenord.",
  "Koderna går inte att fotografera eller spela in från skärmen, och en kopierad kod lämnar inte telefonen.",
];

const appearances: { label: string; value: Appearance }[] = [
  { label: "Automatiskt", value: "system" },
  { label: "Ljust", value: "light" },
  { label: "Mörkt", value: "dark" },
];

export default function EnheterScreen() {
  const c = useThemeColors();
  const clearance = useTabBarClearance();
  const { lock } = useVault();
  const biometry = useBiometryName();
  const appearance = useAppearance();

  return (
    <>
      <HeaderActions actions={[{ icon: "lock.fill", label: "Lås valv", onPress: lock }]} />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[
          readable,
          {
            paddingHorizontal: space.margin,
            paddingTop: space.stack,
            paddingBottom: (Platform.OS === "web" ? clearance : 0) + space.group,
          },
        ]}
      >
        <View className="min-h-[64px] flex-row items-center gap-item py-item">
          <SymbolView
            {...symbolProps("iphone", { android: "smartphone" })}
            size={24}
            tintColor={c.foreground}
            style={{ width: 24, height: 24 }}
          />
          <View className="flex-1">
            <Text className="text-[17px] font-semibold leading-[22px]">Den här telefonen</Text>
            <Text className="text-[13px] leading-[18px] text-muted-foreground">Låses upp med {biometry}</Text>
          </View>
        </View>
        <View className="h-hairline bg-border" />

        {/* Linking another device needs BankID, which is not connected yet. */}
        <View
          accessible
          accessibilityRole="button"
          accessibilityState={{ disabled: true }}
          className="mt-inset min-h-[52px] items-center justify-center rounded-control bg-secondary px-inset opacity-60"
        >
          <Text className="font-semibold text-foreground">Lägg till dator eller enhet</Text>
        </View>
        <Text className="mt-stack text-center text-[13px] leading-[18px] text-muted-foreground">
          Kommer i en senare version, tillsammans med BankID.
        </Text>

        <Text accessibilityRole="header" className="mt-group text-[22px] font-bold leading-[28px]">
          Utseende
        </Text>
        <View className="mt-item">
          <SegmentedControl options={appearances} value={appearance} onChange={setAppearance} />
        </View>
        <Text className="mt-stack text-[13px] leading-[18px] text-muted-foreground">
          Automatiskt följer det läge telefonen är inställd på.
        </Text>

        <Text accessibilityRole="header" className="mt-group text-[22px] font-bold leading-[28px]">
          Så skyddas ditt valv
        </Text>
        <View className="mt-item gap-stack">
          {principles.map((line) => (
            <View key={line} className="flex-row gap-stack">
              <SymbolView
                {...symbolProps("checkmark")}
                size={16}
                tintColor={c.success}
                style={{ width: 16, height: 16, marginTop: 2 }}
              />
              <Text className="flex-1 text-[15px] leading-[20px] text-muted-foreground">{line}</Text>
            </View>
          ))}
        </View>

        <Text className="mt-group text-[13px] leading-[18px] text-muted-foreground">
          Valvet låses automatiskt när du inte har rört appen på {AUTOLOCK_MINUTES} minuter och när du lämnar den.
        </Text>
      </ScrollView>
    </>
  );
}
