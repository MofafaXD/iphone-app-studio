import { useEffect, useState } from "react";
import { AppState } from "react-native";

import { counterAt, PERIOD } from "@/lib/totp";

/** The current 30-second window; changes exactly when the codes do, with one timer armed for the next boundary. */
export function useCodeClock(): number {
  const [counter, setCounter] = useState(() => counterAt(Date.now()));

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const arm = () => {
      const span = PERIOD * 1000;
      timer = setTimeout(() => {
        setCounter(counterAt(Date.now()));
        arm();
      }, span - (Date.now() % span) + 20);
    };
    arm();
    const sub = AppState.addEventListener("change", (state) => {
      if (state !== "active") return;
      clearTimeout(timer);
      setCounter(counterAt(Date.now()));
      arm();
    });
    return () => {
      clearTimeout(timer);
      sub.remove();
    };
  }, []);

  return counter;
}
