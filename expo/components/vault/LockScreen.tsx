import { StatusBar } from "expo-status-bar";
import { SymbolView } from "expo-symbols";
import { useEffect, useState } from "react";
import { Platform, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Text } from "@/components/ui/Text";
import { success, tick } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { localAuth } from "@/lib/native";
import { symbolProps } from "@/lib/symbols";
import { deviceCheck } from "@/lib/unlock";
import { space, useThemeColors } from "@/lib/theme";
import { useVault } from "@/lib/vault";

import { VerifyModal, type VerifyMethod } from "./VerifyModal";

/** The closed vault, yellow as a key tag in either appearance: no fields, only the two ways in. */
export function LockScreen() {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const { unlock } = useVault();
  const [method, setMethod] = useState<VerifyMethod | null>(null);

  const [biometry, setBiometry] = useState("Face ID");
  const [notice, setNotice] = useState<string | null>(null);

  // Name the check this phone really has.
  useEffect(() => {
    if (!localAuth) return;
    const { FACIAL_RECOGNITION, FINGERPRINT } = localAuth.AuthenticationType;
    localAuth
      .supportedAuthenticationTypesAsync()
      .then((types) => {
        if (types.includes(FACIAL_RECOGNITION)) return;
        if (types.includes(FINGERPRINT))
          setBiometry(Platform.OS === "ios" ? "Touch ID" : "fingeravtryck");
      })
      .catch(() => {});
  }, []);

  const start = (next: VerifyMethod) => {
    tick();
    setNotice(null);
    setMethod(next);
  };

  const startBiometry = async () => {
    // Quick view has no Face ID, so it shows the stand-in check first.
    if (Platform.OS === "web") return start("biometri");
    tick();
    setNotice(null);
    await verifyAndOpen();
  };

  // The only way in: on a phone the vault opens after the phone's own check, whichever button was used.
  const verifyAndOpen = async () => {
    const result = await deviceCheck(Platform.OS, localAuth);
    if (result === "cancelled") return;
    if (result === "unavailable") {
      setNotice(
        "Den här versionen av appen kan inte kontrollera vem du är. Uppdatera appen för att låsa upp.",
      );
    } else if (result === "not_set_up") {
      setNotice(`Slå på ${biometry} eller en kod i telefonens inställningar för att låsa upp här.`);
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
            onPress={() => start("bankid")}
            className="min-h-[56px] items-center justify-center rounded-control bg-key-foreground px-inset active:opacity-80"
          >
            <Text className="text-[17px] font-semibold text-key">Lås upp med BankID</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={startBiometry}
            className="min-h-[56px] items-center justify-center rounded-control bg-key-foreground/10 px-inset active:bg-key-foreground/20"
          >
            <Text className="text-[17px] font-semibold text-key-foreground">
              Lås upp med {biometry}
            </Text>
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
        method={method}
        onCancel={() => setMethod(null)}
        onDone={() => {
          setMethod(null);
          void verifyAndOpen();
        }}
      />
    </View>
  );
}
