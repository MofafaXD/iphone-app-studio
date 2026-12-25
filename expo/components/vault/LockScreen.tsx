import { StatusBar } from "expo-status-bar";
import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { Platform, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Text } from "@/components/ui/Text";
import { bankIdCheck } from "@/lib/bankidFlow";
import { bindFace, faceCheck } from "@/lib/faceBindingFlow";
import { success, tick } from "@/lib/haptics";
import { useT } from "@/lib/i18n";
import { readable } from "@/lib/layout";
import { localAuth } from "@/lib/native";
import { symbolProps } from "@/lib/symbols";
import { deviceCheck } from "@/lib/unlock";
import { space, useThemeColors } from "@/lib/theme";
import { useVault } from "@/lib/vault";

import { useBiometryName } from "./useBiometryName";
import { VerifyModal } from "./VerifyModal";

const checkNotice = {
  unavailable: "lock.oldApp",
  not_set_up: "lock.notSetUp",
  locked_out: "lock.lockedOut",
  failed: "lock.notRecognised",
  changed: "lock.faceChanged",
} as const;

/** The closed vault, yellow as a key tag in either appearance: no fields, only the ways in. */
export function LockScreen() {
  const c = useThemeColors();
  const t = useT();
  const insets = useSafeAreaInsets();
  const { unlock } = useVault();
  const [standIn, setStandIn] = useState(false);
  const biometry = useBiometryName();
  const [notice, setNotice] = useState<string | null>(null);
  const [bankIdBusy, setBankIdBusy] = useState(false);

  // A vault from before BankID gets its BankID here, once, and only if the phone's own check agrees.
  const confirmOwner = async () => {
    const result = await deviceCheck(Platform.OS, localAuth, { prompt: t("lock.confirmOwner"), cancel: t("cancel") });
    if (result === "ok") return true;
    if (result !== "cancelled") setNotice(t(checkNotice[result], { biometry }));
    return false;
  };

  // The second way in: a fresh BankID check by the person the vault belongs to.
  const startBankId = async () => {
    tick();
    setNotice(null);
    setBankIdBusy(true);
    const result = await bankIdCheck(confirmOwner);
    setBankIdBusy(false);
    if (result === "cancelled") return;
    if (result === "unavailable") {
      setNotice(t(Platform.OS === "web" ? "bankid.phoneOnly" : "bankid.oldApp"));
    } else if (result === "wrong_person") {
      setNotice(t("lock.wrongPerson"));
    } else if (result === "failed") {
      setNotice(t("bankid.failed"));
    } else if (await unlock()) {
      // BankID is the way back in after a Face ID change, so it also ties the vault to the Face ID of today.
      void bindFace();
      success();
    } else {
      setNotice(t("lock.readFailed"));
    }
  };

  const startUnlock = async () => {
    tick();
    setNotice(null);
    // Quick view has no Face ID, so it shows a stand-in for the phone's prompt first.
    if (Platform.OS === "web") return setStandIn(true);
    await verifyAndOpen();
  };

  // On a phone the vault opens after the phone's biometric check, never its passcode.
  const verifyAndOpen = async () => {
    const result = await faceCheck({ prompt: t("lock.prompt"), cancel: t("cancel") });
    if (result === "cancelled") return;
    if (result !== "ok") {
      setNotice(t(checkNotice[result], { biometry }));
    } else if (await unlock()) {
      success();
    } else {
      setNotice(t("lock.readFailed"));
    }
  };

  return (
    <View
      className="flex-1 bg-key"
      style={{ paddingTop: insets.top + space.inset, paddingBottom: insets.bottom + space.margin }}
    >
      <StatusBar style="dark" />
      <View style={[{ flex: 1, paddingHorizontal: space.margin }, readable]}>
        <View className="flex-row items-center gap-stack">
          <SymbolView
            {...symbolProps("lock.fill")}
            size={16}
            tintColor={c.keyForeground}
            style={{ width: 16, height: 16 }}
          />
          <Text className="text-[15px] font-semibold leading-[20px] text-key-foreground">
            {t("lock.locked")}
          </Text>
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
            {t("lock.tagline")}
          </Text>
        </View>

        <View className="gap-item">
          <Pressable
            accessibilityRole="button"
            onPress={startUnlock}
            className="min-h-[56px] items-center justify-center rounded-control bg-key-foreground px-inset active:opacity-80"
          >
            <Text className="text-[17px] font-semibold text-key">{t("lock.unlockWith", { biometry })}</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: bankIdBusy, busy: bankIdBusy }}
            disabled={bankIdBusy}
            onPress={startBankId}
            className="min-h-[56px] items-center justify-center rounded-control px-inset py-stack active:opacity-70"
            style={{ borderWidth: 1.5, borderColor: c.keyForeground }}
          >
            <Text className="text-[17px] font-semibold text-key-foreground">
              {bankIdBusy ? t("bankid.waiting") : t("lock.unlockBankId")}
            </Text>
            <Text className="text-[13px] leading-[18px] text-key-foreground">{t("bankid.test")}</Text>
          </Pressable>
          {notice ? (
            <Text
              accessibilityLiveRegion="polite"
              className="text-center text-[15px] leading-[20px] text-key-foreground"
            >
              {notice}
            </Text>
          ) : null}
        </View>
      </View>

      <VerifyModal
        visible={standIn}
        onCancel={() => setStandIn(false)}
        onDone={() => {
          setStandIn(false);
          void verifyAndOpen();
        }}
      />
    </View>
  );
}
