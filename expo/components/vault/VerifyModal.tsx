import { SymbolView } from "expo-symbols";
import { useEffect, useState } from "react";
import { ActivityIndicator, Modal, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { success } from "@/lib/haptics";
import { symbolProps } from "@/lib/symbols";
import { radius, space, useThemeColors } from "@/lib/theme";

import { QrCode } from "./QrCode";

export type VerifyMethod = "bankid" | "biometri";

type Props = {
  method: VerifyMethod | null;
  onDone: () => void;
  onCancel: () => void;
};

// Simulated checks: BankID is through after 1.5 seconds, biometrics almost at once.
const timing = { bankid: { verified: 1100, done: 1500 }, biometri: { verified: 550, done: 900 } } as const;

/** The simulated BankID or biometric check, rising from the bottom edge like the system's own prompt. */
export function VerifyModal({ method, onDone, onCancel }: Props) {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const [verified, setVerified] = useState(false);

  useEffect(() => {
    if (!method) return;
    setVerified(false);
    const t = timing[method];
    const first = setTimeout(() => {
      setVerified(true);
      success();
    }, t.verified);
    const second = setTimeout(onDone, t.done);
    return () => {
      clearTimeout(first);
      clearTimeout(second);
    };
    // onDone is read when the timer fires; restarting on its identity would restart the check.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [method]);

  const bankid = method === "bankid";

  return (
    <Modal visible={method !== null} transparent animationType="slide" statusBarTranslucent onRequestClose={onCancel}>
      <View style={{ flex: 1, justifyContent: "flex-end" }}>
        <Pressable
          accessibilityLabel="Avbryt"
          onPress={onCancel}
          className="bg-black/50"
          style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }}
        />
        <View
          style={{
            backgroundColor: c.background,
            borderTopLeftRadius: radius.hero,
            borderTopRightRadius: radius.hero,
            paddingTop: space.group,
            paddingHorizontal: space.margin,
            paddingBottom: insets.bottom + space.margin,
            alignItems: "center",
            gap: space.inset,
          }}
          accessibilityViewIsModal
        >
          {verified ? (
            <View style={{ height: bankid ? 200 : 96, alignItems: "center", justifyContent: "center" }}>
              <SymbolView
                {...symbolProps("checkmark.circle.fill")}
                size={88}
                tintColor={c.success}
                style={{ width: 88, height: 88 }}
              />
            </View>
          ) : bankid ? (
            <QrCode />
          ) : (
            <View style={{ height: 96, alignItems: "center", justifyContent: "center" }}>
              <SymbolView
                name={{ ios: "faceid", android: "face", web: "face" }}
                size={80}
                tintColor={c.foreground}
                style={{ width: 80, height: 80 }}
                animationSpec={{ effect: { type: "pulse" }, repeating: true }}
              />
            </View>
          )}

          <View style={{ alignItems: "center", gap: space.inline }}>
            <Text className="text-center text-[22px] font-bold leading-[28px]">
              {verified ? "Verifierad" : bankid ? "Starta BankID-appen" : "Face ID"}
            </Text>
            <Text className="text-center text-[15px] leading-[20px] text-muted-foreground">
              {verified
                ? "Valvet öppnas."
                : bankid
                  ? "Skanna QR-koden och legitimera dig."
                  : "Titta på skärmen för att låsa upp."}
            </Text>
          </View>

          <View style={{ minHeight: 44, alignSelf: "stretch", justifyContent: "center" }}>
            {verified ? null : bankid ? (
              <View className="flex-row items-center justify-center gap-stack">
                <ActivityIndicator color={c.foreground} />
                <Text className="text-[15px] text-muted-foreground">Väntar på BankID…</Text>
              </View>
            ) : null}
          </View>

          <Button variant="ghost" onPress={onCancel} className="self-stretch">
            Avbryt
          </Button>
        </View>
      </View>
    </Modal>
  );
}
