import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { Platform, ScrollView, View } from "react-native";

import { useTabBarClearance } from "@/components/floating-tab-bar";
import { HeaderActions, SegmentedControl } from "@/components/native";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useBiometryName } from "@/components/vault/useBiometryName";
import { type Appearance, setAppearance, useAppearance } from "@/lib/appearance";
import { bankIdAvailable, linkBankId, unlinkBankId, useBankIdLinked } from "@/lib/bankidFlow";
import { type LanguageChoice, setLanguage, useLanguageChoice, useT } from "@/lib/i18n";
import { readable } from "@/lib/layout";
import { symbolProps } from "@/lib/symbols";
import { space, useThemeColors } from "@/lib/theme";
import { AUTOLOCK_MINUTES, useVault } from "@/lib/vault";


export default function EnheterScreen() {
  const c = useThemeColors();
  const clearance = useTabBarClearance();
  const { lock } = useVault();
  const biometry = useBiometryName();
  const appearance = useAppearance();
  const language = useLanguageChoice();
  const t = useT();
  const principles = [
    t("devices.principle1"),
    t("devices.principle2"),
    t("devices.principle3"),
    t("devices.principle4"),
  ];
  const appearances: { label: string; value: Appearance }[] = [
    { label: t("devices.automatic"), value: "system" },
    { label: t("devices.light"), value: "light" },
    { label: t("devices.dark"), value: "dark" },
  ];
  // Each language is named in itself, so it can be found by someone who cannot read the other.
  const languages: { label: string; value: LanguageChoice }[] = [
    { label: t("devices.automatic"), value: "system" },
    { label: "Svenska", value: "sv" },
    { label: "English", value: "en" },
  ];
  const linked = useBankIdLinked();
  const [busy, setBusy] = useState(false);
  const [bankIdNotice, setBankIdNotice] = useState<string | null>(null);

  const link = async () => {
    setBankIdNotice(null);
    setBusy(true);
    // Opening the BankID app locks the vault, so this screen is usually gone when the answer comes; it is saved anyway.
    const result = await linkBankId();
    setBusy(false);
    if (result === "failed") setBankIdNotice(t("bankid.failed"));
  };

  return (
    <>
      <HeaderActions actions={[{ icon: "lock.fill", label: t("codes.lock"), onPress: lock }]} />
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
            <Text className="text-[17px] font-semibold leading-[22px]">{t("devices.thisPhone")}</Text>
            <Text className="text-[13px] leading-[18px] text-muted-foreground">{t("devices.unlocksWith", { biometry })}</Text>
          </View>
        </View>
        <View className="h-hairline bg-border" />

        <Text accessibilityRole="header" className="mt-group text-[22px] font-bold leading-[28px]">
          BankID
        </Text>
        <Text className="mt-stack text-[15px] leading-[20px] text-muted-foreground">
          {linked ? t("devices.bankIdLinked") : t("devices.bankIdIntro")}
        </Text>
        <View className="mt-item">
          {linked ? (
            <Button variant="tinted" onPress={() => void unlinkBankId()}>
              {t("devices.unlink")}
            </Button>
          ) : (
            <Button disabled={!bankIdAvailable || busy} onPress={link} className={bankIdAvailable ? "" : "opacity-60"}>
              {busy ? t("bankid.waiting") : t("devices.link")}
            </Button>
          )}
        </View>
        <Text
          accessibilityLiveRegion="polite"
          className="mt-stack text-[13px] leading-[18px] text-muted-foreground"
        >
          {bankIdNotice ??
            (bankIdAvailable ? t("devices.testNote") : t("devices.phoneOnly"))}
        </Text>

        <Text accessibilityRole="header" className="mt-group text-[22px] font-bold leading-[28px]">
          {t("devices.appearance")}
        </Text>
        <View className="mt-item">
          <SegmentedControl options={appearances} value={appearance} onChange={setAppearance} />
        </View>
        <Text className="mt-stack text-[13px] leading-[18px] text-muted-foreground">
          {t("devices.appearanceHelp")}
        </Text>

        <Text accessibilityRole="header" className="mt-group text-[22px] font-bold leading-[28px]">
          {t("devices.language")}
        </Text>
        <View className="mt-item">
          <SegmentedControl options={languages} value={language} onChange={setLanguage} />
        </View>
        <Text className="mt-stack text-[13px] leading-[18px] text-muted-foreground">
          {t("devices.languageHelp")}
        </Text>

        <Text accessibilityRole="header" className="mt-group text-[22px] font-bold leading-[28px]">
          {t("devices.protection")}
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
          {t("devices.autolock", { minutes: AUTOLOCK_MINUTES })}
        </Text>
      </ScrollView>
    </>
  );
}
