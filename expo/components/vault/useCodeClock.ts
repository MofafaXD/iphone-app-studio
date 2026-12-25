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

/** The time in whole seconds, for accounts whose codes do not follow the shared 30-second clock; stands still when off. */
export function useSeconds(enabled: boolean): number {
  const [seconds, setSeconds] = useState(() => Math.floor(Date.now() / 1000));

  useEffect(() => {
    if (!enabled) return;
    let timer: ReturnType<typeof setTimeout>;
    const arm = () => {
      timer = setTimeout(() => {
        setSeconds(Math.floor(Date.now() / 1000));
        arm();
      }, 1000 - (Date.now() % 1000) + 20);
    };
    setSeconds(Math.floor(Date.now() / 1000));
    arm();
    return () => clearTimeout(timer);
  }, [enabled]);

  return seconds;
}
