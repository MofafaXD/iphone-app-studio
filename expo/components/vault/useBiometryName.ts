import { useEffect, useState } from "react";
import { Platform } from "react-native";

import { useT } from "@/lib/i18n";
import { localAuth } from "@/lib/native";

/** What this phone's biometric check is called: Face ID, Touch ID or fingerprint. */
export function useBiometryName(): string {
  const t = useT();
  const [name, setName] = useState("Face ID");

  useEffect(() => {
    if (!localAuth) return;
    const { FACIAL_RECOGNITION, FINGERPRINT } = localAuth.AuthenticationType;
    const ios = Platform.OS === "ios";
    localAuth
      .supportedAuthenticationTypesAsync()
      .then((types) => {
        if (types.includes(FACIAL_RECOGNITION)) setName(ios ? "Face ID" : t("biometry.face"));
        else if (types.includes(FINGERPRINT)) setName(ios ? "Touch ID" : t("biometry.finger"));
        else if (!ios) setName(t("biometry.finger"));
      })
      .catch(() => {});
  }, [t]);

  return name;
}
