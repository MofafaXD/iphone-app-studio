import { useRouter } from "expo-router";
import { useRef, useState } from "react";
import { ScrollView, type TextInputInstance, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { SegmentedControl } from "@/components/native";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Scanner } from "@/components/vault/Scanner";
import { useAway } from "@/components/vault/useAway";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { success } from "@/lib/haptics";
import { useT } from "@/lib/i18n";
import { readable } from "@/lib/layout";
import { camera } from "@/lib/native";
import { space } from "@/lib/theme";
import { type Algorithm, isValidSecret, type OtpType, PERIOD, type ScannedAccount } from "@/lib/totp";
import { type NewAccount, sameAccount, useVault } from "@/lib/vault";
import { freeName } from "@/lib/vaultData";

const algorithms: { label: string; value: Algorithm }[] = [
  { label: "SHA-1", value: "SHA1" },
  { label: "SHA-256", value: "SHA256" },
  { label: "SHA-512", value: "SHA512" },
];

export default function AddAccountScreen() {
  const router = useRouter();
  const toast = useToast();
  const t = useT();
  const types: { label: string; value: OtpType }[] = [
    { label: t("add.timeBased"), value: "totp" },
    { label: t("add.counterBased"), value: "hotp" },
  ];
  const digitChoices: { label: string; value: "6" | "8" }[] = [
    { label: t("add.digits", { digits: 6 }), value: "6" },
    { label: t("add.digits", { digits: 8 }), value: "8" },
  ];
  const insets = useSafeAreaInsets();
  // The sheet lies above the cover the rest of the app gets, so it hides its own fields in the app switcher.
  const away = useAway();
  const { accounts, addAccount, addAccounts, touch } = useVault();
  const [scanning, setScanning] = useState(false);
  const [service, setService] = useState("");
  const [user, setUser] = useState("");
  const [secret, setSecret] = useState("");
  const [tried, setTried] = useState(false);
  const [fromScan, setFromScan] = useState(false);
  const [type, setType] = useState<OtpType>("totp");
  const [algorithm, setAlgorithm] = useState<Algorithm>("SHA1");
  const [digits, setDigits] = useState<"6" | "8">("6");
  // Read from a QR code only: how long a code lasts, and where a counter-based account starts.
  const [period, setPeriod] = useState(PERIOD);
  const [counter, setCounter] = useState(0);
  const [more, setMore] = useState(false);
  const userRef = useRef<TextInputInstance>(null);
  const secretRef = useRef<TextInputInstance>(null);

  const serviceMissing = service.trim().length === 0;
  const secretInvalid = !isValidSecret(secret);
  const draft: NewAccount = {
    service,
    user,
    secret,
    ...(type === "hotp" ? { type, counter } : period !== PERIOD ? { period } : {}),
    ...(algorithm !== "SHA1" ? { algorithm } : {}),
    ...(digits === "8" ? { digits: 8 as const } : {}),
  };
  const duplicate = !secretInvalid && accounts.some((a) => sameAccount(a, draft));
  // Another key under a name that is already used: warned about once, then saved with a number after the name.
  const name = freeName(service, user, accounts);
  const nameTaken = !serviceMissing && name !== service.trim();
  const [warnedFor, setWarnedFor] = useState<string | null>(null);
  const warned = nameTaken && warnedFor === name;

  const added = (input: NewAccount) => {
    const account = addAccount(input);
    success();
    router.back();
    toast.show({ message: t("add.added", { service: account.service }), symbol: "checkmark.circle.fill" });
  };

  // A scanned code fills the form, so the name can be checked before the account is saved.
  const scanned = (found: ScannedAccount[]) => {
    setScanning(false);
    touch();
    // Several at once is Google Authenticator's export: they go straight in, and the ones already here are skipped.
    if (found.length > 1) {
      const count = addAccounts(found);
      success();
      router.back();
      toast.show({
        message: count === 0 ? t("add.allExisted") : count === 1 ? t("add.oneAdded") : t("add.manyAdded", { count }),
        symbol: "checkmark.circle.fill",
      });
      return;
    }
    const account = found[0];
    setType(account.type ?? "totp");
    setAlgorithm(account.algorithm ?? "SHA1");
    setDigits(account.digits === 8 ? "8" : "6");
    setPeriod(account.period ?? PERIOD);
    setCounter(account.counter ?? 0);
    setMore(Boolean(account.type || account.algorithm || account.digits));
    setService(account.service);
    setUser(account.user);
    setSecret(account.secret);
    setFromScan(true);
    setTried(false);
  };

  const save = () => {
    setTried(true);
    if (serviceMissing || secretInvalid || duplicate) return;
    if (nameTaken && !warned) return setWarnedFor(name);
    added({ ...draft, service: name });
  };

  return (
    <ScrollView
      className="bg-background"
      style={{ opacity: away ? 0 : 1 }}
      contentInsetAdjustmentBehavior="automatic"
      automaticallyAdjustKeyboardInsets
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[
        readable,
        { paddingHorizontal: space.margin, paddingTop: space.group, paddingBottom: insets.bottom + space.margin },
      ]}
    >
      <Text accessibilityRole="header" className="mb-inset text-center text-[17px] font-semibold leading-[22px]">
        {t("add.title")}
      </Text>
      <Button
        variant="tinted"
        onPress={() => setScanning(true)}
        disabled={!camera}
        accessibilityState={{ disabled: !camera }}
        className={camera ? "min-h-[52px]" : "min-h-[52px] opacity-50"}
      >
        {t("add.scan")}
      </Button>
      <Text className="mt-stack text-center text-[13px] leading-[18px] text-muted-foreground">
        {fromScan
          ? t("add.scanRead")
          : camera
          ? t("add.orType")
          : t("add.scanLater")}
      </Text>

      <View className="mt-group gap-inset">
        <Field label={t("add.service")} error={
            tried && serviceMissing
              ? t("add.serviceMissing")
              : warned
                ? t("add.nameTaken", { taken: service.trim(), name })
                : undefined
          }>
          <Input
            value={service}
            onChangeText={(text) => {
              touch();
              setService(text);
            }}
            placeholder={t("add.servicePlaceholder")}
            autoCorrect={false}
            returnKeyType="next"
            onSubmitEditing={() => userRef.current?.focus()}
            className="text-[17px]"
          />
        </Field>
        <Field label={t("add.user")}>
          <Input
            ref={userRef}
            value={user}
            onChangeText={(text) => {
              touch();
              setUser(text);
            }}
            placeholder={t("add.userPlaceholder")}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            textContentType="username"
            returnKeyType="next"
            onSubmitEditing={() => secretRef.current?.focus()}
            className="text-[17px]"
          />
        </Field>
        <Field
          label={t("add.secret")}
          error={
            !tried
              ? undefined
              : secretInvalid
                ? t("add.secretInvalid")
                : duplicate
                  ? t("add.duplicate")
                  : undefined
          }
        >
          <Input
            ref={secretRef}
            value={secret}
            onChangeText={(text) => {
              touch();
              setSecret(text);
            }}
            placeholder="JBSW Y3DP EHPK 3PXP"
            autoCapitalize="characters"
            autoCorrect={false}
            // The keyboard must not learn or suggest the key.
            autoComplete="off"
            spellCheck={false}
            returnKeyType="done"
            onSubmitEditing={save}
            className="text-[17px]"
          />
        </Field>
      </View>

      {more ? (
        <View className="mt-group gap-item">
          <Text className="text-[13px] leading-[18px] text-muted-foreground">
            {t("add.moreHelp")}
          </Text>
          <SegmentedControl options={types} value={type} onChange={setType} />
          <SegmentedControl options={algorithms} value={algorithm} onChange={setAlgorithm} />
          <SegmentedControl options={digitChoices} value={digits} onChange={setDigits} />
        </View>
      ) : (
        <Button variant="ghost" onPress={() => setMore(true)} className="mt-stack">
          {t("add.more")}
        </Button>
      )}

      <Button onPress={save} className="mt-group min-h-[52px]">
        {warned ? t("add.submitAs", { name }) : t("add.submit")}
      </Button>
      <Button variant="ghost" onPress={() => router.back()} className="mt-stack">
        {t("cancel")}
      </Button>
      {camera ? <Scanner visible={scanning} onClose={() => setScanning(false)} onScanned={scanned} /> : null}
    </ScrollView>
  );
}

function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <View className="gap-stack">
      <Text className="text-[15px] font-semibold leading-[20px]">{label}</Text>
      {children}
      {error ? <Text className="text-[13px] leading-[18px] text-destructive">{error}</Text> : null}
    </View>
  );
}
