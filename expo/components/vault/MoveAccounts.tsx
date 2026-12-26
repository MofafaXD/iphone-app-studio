import { SymbolView } from "expo-symbols";
import qrcode from "qrcode-generator";
import { useMemo, useState } from "react";
import { Modal, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";

import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { faceCheck } from "@/lib/faceBindingFlow";
import { tick } from "@/lib/haptics";
import { useT } from "@/lib/i18n";
import { readable } from "@/lib/layout";
import { symbolProps } from "@/lib/symbols";
import { palette, space, useThemeColors } from "@/lib/theme";
import { exportCodes } from "@/lib/totp";
import { useVault } from "@/lib/vault";

import { useAway } from "./useAway";
import { useBiometryName } from "./useBiometryName";

type Props = { visible: boolean; onClose: () => void };

/** Moves the accounts to another phone: after a fresh biometric check, QR codes the other phone scans. */
export function MoveAccounts({ visible, onClose }: Props) {
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      {/* Mounted only while open, so the codes are dropped the moment the sheet closes. */}
      {visible ? <Body onClose={onClose} /> : null}
    </Modal>
  );
}

/** Ink on white whatever the appearance, with a quiet margin: that is what scanners read best. */
function Qr({ text, label }: { text: string; label: string }) {
  const { count, path } = useMemo(() => {
    const code = qrcode(0, "M");
    code.addData(text, "Byte");
    code.make();
    const modules = code.getModuleCount();
    let d = "";
    for (let row = 0; row < modules; row++)
      for (let col = 0; col < modules; col++) if (code.isDark(row, col)) d += `M${col} ${row}h1v1h-1z`;
    return { count: modules, path: d };
  }, [text]);
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={label}
      className="self-center rounded-control p-inset"
      style={{ backgroundColor: palette.light.background, width: "100%", maxWidth: 340, aspectRatio: 1 }}
    >
      <Svg width="100%" height="100%" viewBox={`0 0 ${count} ${count}`}>
        <Path d={path} fill={palette.light.foreground} />
      </Svg>
    </View>
  );
}

function Body({ onClose }: { onClose: () => void }) {
  const c = useThemeColors();
  const t = useT();
  const insets = useSafeAreaInsets();
  const biometry = useBiometryName();
  const away = useAway();
  const { accounts } = useVault();
  const [codes, setCodes] = useState<string[] | null>(null);
  const [index, setIndex] = useState(0);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const reveal = async () => {
    if (busy) return;
    tick();
    setNotice(null);
    setBusy(true);
    // The vault is already open, but the keys are only shown to the person the phone recognises right now.
    const result = await faceCheck({ prompt: t("move.prompt"), cancel: t("cancel") });
    setBusy(false);
    if (result === "ok") return setCodes(exportCodes(accounts));
    if (result === "cancelled") return;
    setNotice(
      result === "changed"
        ? t("lock.faceChanged", { biometry })
        : result === "not_set_up"
          ? t("lock.notSetUp")
          : result === "locked_out"
            ? t("lock.lockedOut")
            : result === "unavailable"
              ? t("lock.oldApp")
              : t("lock.notRecognised"),
    );
  };

  const steps = [t("move.step1"), t("move.step2"), t(codes && codes.length > 1 ? "move.step3Many" : "move.step3")];

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentContainerStyle={[
        readable,
        { paddingTop: space.margin, paddingBottom: insets.bottom + space.group, paddingHorizontal: space.margin },
      ]}
    >
      <View className="flex-row items-center justify-between gap-item">
        <Text accessibilityRole="header" className="flex-1 text-[28px] font-bold leading-[34px]">
          {t("move.title")}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("close")}
          onPress={onClose}
          className="min-h-[44px] min-w-[44px] items-center justify-center rounded-full bg-secondary active:opacity-60"
        >
          <SymbolView {...symbolProps("xmark")} size={16} tintColor={c.foreground} style={{ width: 16, height: 16 }} />
        </Pressable>
      </View>

      {accounts.length === 0 ? (
        <Text className="mt-group text-[17px] leading-[24px] text-muted-foreground">{t("move.empty")}</Text>
      ) : codes === null ? (
        <>
          <Text className="mt-stack text-[17px] leading-[24px]">{t("move.intro")}</Text>
          <Text className="mt-item text-[15px] leading-[22px] text-muted-foreground">{t("move.warning")}</Text>
          <Text className="mt-stack text-[15px] leading-[22px] text-muted-foreground">{t("move.keep")}</Text>
          <Button
            onPress={reveal}
            disabled={busy}
            accessibilityState={{ disabled: busy, busy }}
            className="mt-group min-h-[52px]"
          >
            {t("move.show")}
          </Button>
          <Text accessibilityLiveRegion="polite" className="mt-stack text-[13px] leading-[18px] text-destructive">
            {notice ?? " "}
          </Text>
        </>
      ) : (
        <>
          <View className="mt-inset">
            {away ? (
              <Text className="py-pause text-center text-[15px] leading-[22px] text-muted-foreground">
                {t("move.hidden")}
              </Text>
            ) : (
              <Qr text={codes[index] ?? ""} label={t("move.qrLabel")} />
            )}
          </View>
          {codes.length > 1 ? (
            <Text
              accessibilityLiveRegion="polite"
              className="mt-item text-center text-[15px] font-semibold leading-[20px]"
              style={{ fontVariant: ["tabular-nums"] }}
            >
              {t("move.count", { index: index + 1, count: codes.length })}
            </Text>
          ) : null}
          <View className="mt-inset gap-stack">
            {steps.map((step, i) => (
              <View key={step} className="flex-row gap-item">
                <Text className="w-[20px] text-[17px] font-bold leading-[24px]">{i + 1}</Text>
                <Text className="flex-1 text-[17px] leading-[24px]">{step}</Text>
              </View>
            ))}
          </View>
          <Text className="mt-inset text-[13px] leading-[18px] text-muted-foreground">{t("move.warning")}</Text>
          <View className="mt-group gap-stack">
            {index < codes.length - 1 ? (
              <Button onPress={() => setIndex(index + 1)} className="min-h-[52px]">
                {t("move.next")}
              </Button>
            ) : (
              <Button onPress={onClose} className="min-h-[52px]">
                {t("move.done")}
              </Button>
            )}
            {index > 0 ? (
              <Button variant="tinted" onPress={() => setIndex(index - 1)} className="min-h-[52px]">
                {t("move.previous")}
              </Button>
            ) : null}
          </View>
        </>
      )}
    </ScrollView>
  );
}
