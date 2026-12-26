import { useEffect, useState } from "react";
import { AppState, Platform } from "react-native";

/** True from the moment the app leaves the foreground, so secrets can be hidden before the app switcher's picture. */
export function useAway(): boolean {
  const [away, setAway] = useState(false);
  useEffect(() => {
    if (Platform.OS === "web") return;
    const sub = AppState.addEventListener("change", (state) => setAway(state !== "active"));
    return () => sub.remove();
  }, []);
  return away;
}
