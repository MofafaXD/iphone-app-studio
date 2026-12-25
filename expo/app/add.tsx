import { useRouter } from "expo-router";
import { useRef, useState } from "react";
import { ScrollView, type TextInputInstance, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Scanner } from "@/components/vault/Scanner";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { success } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { camera } from "@/lib/native";
import { space } from "@/lib/theme";
import { isValidSecret, type ScannedAccount } from "@/lib/totp";
import { useVault } from "@/lib/vault";

export default function AddAccountScreen() {
  const router = useRouter();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const { addAccount } = useVault();
  const [scanning, setScanning] = useState(false);
  const [service, setService] = useState("");
  const [user, setUser] = useState("");
  const [secret, setSecret] = useState("");
  const [tried, setTried] = useState(false);
  const userRef = useRef<TextInputInstance>(null);
  const secretRef = useRef<TextInputInstance>(null);

  const serviceMissing = service.trim().length === 0;
  const secretInvalid = !isValidSecret(secret);

  const added = (input: { service: string; user: string; secret: string }) => {
    const account = addAccount(input);
    success();
    router.back();
    toast.show({ message: `${account.service} tillagt`, symbol: "checkmark.circle.fill" });
  };

  const scanned = (account: ScannedAccount) => {
    setScanning(false);
    added(account);
  };

  const save = () => {
    setTried(true);
    if (serviceMissing || secretInvalid) return;
    added({ service, user, secret });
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
      <Button
        variant="tinted"
        onPress={() => setScanning(true)}
        disabled={!camera}
        accessibilityState={{ disabled: !camera }}
        className={camera ? "min-h-[52px]" : "min-h-[52px] opacity-50"}
      >
        Skanna QR-kod
      </Button>
      <Text className="mt-stack text-center text-[13px] leading-[18px] text-muted-foreground">
        {camera
          ? "Eller skriv in nyckeln som tjänsten visar."
          : "Skanning kommer med nästa version av appen. Skriv in nyckeln så länge."}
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
