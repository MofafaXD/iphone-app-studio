import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { Platform, Pressable, ScrollView, View } from "react-native";

import { useTabBarClearance } from "@/components/floating-tab-bar";
import { HeaderActions, SegmentedControl } from "@/components/native";
import { Text } from "@/components/ui/Text";
import { Button } from "@/components/ui/Button";
import { MoveAccounts } from "@/components/vault/MoveAccounts";
import { Troubleshoot } from "@/components/vault/Troubleshoot";
import { useBiometryName } from "@/components/vault/useBiometryName";
import { type Appearance, setAppearance, useAppearance } from "@/lib/appearance";
import { backupOn, restoreBackup, saveBackup } from "@/lib/backupFlow";
import { bankIdAvailable, useBankIdLinked } from "@/lib/bankidFlow";
import { type LanguageChoice, setLanguage, useLanguageChoice, useT } from "@/lib/i18n";
import { readable } from "@/lib/layout";
import { useSignInLog } from "@/lib/signInLogStore";
import { symbolProps } from "@/lib/symbols";
import { space, useThemeColors } from "@/lib/theme";
import { AUTOLOCK_MINUTES, useVault } from "@/lib/vault";


export default function EnheterScreen() {
  const c = useThemeColors();
  const clearance = useTabBarClearance();
  const { lock, accounts, addAccounts } = useVault();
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
  const [help, setHelp] = useState(false);
  const [move, setMove] = useState(false);
  const [backupBusy, setBackupBusy] = useState(false);
  const [backupNotice, setBackupNotice] = useState<{ text: string; bad: boolean } | null>(null);

  const backupProblem = (why: "off" | "wrong_person" | "unavailable" | "failed") =>
    setBackupNotice({
      bad: true,
      text: t(
        why === "off"
          ? "backup.off"
          : why === "wrong_person"
            ? "lock.wrongPerson"
            : why === "unavailable"
              ? "bankid.oldApp"
              : "backup.failed",
      ),
    });

  const backUp = async () => {
    if (backupBusy) return;
    if (!accounts.some((a) => !a.sample)) return setBackupNotice({ bad: false, text: t("backup.empty") });
    setBackupNotice(null);
    setBackupBusy(true);
    const result = await saveBackup(accounts);
    setBackupBusy(false);
    if (result === "cancelled") return;
    if (result === "ok") return setBackupNotice({ bad: false, text: t("backup.saved") });
    backupProblem(result);
  };

  const restore = async () => {
    if (backupBusy) return;
    setBackupNotice(null);
    setBackupBusy(true);
    const result = await restoreBackup();
    setBackupBusy(false);
    if (result === "cancelled") return;
    if (result === "none") return setBackupNotice({ bad: false, text: t("backup.none") });
    if (typeof result === "string") return backupProblem(result);
    // Accounts already here are skipped, and a taken name is numbered, as with any import.
    const added = addAccounts(result);
    setBackupNotice({
      bad: false,
      text:
        added === 0 ? t("backup.restoredNone") : added === 1 ? t("backup.restoredOne") : t("backup.restored", { count: added }),
    });
  };
  const errors = useSignInLog().events.length;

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
          {/* Read-only on purpose: the BankID is set when the vault is created and cannot be changed here. */}
          {!bankIdAvailable
            ? t("bankid.phoneOnly")
            : linked
              ? t("devices.bankIdLinked")
              : linked === false
                ? t("devices.bankIdNone")
                : " "}
        </Text>
        {bankIdAvailable ? (
          <Text className="mt-stack text-[13px] leading-[18px] text-muted-foreground">{t("devices.testNote")}</Text>
        ) : null}

        <Text accessibilityRole="header" className="mt-group text-[22px] font-bold leading-[28px]">
          {t("backup.title")}
        </Text>
        <Text className="mt-stack text-[15px] leading-[20px] text-muted-foreground">
          {t(backupOn ? "backup.on" : "backup.off")}
        </Text>
        {backupOn ? (
          <View className="mt-item gap-stack">
            <Button onPress={backUp} disabled={backupBusy} accessibilityState={{ disabled: backupBusy, busy: backupBusy }}>
              {backupBusy ? t("backup.working") : t("backup.save")}
            </Button>
            <Button
              variant="tinted"
              onPress={restore}
              disabled={backupBusy}
              accessibilityState={{ disabled: backupBusy, busy: backupBusy }}
            >
              {t("backup.restore")}
            </Button>
            <Text
              accessibilityLiveRegion="polite"
              className={
                backupNotice?.bad
                  ? "text-[13px] leading-[18px] text-destructive"
                  : "text-[13px] leading-[18px] text-muted-foreground"
              }
            >
              {backupNotice?.text ?? " "}
            </Text>
          </View>
        ) : null}

        <View className="mt-group h-hairline bg-border" />
        <Pressable
          accessibilityRole="button"
          onPress={() => setMove(true)}
          className="min-h-[64px] flex-row items-center gap-item py-item active:opacity-60"
        >
          <View className="flex-1">
            <Text className="text-[17px] font-semibold leading-[22px]">{t("move.title")}</Text>
            <Text className="text-[13px] leading-[18px] text-muted-foreground">{t("move.row")}</Text>
          </View>
          <SymbolView
            {...symbolProps("chevron.right")}
            size={14}
            tintColor={c.mutedForeground}
            style={{ width: 14, height: 14 }}
          />
        </Pressable>
        <View className="h-hairline bg-border" />
        <Pressable
          accessibilityRole="button"
          onPress={() => setHelp(true)}
          className="min-h-[64px] flex-row items-center gap-item py-item active:opacity-60"
        >
          <View className="flex-1">
            <Text className="text-[17px] font-semibold leading-[22px]">{t("help.title")}</Text>
            <Text className="text-[13px] leading-[18px] text-muted-foreground">{t("help.row")}</Text>
          </View>
          {errors > 0 ? (
            <Text className="text-[17px] leading-[22px] text-muted-foreground" style={{ fontVariant: ["tabular-nums"] }}>
              {errors}
            </Text>
          ) : null}
          <SymbolView
            {...symbolProps("chevron.right")}
            size={14}
            tintColor={c.mutedForeground}
            style={{ width: 14, height: 14 }}
          />
        </Pressable>
        <View className="h-hairline bg-border" />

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
      <Troubleshoot visible={help} onClose={() => setHelp(false)} />
      <MoveAccounts visible={move} onClose={() => setMove(false)} />
    </>
  );
}
