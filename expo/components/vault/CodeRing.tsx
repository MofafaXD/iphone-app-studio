import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  ReduceMotion,
  useAnimatedProps,
  useAnimatedReaction,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import Svg, { Circle } from "react-native-svg";
import { scheduleOnRN } from "react-native-worklets";

import { PERIOD } from "@/lib/totp";
import { useThemeColors } from "@/lib/theme";

const SIZE = 40;
const STROKE = 3;
const R = (SIZE - STROKE) / 2;
const AROUND = 2 * Math.PI * R;

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/** The time a code has left, draining; `counter` restarts it when a new code begins. */
export function CodeRing({ counter }: { counter: number }) {
  const c = useThemeColors();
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

  const arc = useAnimatedProps(() => ({ strokeDashoffset: AROUND * (1 - left.value) }));

  return (
    <View
      style={styles.box}
      accessible
      accessibilityRole="timer"
      accessibilityLabel={`${seconds} sekunder kvar`}
    >
      <Svg width={SIZE} height={SIZE} style={styles.fromTop}>
        <Circle cx={SIZE / 2} cy={SIZE / 2} r={R} stroke={c.foreground} strokeOpacity={0.12} strokeWidth={STROKE} fill="none" />
        <AnimatedCircle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={R}
          stroke={c.primary}
          strokeWidth={STROKE}
          strokeLinecap="round"
          strokeDasharray={`${AROUND} ${AROUND}`}
          fill="none"
          animatedProps={arc}
        />
      </Svg>
      <Text style={[styles.seconds, { color: c.foreground }]} allowFontScaling={false}>
        {seconds}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { width: SIZE, height: SIZE, alignItems: "center", justifyContent: "center" },
  fromTop: { position: "absolute", transform: [{ rotate: "-90deg" }] },
  seconds: { fontSize: 13, fontWeight: "600", fontVariant: ["tabular-nums"] },
});
