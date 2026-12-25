import { StatusBar } from "expo-status-bar";
import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { Platform, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Text } from "@/components/ui/Text";
import { bankIdCheck } from "@/lib/bankidFlow";
import { success, tick } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { localAuth } from "@/lib/native";
import { symbolProps } from "@/lib/symbols";
import { deviceCheck } from "@/lib/unlock";
import { space, useThemeColors } from "@/lib/theme";
import { useVault } from "@/lib/vault";

import { useBiometryName } from "./useBiometryName";
import { VerifyModal } from "./VerifyModal";

/** The closed vault, yellow as a key tag in either appearance: no fields, only the ways in. */
export function LockScreen() {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const { unlock } = useVault();
  const [standIn, setStandIn] = useState(false);
  const biometry = useBiometryName();
  const [notice, setNotice] = useState<string | null>(null);
  const [bankIdBusy, setBankIdBusy] = useState(false);

  // The second way in: a fresh BankID check by the person who linked their BankID while the vault was open.
  const startBankId = async () => {
    tick();
    setNotice(null);
    setBankIdBusy(true);
    const result = await bankIdCheck();
    setBankIdBusy(false);
    if (result === "cancelled") return;
    if (result === "unavailable") {
      setNotice(
        Platform.OS === "web"
          ? "BankID går bara att använda i appen på telefonen."
          : "Den här versionen av appen har inte BankID. Uppdatera appen.",
      );
    } else if (result === "not_linked") {
      setNotice(`Inget BankID är kopplat än. Lås upp med ${biometry} och koppla ditt BankID under Enheter.`);
    } else if (result === "wrong_person") {
      setNotice("Det BankID:t är inte kopplat till det här valvet.");
    } else if (result === "failed") {
      setNotice("BankID-kontrollen gick inte igenom. Försök igen.");
    } else if (await unlock()) {
      success();
    } else {
      setNotice("Det gick inte att läsa valvet. Försök igen.");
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
    const result = await deviceCheck(Platform.OS, localAuth);
    if (result === "cancelled") return;
    if (result === "unavailable") {
      setNotice(
        "Den här versionen av appen kan inte kontrollera vem du är. Uppdatera appen för att låsa upp.",
      );
    } else if (result === "not_set_up") {
      setNotice(
        "Slå på Face ID eller Touch ID i telefonens inställningar. Valvet öppnas inte med telefonens kod.",
      );
    } else if (result === "locked_out") {
      setNotice("För många försök. Lås telefonen, lås upp den igen och försök sedan på nytt.");
    } else if (result === "failed") {
      setNotice("Det gick inte att känna igen dig. Försök igen.");
    } else if (await unlock()) {
      success();
    } else {
      setNotice("Det gick inte att läsa valvet. Försök igen.");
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
            Valvet är låst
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
            Dina tvåstegskoder. Inga lösenord, inga SMS-koder.
          </Text>
        </View>

        <View className="gap-item">
          <Pressable
            accessibilityRole="button"
            onPress={startUnlock}
            className="min-h-[56px] items-center justify-center rounded-control bg-key-foreground px-inset active:opacity-80"
          >
            <Text className="text-[17px] font-semibold text-key">Lås upp med {biometry}</Text>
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
              {bankIdBusy ? "Väntar på BankID…" : "Lås upp med BankID"}
            </Text>
            <Text className="text-[13px] leading-[18px] text-key-foreground">Testmiljö</Text>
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
