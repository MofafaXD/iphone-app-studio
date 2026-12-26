import { useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { FlatList, KeyboardAvoidingView, Platform, View } from "react-native";

import { useTabBarClearance } from "@/components/floating-tab-bar";
import { EmptyState, HeaderActions } from "@/components/native";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { CodeRow } from "@/components/vault/CodeRow";
import { CodeTimer } from "@/components/vault/CodeTimer";
import { useCodeClock, useSeconds } from "@/components/vault/useCodeClock";
import { useServerCopy } from "@/components/vault/useServerCopy";
import { backupOn } from "@/lib/backupFlow";
import { tick } from "@/lib/haptics";
import { useT } from "@/lib/i18n";
import { readable } from "@/lib/layout";
import { space } from "@/lib/theme";
import { PERIOD, settingsOf } from "@/lib/totp";
import { type Account, useVault } from "@/lib/vault";

export default function KoderScreen() {
  const router = useRouter();
  const toast = useToast();
  const t = useT();
  const clearance = useTabBarClearance();
  const { accounts, lock, removeAccount, restoreAccount, clearSamples, saveFailed, nextCode } = useVault();
  const server = useServerCopy();
  const counter = useCodeClock();
  // Accounts on the usual 30 seconds share one clock; only the others need the time by the second.
  const ownClock = useCallback((a: Account) => {
    const s = settingsOf(a);
    return s.type === "totp" && s.period !== PERIOD;
  }, []);
  const seconds = useSeconds(accounts.some(ownClock));
  const next = useCallback((account: Account) => nextCode(account.id), [nextCode]);
  const [query, setQuery] = useState("");

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return accounts;
    return accounts.filter((a) => a.service.toLowerCase().includes(q) || a.user.toLowerCase().includes(q));
  }, [accounts, query]);

  const remove = useCallback(
    (account: Account) => {
      const index = accounts.findIndex((a) => a.id === account.id);
      tick();
      removeAccount(account.id);
      toast.show({
        message: t("codes.removed", { service: account.service }),
        action: { label: t("undo"), onPress: () => restoreAccount(account, index) },
      });
    },
    [accounts, removeAccount, restoreAccount, toast, t],
  );

  const add = () => router.push("/add");
  const hasSamples = accounts.some((a) => a.sample);

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <HeaderActions
        actions={[
          { icon: "plus", label: t("codes.add"), onPress: add },
          { icon: "lock.fill", label: t("codes.lock"), onPress: lock },
        ]}
      />
      <FlatList
        data={shown}
        keyExtractor={(a) => a.id}
        renderItem={({ item }) => (
          <CodeRow account={item} now={ownClock(item) ? seconds : counter * PERIOD} onRemove={remove} onNext={next} />
        )}
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        ItemSeparatorComponent={Separator}
        contentContainerStyle={[
          readable,
          {
            flexGrow: 1,
            paddingTop: space.stack,
            paddingBottom: (Platform.OS === "web" ? clearance : 0) + space.group,
          },
        ]}
        ListHeaderComponent={
          accounts.length > 0 || saveFailed ? (
            <View className="gap-inset px-margin pb-stack">
              {saveFailed ? (
                <Text accessibilityRole="alert" className="text-[15px] leading-[20px] text-destructive">
                  {t("codes.saveFailed")}
                </Text>
              ) : null}
              {accounts.length > 0 ? (
                <>
                  <Input
                    value={query}
                    onChangeText={setQuery}
                    placeholder={t("codes.search")}
                    accessibilityLabel={t("codes.search")}
                    autoCapitalize="none"
                    autoCorrect={false}
                    clearButtonMode="while-editing"
                    returnKeyType="search"
                    className="text-[17px]"
                  />
                  <CodeTimer counter={counter} />
                </>
              ) : null}
            </View>
          ) : undefined
        }
        ListEmptyComponent={
          accounts.length === 0 ? (
            <View>
              <EmptyState
                title={t("codes.emptyTitle")}
                description={t("codes.emptyText")}
                action={{ label: t("codes.add"), onPress: add }}
              />
              {/* A new phone: the person's codes may be waiting on the server. */}
              {backupOn ? (
                <View className="mt-inset gap-stack px-margin">
                  <Text className="text-center text-[15px] leading-[20px] text-muted-foreground">
                    {server.notice?.text ?? t("backup.newPhone")}
                  </Text>
                  <Button
                    variant="tinted"
                    onPress={server.fetch}
                    disabled={server.busy}
                    accessibilityState={{ disabled: server.busy, busy: server.busy }}
                    className="min-h-[52px]"
                  >
                    {server.busy ? t("backup.working") : t("backup.restore")}
                  </Button>
                </View>
              ) : null}
            </View>
          ) : (
            <Text className="mt-group px-margin text-center text-[15px] text-muted-foreground">
              {t("codes.noMatch", { query: query.trim() })}
            </Text>
          )
        }
        ListFooterComponent={
          accounts.length > 0 ? (
            <View className="mt-group gap-item px-margin">
              <Button onPress={add} className="min-h-[52px]">
                {t("codes.add")}
              </Button>
              <Text className="text-center text-[13px] leading-[18px] text-muted-foreground">
                {t("codes.swipeTip")}
              </Text>
              {hasSamples ? (
                <View className="flex-row items-center justify-between gap-item">
                  <Text className="flex-1 text-[13px] leading-[18px] text-muted-foreground">{t("codes.samples")}</Text>
                  <Button variant="ghost" onPress={clearSamples}>
                    {t("codes.clearSamples")}
                  </Button>
                </View>
              ) : null}
            </View>
          ) : undefined
        }
      />
    </KeyboardAvoidingView>
  );
}

function Separator() {
  return <View className="ml-margin h-hairline bg-border" />;
}
