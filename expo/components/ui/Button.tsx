import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from "react-native";

import { useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

import { Text } from "./Text";

interface ButtonProps extends Omit<PressableProps, "style"> {
  // Use tinted for secondary actions, not outline.
  variant?: "default" | "tinted" | "ghost";
  children: string;
  style?: StyleProp<ViewStyle>;
}

const baseStyles = "min-h-[44px] items-center justify-center rounded-control px-4 py-3 active:opacity-70";

export function Button({ variant = "default", children, className, style, ...props }: ButtonProps) {
  const c = useThemeColors();
  // Solid grounds with the label colour set outright: a see-through tint left the label hard to read on a phone.
  const ground = variant === "default" ? c.primary : variant === "tinted" ? c.secondary : undefined;
  const ink = variant === "default" ? c.primaryForeground : c.foreground;
  return (
    <Pressable
      accessibilityRole="button"
      className={cn(baseStyles, className)}
      style={[ground ? { backgroundColor: ground } : null, variant === "tinted" ? { borderWidth: 1, borderColor: c.border } : null, style]}
      {...props}
    >
      <Text style={{ color: ink, fontWeight: variant === "ghost" ? "400" : "600" }}>{children}</Text>
    </Pressable>
  );
}
