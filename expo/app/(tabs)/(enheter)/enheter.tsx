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
import { useServerCopy } from "@/components/vault/useServerCopy";
import { type Appearance, setAppearance, useAppearance } from "@/lib/appearance";
import { backupOn } from "@/lib/backupFlow";
import { bankIdAvailable, useBankIdLinked } from "@/lib/bankidFlow";
import { type LanguageChoice, setLanguage, useLanguageChoice, useT } from "@/lib/i18n";
import { readable } from "@/lib/layout";
import { useSignInLog } from "@/lib/signInLogStore";
import { useStorageChoice } from "@/lib/storageChoice";
import { symbolProps } from "@/lib/symbols";
import { space, useThemeColors } from "@/lib/theme";
import { AUTOLOCK_MINUTES, useVault } from "@/lib/vault";


/** One of the two places the codes can be kept, with what it costs. */
function StorageOption(props: {
  selected: boolean;
  disabled: boolean;
  title: string;
  price: string;
  text: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected: props.selected, disabled: props.disabled }}
      disabled={props.disabled}
      onPress={props.onPress}
      className={
        props.selected
          ? "min-h-[64px] flex-row gap-item rounded-control border border-foreground bg-card p-inset active:opacity-70"
          : "min-h-[64px] flex-row gap-item rounded-control border border-border p-inset active:opacity-70"
      }
    >
      <View
        className={
          props.selected
            ? "mt-[2px] h-[20px] w-[20px] items-center justify-center rounded-full border-2 border-foreground"
            : "mt-[2px] h-[20px] w-[20px] rounded-full border-2 border-border"
        }
      >
        {props.selected ? <View className="h-[10px] w-[10px] rounded-full bg-foreground" /> : null}
      </View>
      <View className="flex-1 gap-inline">
        <View className="flex-row items-baseline justify-between gap-item">
          <Text className="flex-1 text-[17px] font-semibold leading-[22px]">{props.title}</Text>
          <Text className="text-[15px] font-semibold leading-[20px]">{props.price}</Text>
        </View>
        <Text className="text-[13px] leading-[18px] text-muted-foreground">{props.text}</Text>
      </View>
    </Pressable>
  );
}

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
  const [help, setHelp] = useState(false);
  const [move, setMove] = useState(false);
  const errors = useSignInLog().events.length;
  const storage = useStorageChoice();
  const server = useServerCopy();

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
          {t("storage.title")}
        </Text>
        <Text className="mt-stack text-[15px] leading-[20px] text-muted-foreground">{t("storage.intro")}</Text>
        <View accessibilityRole="radiogroup" className="mt-item gap-stack">
          <StorageOption
            selected={storage === "local"}
            disabled={server.busy}
            title={t("storage.local")}
            price={t("storage.localPrice")}
            text={t("storage.localText")}
            onPress={() => storage !== "local" && void server.remove()}
          />
          <StorageOption
            selected={storage === "server"}
            disabled={!backupOn || server.busy}
            title={t("storage.server")}
            price={t("storage.serverPrice")}
            text={t(backupOn ? "storage.serverText" : "storage.serverOff")}
            onPress={() => storage !== "server" && void server.save()}
          />
        </View>
        {backupOn ? (
          <View className="mt-item gap-stack">
            {storage === "server" ? (
              <Button onPress={server.save} disabled={server.busy} accessibilityState={{ disabled: server.busy, busy: server.busy }}>
                {server.busy ? t("backup.working") : t("backup.save")}
              </Button>
            ) : null}
            <Button
              variant="tinted"
              onPress={server.fetch}
              disabled={server.busy}
              accessibilityState={{ disabled: server.busy, busy: server.busy }}
            >
              {t("backup.restore")}
            </Button>
            <Text
              accessibilityLiveRegion="polite"
              className={
                server.notice?.bad
                  ? "text-[13px] leading-[18px] text-destructive"
                  : "text-[13px] leading-[18px] text-muted-foreground"
              }
            >
              {server.notice?.text ?? (storage === "server" ? t("storage.manual") : " ")}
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
