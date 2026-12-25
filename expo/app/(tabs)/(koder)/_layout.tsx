import { Stack } from "expo-router";

import { useT } from "@/lib/i18n";
import { useVaultStack } from "@/components/vault/useVaultStack";

export default function KoderLayout() {
  const options = useVaultStack();
  const t = useT();
  return (
    <Stack screenOptions={options}>
      <Stack.Screen name="index" options={{ title: t("tabs.codes") }} />
    </Stack>
  );
}
