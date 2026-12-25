import { SymbolView } from "expo-symbols";
import { useEffect, useState } from "react";
import { Modal, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { success } from "@/lib/haptics";
import { useT } from "@/lib/i18n";
import { symbolProps } from "@/lib/symbols";
import { radius, space, useThemeColors } from "@/lib/theme";

type Props = { visible: boolean; onDone: () => void; onCancel: () => void };

/** Quick view has no Face ID, so it shows this stand-in for the phone's own prompt. Never shown on a phone. */
export function VerifyModal({ visible, onDone, onCancel }: Props) {
  const c = useThemeColors();
  const t = useT();
  const insets = useSafeAreaInsets();
  const [verified, setVerified] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setVerified(false);
    const first = setTimeout(() => {
      setVerified(true);
      success();
    }, 550);
    const second = setTimeout(onDone, 900);
    return () => {
      clearTimeout(first);
      clearTimeout(second);
    };
    // onDone is read when the timer fires; restarting on its identity would restart the check.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  return (
    <Modal visible={visible} transparent animationType="slide" statusBarTranslucent onRequestClose={onCancel}>
      <View style={{ flex: 1, justifyContent: "flex-end" }}>
        <Pressable
          accessibilityLabel={t("cancel")}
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
          <View style={{ height: 96, alignItems: "center", justifyContent: "center" }}>
            {verified ? (
              <SymbolView
                {...symbolProps("checkmark.circle.fill")}
                size={88}
                tintColor={c.success}
                style={{ width: 88, height: 88 }}
              />
            ) : (
              <SymbolView
                name={{ ios: "faceid", android: "face", web: "face" }}
                size={80}
                tintColor={c.foreground}
                style={{ width: 80, height: 80 }}
                animationSpec={{ effect: { type: "pulse" }, repeating: true }}
              />
            )}
          </View>

          <View style={{ alignItems: "center", gap: space.inline }}>
            <Text className="text-center text-[22px] font-bold leading-[28px]">
              {verified ? t("verify.done") : "Face ID"}
            </Text>
            <Text className="text-center text-[15px] leading-[20px] text-muted-foreground">
              {verified ? t("verify.opening") : t("verify.look")}
            </Text>
          </View>

          <Button variant="ghost" onPress={onCancel} className="self-stretch">
            {t("cancel")}
          </Button>
        </View>
      </View>
    </Modal>
  );
}
