import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { FlatList, Modal, Platform, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { askDiagnosis } from "@/lib/diagnosis";
import { useLanguage, useT } from "@/lib/i18n";
import { readable } from "@/lib/layout";
import { newSince, type SignInEvent } from "@/lib/signInLog";
import { clearSignInLog, saveDiagnosis, useSignInLog } from "@/lib/signInLogStore";
import { symbolProps } from "@/lib/symbols";
import { space, useThemeColors } from "@/lib/theme";

type Props = { visible: boolean; onClose: () => void };

/** The sign-ins that did not go through, and on request an AI-written cause and next steps for the new ones. */
export function Troubleshoot({ visible, onClose }: Props) {
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      {visible ? <Body onClose={onClose} /> : null}
    </Modal>
  );
}

function Body({ onClose }: { onClose: () => void }) {
  const c = useThemeColors();
  const t = useT();
  const language = useLanguage();
  const insets = useSafeAreaInsets();
  const { events, summarisedAt, diagnosis } = useSignInLog();
  const fresh = newSince(events, summarisedAt);
  const [status, setStatus] = useState<"idle" | "working" | "unavailable" | "busy" | "failed">("idle");

  const when = (at: number) =>
    new Date(at).toLocaleString(language === "sv" ? "sv-SE" : "en-GB", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });

  const ask = async () => {
    if (status === "working" || fresh.length === 0) return;
    setStatus("working");
    const result = await askDiagnosis(fresh, language);
    if (typeof result === "string") return setStatus(result);
    saveDiagnosis(result);
    setStatus("idle");
  };

  const header = (
    <View className="px-margin">
      <View className="flex-row items-center justify-between gap-item">
        <Text accessibilityRole="header" className="flex-1 text-[28px] font-bold leading-[34px]">
          {t("help.title")}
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
      <Text className="mt-stack text-[15px] leading-[22px] text-muted-foreground">{t("help.intro")}</Text>

      {status === "working" ? (
        <View accessibilityLabel={t("help.working")} className="mt-group gap-item">
          <View className="h-[14px] w-1/3 rounded-control bg-muted" />
          <View className="h-[18px] rounded-control bg-muted" />
          <View className="h-[18px] w-4/5 rounded-control bg-muted" />
          <View className="mt-stack h-[14px] w-1/3 rounded-control bg-muted" />
          <View className="h-[18px] w-11/12 rounded-control bg-muted" />
        </View>
      ) : diagnosis ? (
        <View className="mt-group gap-inset">
          <Part label={t("help.summary")}>{diagnosis.summary}</Part>
          <Part label={t("help.cause")}>{diagnosis.cause}</Part>
          <View className="gap-stack">
            <Text className="text-[13px] font-semibold leading-[18px] text-muted-foreground">{t("help.steps")}</Text>
            {diagnosis.steps.map((step, index) => (
              <View key={`${index}-${step}`} className="flex-row gap-item">
                <Text className="w-[20px] text-[17px] font-bold leading-[24px]">{index + 1}</Text>
                <Text className="flex-1 text-[17px] leading-[24px]">{step}</Text>
              </View>
            ))}
          </View>
          <Text className="text-[13px] leading-[18px] text-muted-foreground">
            {t("help.aiNote", { time: when(diagnosis.at) })}
          </Text>
        </View>
      ) : null}

      {events.length > 0 ? (
        <View className="mt-group gap-stack">
          <Button
            onPress={ask}
            disabled={status === "working" || fresh.length === 0}
            accessibilityState={{ disabled: status === "working" || fresh.length === 0, busy: status === "working" }}
            className={fresh.length === 0 ? "min-h-[52px] opacity-50" : "min-h-[52px]"}
          >
            {status === "working" ? t("help.working") : status === "idle" ? t("help.ask") : t("help.retry")}
          </Button>
          <Text
            accessibilityLiveRegion="polite"
            className={
              status === "idle" || status === "working"
                ? "text-[13px] leading-[18px] text-muted-foreground"
                : "text-[13px] leading-[18px] text-destructive"
            }
          >
            {status === "unavailable"
              ? t("help.unavailable")
              : status === "busy"
                ? t("help.busy")
                : status === "failed"
                  ? t("help.failed")
                  : fresh.length === 0
                    ? t("help.noNew")
                    : t(fresh.length === 1 ? "help.askNoteOne" : "help.askNote", { count: fresh.length })}
          </Text>
        </View>
      ) : null}

      {events.length > 0 ? (
        <Text accessibilityRole="header" className="mb-stack mt-group text-[22px] font-bold leading-[28px]">
          {t("help.recent")}
        </Text>
      ) : null}
    </View>
  );

  return (
    <View className="flex-1 bg-background">
      <FlatList<SignInEvent>
        data={events}
        keyExtractor={(event, index) => `${event.at}-${index}`}
        ListHeaderComponent={header}
        ItemSeparatorComponent={Separator}
        renderItem={({ item }) => (
          <View className="min-h-[56px] flex-row items-center gap-item px-margin py-item">
            <View className="flex-1">
              <Text className="text-[17px] leading-[22px]">{t(`err.${item.code}`)}</Text>
              <Text className="text-[13px] leading-[18px] text-muted-foreground">{when(item.at)}</Text>
            </View>
            {item.at > summarisedAt ? (
              <Text className="text-[13px] font-semibold leading-[18px]">{t("help.new")}</Text>
            ) : null}
          </View>
        )}
        ListEmptyComponent={
          <Text className="mt-group px-margin text-[17px] leading-[24px] text-muted-foreground">{t("help.empty")}</Text>
        }
        ListFooterComponent={
          events.length > 0 || diagnosis ? (
            <View className="mt-group px-margin">
              <Button variant="ghost" onPress={clearSignInLog}>
                {t("help.clear")}
              </Button>
            </View>
          ) : undefined
        }
        contentContainerStyle={[
          readable,
          {
            // A page sheet on iPhone already sits below the status bar.
            paddingTop: (Platform.OS === "ios" ? 0 : insets.top) + space.margin,
            paddingBottom: insets.bottom + space.group,
          },
        ]}
      />
    </View>
  );
}

function Part({ label, children }: { label: string; children: string }) {
  return (
    <View className="gap-inline">
      <Text className="text-[13px] font-semibold leading-[18px] text-muted-foreground">{label}</Text>
      <Text className="text-[17px] leading-[24px]">{children}</Text>
    </View>
  );
}

function Separator() {
  return <View className="ml-margin h-hairline bg-border" />;
}
