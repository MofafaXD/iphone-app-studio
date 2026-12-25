import { SymbolView } from "expo-symbols";
import { useRef, useState } from "react";
import { Linking, Modal, Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useT } from "@/lib/i18n";
import { camera } from "@/lib/native";
import { symbolProps } from "@/lib/symbols";
import { palette, space, useThemeColors } from "@/lib/theme";
import { parseScan, type ScannedAccount } from "@/lib/totp";

type Props = { visible: boolean; onClose: () => void; onScanned: (accounts: ScannedAccount[]) => void };

// Over the camera picture the controls are light in either appearance.
const onPicture = palette.dark.foreground;

/** The camera, full screen, reading the QR code a service shows when two-step sign-in is turned on. */
export function Scanner({ visible, onClose, onScanned }: Props) {
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="fullScreen" onRequestClose={onClose}>
      {visible && camera ? <ScannerBody cam={camera} onClose={onClose} onScanned={onScanned} /> : null}
    </Modal>
  );
}

function ScannerBody({ cam, onClose, onScanned }: Omit<Props, "visible"> & { cam: NonNullable<typeof camera> }) {
  const c = useThemeColors();
  const t = useT();
  const insets = useSafeAreaInsets();
  const [permission, requestPermission] = cam.useCameraPermissions();
  const [hint, setHint] = useState<string | null>(null);
  const last = useRef("");
  const done = useRef(false);

  const read = (data: string) => {
    if (done.current || data === last.current) return;
    last.current = data;
    const result = parseScan(data);
    if (result === "unknown") setHint(t("scan.unknown"));
    else if (result === "unsupported") setHint(t("scan.unsupported"));
    else {
      done.current = true;
      onScanned(result);
    }
  };

  if (!permission?.granted) {
    const blocked = permission ? !permission.canAskAgain : false;
    return (
      <View
        className="flex-1 bg-background"
        style={{
          paddingTop: insets.top + space.group,
          paddingBottom: insets.bottom + space.margin,
          paddingHorizontal: space.margin,
        }}
      >
        {permission ? (
          <>
            <View className="flex-1 justify-center gap-item">
              <SymbolView
                {...symbolProps("qrcode")}
                size={56}
                tintColor={c.foreground}
                style={{ width: 56, height: 56 }}
              />
              <Text accessibilityRole="header" className="text-[28px] font-bold leading-[34px]">
                {blocked ? t("scan.blockedTitle") : t("scan.title")}
              </Text>
              <Text className="text-[17px] leading-[22px] text-muted-foreground">
                {blocked ? t("scan.blockedText") : t("scan.text")}
              </Text>
            </View>
            {blocked ? (
              <Button onPress={() => Linking.openSettings().catch(() => {})} className="min-h-[52px]">
                {t("scan.openSettings")}
              </Button>
            ) : (
              <Button onPress={() => requestPermission().catch(() => {})} className="min-h-[52px]">
                {t("continue")}
              </Button>
            )}
            <Button variant="ghost" onPress={onClose} className="mt-stack">
              {t("scan.byHand")}
            </Button>
          </>
        ) : null}
      </View>
    );
  }

  return (
    <View className="flex-1 bg-black">
      <cam.CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
        onBarcodeScanned={({ data }) => read(data)}
      />
      <View style={{ paddingTop: insets.top + space.stack, paddingHorizontal: space.inset }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("close")}
          onPress={onClose}
          className="min-h-[44px] min-w-[44px] items-center justify-center self-start rounded-full bg-black/60 active:bg-black/80"
        >
          <SymbolView {...symbolProps("xmark")} size={18} tintColor={onPicture} style={{ width: 18, height: 18 }} />
        </Pressable>
      </View>
      <View className="flex-1" />
      <View
        className="bg-black/60"
        style={{ paddingTop: space.inset, paddingHorizontal: space.margin, paddingBottom: insets.bottom + space.inset }}
      >
        <Text accessibilityLiveRegion="polite" className="text-center text-[17px] font-semibold leading-[22px] text-white">
          {hint ?? t("scan.aim")}
        </Text>
      </View>
    </View>
  );
}
