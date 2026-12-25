import { Stack } from "expo-router";

import { useT } from "@/lib/i18n";
import { useVaultStack } from "@/components/vault/useVaultStack";

export default function EnheterLayout() {
  const options = useVaultStack();
  const t = useT();
  return (
    <Stack screenOptions={options}>
      <Stack.Screen name="enheter" options={{ title: t("tabs.devices") }} />
    </Stack>
  );
}
