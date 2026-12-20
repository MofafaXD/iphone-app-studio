import { Text, View } from "react-native";

import { radius } from "@/lib/theme";

// One lightness and chroma, so no service shouts over another.
const hues = ["#5a8fd0", "#8c7bd1", "#4e9e7a", "#b08a3e", "#c76f8e", "#3f9ca6"];

/** A service's mark: its initial on a hue chosen from its name, the same every time. */
export function Monogram({ name, size = 40 }: { name: string; size?: number }) {
  const sum = [...name.toLowerCase()].reduce((total, char, i) => total + char.charCodeAt(0) * (i + 1), 0);
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: radius.control,
        backgroundColor: hues[sum % hues.length],
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Text style={{ fontSize: size * 0.45, fontWeight: "700", color: "#ffffff" }} allowFontScaling={false}>
        {name.trim().charAt(0).toUpperCase() || "?"}
      </Text>
    </View>
  );
}
