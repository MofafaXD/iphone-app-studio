import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { FlatList, Platform, View } from "react-native";

import { useTabBarClearance } from "@/components/floating-tab-bar";
import { HeaderActions } from "@/components/native";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { VerifyModal } from "@/components/vault/VerifyModal";
import { readable } from "@/lib/layout";
import { symbolProps } from "@/lib/symbols";
import { space, useThemeColors } from "@/lib/theme";
import { AUTOLOCK_MINUTES, type Device, useVault } from "@/lib/vault";

const principles = [
  "Zero-Knowledge: bara dina enheter kan läsa koderna.",
  "Inga lösenord lagras.",
  "BankID används enbart som nyckelvakt vid ny enhet och återställning.",
];

export default function EnheterScreen() {
  const c = useThemeColors();
  const toast = useToast();
  const clearance = useTabBarClearance();
  const { devices, addDevice, removeDevice, lock } = useVault();
  const [verifying, setVerifying] = useState(false);

  const linked = () => {
    setVerifying(false);
    const device = addDevice();
    toast.show({
      message: `${device.name} kopplad`,
      action: { label: "Ångra", onPress: () => removeDevice(device.id) },
    });
  };

  return (
    <>
      <HeaderActions actions={[{ icon: "lock.fill", label: "Lås valv", onPress: lock }]} />
      <FlatList
        data={devices}
        keyExtractor={(d) => d.id}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[
          readable,
          {
            paddingHorizontal: space.margin,
            paddingTop: space.stack,
            paddingBottom: (Platform.OS === "web" ? clearance : 0) + space.group,
          },
        ]}
        ListHeaderComponent={
          <Text accessibilityRole="header" className="mb-item text-[13px] font-semibold uppercase text-muted-foreground">
            Kopplade enheter
          </Text>
        }
        renderItem={({ item, index }) => (
          <DeviceRow device={item} first={index === 0} last={index === devices.length - 1} />
        )}
        ListFooterComponent={
          <View>
            <Button variant="tinted" onPress={() => setVerifying(true)} className="mt-item min-h-[52px]">
              Lägg till dator eller enhet
            </Button>
            <Text className="mt-stack text-center text-[13px] leading-[18px] text-muted-foreground">
              Kräver verifiering med BankID.
            </Text>

            <View className="mt-group rounded-card border-hairline border-white/10 bg-card p-inset">
              <View className="flex-row items-center gap-stack">
                <SymbolView
                  {...symbolProps("lock.fill")}
                  size={20}
                  tintColor={c.success}
                  style={{ width: 20, height: 20 }}
                />
                <Text className="flex-1 text-[17px] font-semibold leading-[22px]">Så skyddas ditt valv</Text>
              </View>
              <View className="mt-item gap-stack">
                {principles.map((line) => (
                  <View key={line} className="flex-row gap-stack">
                    <SymbolView
                      {...symbolProps("checkmark")}
                      size={16}
                      tintColor={c.success}
                      style={{ width: 16, height: 16, marginTop: 2 }}
                    />
                    <Text className="flex-1 text-[15px] leading-[20px] text-muted-foreground">{line}</Text>
                  </View>
                ))}
              </View>
            </View>

            <Text className="mt-inset text-center text-[13px] leading-[18px] text-muted-foreground">
              Valvet låses automatiskt efter {AUTOLOCK_MINUTES} minuter och när du lämnar appen.
            </Text>
          </View>
        }
      />
      <VerifyModal method={verifying ? "bankid" : null} onCancel={() => setVerifying(false)} onDone={linked} />
    </>
  );
}

function DeviceRow({ device, first, last }: { device: Device; first: boolean; last: boolean }) {
  const c = useThemeColors();
  const phone = /iphone|ipad/i.test(device.name);
  return (
    <View
      className="bg-card px-inset"
      style={{
        borderTopLeftRadius: first ? 22 : 0,
        borderTopRightRadius: first ? 22 : 0,
        borderBottomLeftRadius: last ? 22 : 0,
        borderBottomRightRadius: last ? 22 : 0,
      }}
    >
      <View className="min-h-[64px] flex-row items-center gap-item py-item">
        <SymbolView
          {...symbolProps(phone ? "iphone" : "tv", { android: phone ? "smartphone" : "computer" })}
          size={24}
          tintColor={c.foreground}
          style={{ width: 24, height: 24 }}
        />
        <View className="flex-1">
          <Text className="text-[17px] leading-[22px]">{device.name}</Text>
          <Text className="text-[13px] leading-[18px] text-muted-foreground">
            {device.current ? `Den här enheten, ${device.method.toLowerCase()}` : device.method}
          </Text>
        </View>
        <View className="flex-row items-center gap-inline">
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: c.success }} />
          <Text className="text-[13px] font-semibold text-success">Verifierad</Text>
        </View>
      </View>
      {last ? null : <View className="ml-[36px] h-hairline bg-border" />}
    </View>
  );
}
