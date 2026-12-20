import { Platform } from "react-native";

/** The face a machine prints a code in; used only for the codes themselves. */
export const mono = Platform.select({
  ios: "Menlo",
  android: "monospace",
  default: "ui-monospace, Menlo, Consolas, monospace",
});
