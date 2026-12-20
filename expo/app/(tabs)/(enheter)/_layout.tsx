import { Stack } from "expo-router";

import { useVaultStack } from "@/components/vault/useVaultStack";

export default function EnheterLayout() {
  const options = useVaultStack();
  return (
    <Stack screenOptions={options}>
      <Stack.Screen name="enheter" options={{ title: "Enheter" }} />
    </Stack>
  );
}
