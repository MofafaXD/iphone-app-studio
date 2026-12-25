import { SymbolView } from "expo-symbols";
import { memo, useEffect, useMemo, useRef, useState } from "react";
import { Pressable, useWindowDimensions, View } from "react-native";
import Swipeable from "react-native-gesture-handler/ReanimatedSwipeable";

import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { success, tick } from "@/lib/haptics";
import { useT } from "@/lib/i18n";
import { clipboard } from "@/lib/native";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";
import { codeFor, groupCode, settingsOf } from "@/lib/totp";
import type { Account } from "@/lib/vault";

import { mono } from "./mono";

/** A copied code leaves the clipboard by itself after this long, where the phone can do that. */
const CLIPBOARD_SECONDS = 60;

type Props = {
  account: Account;
  /** The time in seconds, as fine as this account's codes need it. */
  now: number;
  onRemove: (account: Account) => void;
  onNext: (account: Account) => void;
};

/** One account as a line on the code card: tap to copy the code, swipe the line away to remove the account. */
export const CodeRow = memo(function CodeRow({ account, now, onRemove, onNext }: Props) {
  const c = useThemeColors();
  const toast = useToast();
  const t = useT();
  const { width } = useWindowDimensions();
  const [copied, setCopied] = useState(false);
  const reset = useRef<ReturnType<typeof setTimeout> | null>(null);
  const s = settingsOf(account);
  const counter = s.type === "hotp" ? s.counter : Math.floor(now / s.period);
  const code = useMemo(
    () => codeFor({ ...account, counter }, counter * s.period * 1000),
    // The code depends on nothing but these.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [account.secret, s.type, s.algorithm, s.digits, s.period, counter],
  );
  const left = s.period - (now % s.period);

  useEffect(() => () => {
    if (reset.current) clearTimeout(reset.current);
  }, []);

  const copy = async () => {
    if (!clipboard) {
      toast.show({ message: t("row.copyOldApp"), symbol: "exclamationmark.triangle" });
      return;
    }
    try {
      // The code stays on this phone, is hidden from clipboard previews, and is removed after a minute on iPhone.
      await clipboard.setStringAsync(code, {
        ios: { localOnly: true, expiresAt: new Date(Date.now() + CLIPBOARD_SECONDS * 1000) },
        android: { isSensitive: true },
      });
    } catch {
      toast.show({ message: t("row.copyFailed"), symbol: "exclamationmark.triangle" });
      return;
    }
    success();
    setCopied(true);
    if (reset.current) clearTimeout(reset.current);
    reset.current = setTimeout(() => setCopied(false), 1800);
  };

  return (
    <Swipeable
      friction={1}
      rightThreshold={72}
      overshootRight={false}
      onSwipeableWillOpen={() => tick()}
      onSwipeableOpen={() => onRemove(account)}
      childrenContainerStyle={{ backgroundColor: c.background }}
      renderRightActions={() => (
        <View
          style={{ width, backgroundColor: c.destructive }}
          className="flex-row items-center justify-end gap-inline px-margin"
        >
          <SymbolView
            {...symbolProps("trash")}
            size={20}
            tintColor={c.destructiveForeground}
            style={{ width: 20, height: 20 }}
          />
          <Text className="text-[17px] font-semibold" style={{ color: c.destructiveForeground }}>
            {t("row.remove")}
          </Text>
        </View>
      )}
    >
      <Pressable
        onPress={copy}
        accessibilityRole="button"
        accessibilityLabel={`${[account.service, account.user].filter(Boolean).join(", ")}. ${t("row.code", { code: code.split("").join(" ") })}`}
        accessibilityHint={t("row.hint")}
        accessibilityActions={[{ name: "delete", label: t("row.removeAccount") }]}
        onAccessibilityAction={(e) => {
          if (e.nativeEvent.actionName === "delete") onRemove(account);
        }}
        className="px-margin py-inset active:bg-secondary"
      >
        <Text className="text-[17px] font-semibold leading-[22px]" numberOfLines={1}>
          {account.service}
        </Text>
        {account.user ? (
          <Text className="text-[13px] leading-[18px] text-muted-foreground" numberOfLines={1}>
            {account.user}
          </Text>
        ) : null}
        {s.type === "hotp" ? (
          <Text className="text-[13px] leading-[18px] text-muted-foreground">{t("row.counter", { number: s.counter })}</Text>
        ) : s.period !== 30 ? (
          <Text className="text-[13px] leading-[18px] text-muted-foreground" style={{ fontVariant: ["tabular-nums"] }}>
            {t("row.newIn", { seconds: left })}
          </Text>
        ) : null}

        <View className="mt-stack flex-row items-center justify-between gap-item">
          <Text
            className={s.digits === 8 ? "text-[30px] leading-[46px]" : "text-[38px] leading-[46px]"}
            style={{ fontFamily: mono, fontWeight: "700", color: copied ? c.success : c.foreground }}
          >
            {groupCode(code)}
          </Text>
          <View className="flex-row items-center gap-stack">
            {s.type === "hotp" ? (
              <Pressable
                onPress={() => onNext(account)}
                accessibilityRole="button"
                accessibilityLabel={t("row.next")}
                hitSlop={4}
                className="min-h-[36px] min-w-[44px] items-center justify-center rounded-control bg-secondary active:opacity-60"
              >
                <SymbolView
                  {...symbolProps("arrow.clockwise")}
                  size={16}
                  tintColor={c.foreground}
                  style={{ width: 16, height: 16 }}
                />
              </Pressable>
            ) : null}
            <View className="min-h-[36px] flex-row items-center gap-inline rounded-control bg-secondary px-item">
              <SymbolView
                {...symbolProps(copied ? "checkmark" : "doc.on.doc")}
                size={16}
                tintColor={copied ? c.success : c.foreground}
                style={{ width: 16, height: 16 }}
              />
              <Text className="text-[15px] font-semibold" style={{ color: copied ? c.success : c.foreground }}>
                {copied ? t("row.copied") : t("row.copy")}
              </Text>
            </View>
          </View>
        </View>
      </Pressable>
    </Swipeable>
  );
});
