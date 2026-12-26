import { StatusBar } from "expo-status-bar";
import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { Platform, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Text } from "@/components/ui/Text";
import { createWithBankId } from "@/lib/bankidFlow";
import { bindFace } from "@/lib/faceBindingFlow";
import { success, tick } from "@/lib/haptics";
import { useT } from "@/lib/i18n";
import { readable } from "@/lib/layout";
import { passPreviewSetup } from "@/lib/setupFlow";
import { useSignInLog } from "@/lib/signInLogStore";
import { symbolProps } from "@/lib/symbols";
import { space, useThemeColors } from "@/lib/theme";
import { useVault } from "@/lib/vault";

import { Troubleshoot } from "./Troubleshoot";
import { useBiometryName } from "./useBiometryName";

/** The first start: signing in with BankID creates the vault and links that BankID to it, for good. */
export function SetupScreen({ onDone }: { onDone: () => void }) {
  const c = useThemeColors();
  const t = useT();
  const insets = useSafeAreaInsets();
  const { unlock } = useVault();
  const biometry = useBiometryName();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const preview = Platform.OS === "web";
  const [help, setHelp] = useState(false);
  const hasErrors = useSignInLog().events.length > 0;

  const start = async () => {
    tick();
    setNotice(null);
    if (preview) {
      // Quick view cannot return from BankID to the app, so it only shows what the step looks like.
      passPreviewSetup();
    } else {
      setBusy(true);
      const result = await createWithBankId();
      setBusy(false);
      if (result === "cancelled") return;
      if (result !== "ok") return setNotice(t(result === "unavailable" ? "bankid.oldApp" : "bankid.failed"));
    }
    // The vault now exists for this person; if it cannot be opened right away the lock screen takes over.
    if (await unlock()) success();
    void bindFace();
    onDone();
  };

  const points = [t("setup.point1"), t("setup.point2", { biometry }), t("setup.point3")];

  return (
    <View className="flex-1 bg-key">
      <StatusBar style="dark" />
      <ScrollView
        contentContainerStyle={[
          readable,
          {
            flexGrow: 1,
            paddingTop: insets.top + space.inset,
            paddingBottom: insets.bottom + space.margin,
            paddingHorizontal: space.margin,
          },
        ]}
      >
        <Text className="text-[15px] font-semibold leading-[20px] text-key-foreground">{t("setup.kicker")}</Text>

        <View className="flex-1 justify-end pb-group pt-group">
          <Text
            accessibilityRole="header"
            className="text-[44px] leading-[50px] text-key-foreground"
            style={{ fontWeight: "900", letterSpacing: -1.5 }}
          >
            {t("setup.title")}
          </Text>
          <Text className="mt-item text-[17px] leading-[24px] text-key-foreground">{t("setup.text")}</Text>
          <View className="mt-inset gap-stack">
            {points.map((point) => (
              <View key={point} className="flex-row gap-stack">
                <SymbolView
                  {...symbolProps("checkmark")}
                  size={16}
                  tintColor={c.keyForeground}
                  style={{ width: 16, height: 16, marginTop: 3 }}
                />
                <Text className="flex-1 text-[15px] leading-[22px] text-key-foreground">{point}</Text>
              </View>
            ))}
          </View>
        </View>

        <View className="gap-item">
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: busy, busy }}
            disabled={busy}
            onPress={start}
            className="min-h-[56px] items-center justify-center rounded-control bg-key-foreground px-inset py-stack active:opacity-80"
          >
            <Text className="text-[17px] font-semibold text-key">
              {busy ? t("bankid.waiting") : t("setup.start")}
            </Text>
          </Pressable>
          <Text
            accessibilityLiveRegion="polite"
            className="text-center text-[13px] leading-[18px] text-key-foreground"
          >
            {notice ?? (preview ? t("setup.preview") : t("bankid.test"))}
          </Text>
          {hasErrors ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => setHelp(true)}
              className="min-h-[44px] items-center justify-center active:opacity-60"
            >
              <Text className="text-[15px] leading-[20px] text-key-foreground underline">{t("help.link")}</Text>
            </Pressable>
          ) : null}
        </View>
      </ScrollView>
      <Troubleshoot visible={help} onClose={() => setHelp(false)} />
    </View>
  );
}
