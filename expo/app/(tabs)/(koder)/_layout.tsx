import { Stack } from "expo-router";

import { useVaultStack } from "@/components/vault/useVaultStack";

export default function KoderLayout() {
  const options = useVaultStack();
  return (
    <Stack screenOptions={options}>
      <Stack.Screen name="index" options={{ title: "Koder" }} />
    </Stack>
  );
}
