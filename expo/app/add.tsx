import { useRouter } from "expo-router";
import { useRef, useState } from "react";
import { ScrollView, type TextInputInstance, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { success } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { space } from "@/lib/theme";
import { isValidSecret } from "@/lib/totp";
import { useVault } from "@/lib/vault";

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
// What a scanned code could hold, for the simulated scan.
const scanned = [
  { service: "Klarna", user: "elin.lindqvist@gmail.com" },
  { service: "Dropbox", user: "elin@lindqvist.se" },
  { service: "Nordnet", user: "elin.lindqvist" },
];

function randomSecret(): string {
  let out = "";
  for (let i = 0; i < 24; i++) out += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
  return out;
}

export default function AddAccountScreen() {
  const router = useRouter();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const { accounts, addAccount } = useVault();
  const [service, setService] = useState("");
  const [user, setUser] = useState("");
  const [secret, setSecret] = useState("");
  const [tried, setTried] = useState(false);
  const userRef = useRef<TextInputInstance>(null);
  const secretRef = useRef<TextInputInstance>(null);

  const serviceMissing = service.trim().length === 0;
  const secretInvalid = !isValidSecret(secret);

  const scan = () => {
    const pick = scanned.find((s) => !accounts.some((a) => a.service === s.service)) ?? scanned[0];
    setService(pick.service);
    setUser(pick.user);
    setSecret(randomSecret());
    setTried(false);
  };

  const save = () => {
    setTried(true);
    if (serviceMissing || secretInvalid) return;
    const account = addAccount({ service, user, secret });
    success();
    router.back();
    toast.show({ message: `${account.service} tillagt`, symbol: "checkmark.circle.fill" });
  };

  return (
    <ScrollView
      className="bg-background"
      contentInsetAdjustmentBehavior="automatic"
      automaticallyAdjustKeyboardInsets
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[
        readable,
        { paddingHorizontal: space.margin, paddingTop: space.inset, paddingBottom: insets.bottom + space.margin },
      ]}
    >
      <Button variant="tinted" onPress={scan} className="min-h-[52px]">
        Skanna QR-kod
      </Button>
      <Text className="mt-stack text-center text-[13px] leading-[18px] text-muted-foreground">
        Simulerad skanning som fyller i ett exempelkonto.
      </Text>

      <View className="mt-group gap-inset">
        <Field label="Tjänst" error={tried && serviceMissing ? "Skriv vilken tjänst kontot hör till." : undefined}>
          <Input
            value={service}
            onChangeText={setService}
            placeholder="Till exempel Google"
            autoFocus
            autoCorrect={false}
            returnKeyType="next"
            onSubmitEditing={() => userRef.current?.focus()}
            className="text-[17px]"
          />
        </Field>
        <Field label="Konto eller e-post">
          <Input
            ref={userRef}
            value={user}
            onChangeText={setUser}
            placeholder="namn@exempel.se"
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
          label="Hemlig nyckel"
          error={
            tried && secretInvalid ? "Nyckeln ska vara minst 16 tecken och bara innehålla A–Z och 2–7." : undefined
          }
        >
          <Input
            ref={secretRef}
            value={secret}
            onChangeText={setSecret}
            placeholder="JBSW Y3DP EHPK 3PXP"
            autoCapitalize="characters"
            autoCorrect={false}
            returnKeyType="done"
            onSubmitEditing={save}
            className="text-[17px]"
          />
        </Field>
      </View>

      <Button onPress={save} className="mt-group min-h-[52px]">
        Lägg till
      </Button>
      <Button variant="ghost" onPress={() => router.back()} className="mt-stack">
        Avbryt
      </Button>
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
