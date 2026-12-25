import { useEffect, useState } from "react";
import { View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  ReduceMotion,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import { Text } from "@/components/ui/Text";
import { useT } from "@/lib/i18n";
import { useThemeColors } from "@/lib/theme";
import { PERIOD } from "@/lib/totp";

/** Every code changes at the same moment, so the time left is shown once, above the list. */
export function CodeTimer({ counter }: { counter: number }) {
  const c = useThemeColors();
  const t = useT();
  const left = useSharedValue(1);
  const [seconds, setSeconds] = useState(PERIOD);

  useEffect(() => {
    const span = PERIOD * 1000;
    const remaining = span - (Date.now() % span);
    left.value = remaining / span;
    // The countdown is information, so it keeps running under Reduce Motion.
    left.value = withTiming(0, { duration: remaining, easing: Easing.linear, reduceMotion: ReduceMotion.Never });
    return () => cancelAnimation(left);
  }, [counter, left]);

  useAnimatedReaction(
    () => Math.max(1, Math.ceil(left.value * PERIOD)),
    (now, before) => {
      if (now !== before) scheduleOnRN(setSeconds, now);
    },
  );

  const fill = useAnimatedStyle(() => ({ width: `${left.value * 100}%` }));

  return (
    <View accessible accessibilityRole="timer" accessibilityLabel={t("codes.newInSeconds", { seconds })}>
      <View className="flex-row items-baseline justify-between">
        <Text className="text-[13px] leading-[18px] text-muted-foreground">{t("codes.newIn")}</Text>
        <Text className="text-[13px] font-semibold leading-[18px]" style={{ fontVariant: ["tabular-nums"] }}>
          {seconds} s
        </Text>
      </View>
      <View className="mt-stack h-[4px] overflow-hidden rounded-full bg-secondary">
        <Animated.View style={[{ height: 4, borderRadius: 2, backgroundColor: c.foreground }, fill]} />
      </View>
    </View>
  );
}
