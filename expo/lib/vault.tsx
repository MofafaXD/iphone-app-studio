import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { AppState, Platform } from "react-native";

import { secureStore } from "./native";
import { cleanSecret } from "./totp";

export type Account = {
  id: string;
  service: string;
  user: string;
  secret: string;
  sample?: boolean;
};
export type Device = { id: string; name: string; method: string; current?: boolean };

const STORE_KEY = "nyckel.vault.v1";
/** The vault locks itself this long after it was opened. */
export const AUTOLOCK_MINUTES = 5;

const sampleAccounts: Account[] = [
  {
    id: "s-google",
    service: "Google",
    user: "elin.lindqvist@gmail.com",
    secret: "JBSWY3DPEHPK3PXPJBSWY3DP",
    sample: true,
  },
  {
    id: "s-github",
    service: "GitHub",
    user: "elinlindqvist",
    secret: "KRSXG5CTMVRXEZLUKRSXG5CT",
    sample: true,
  },
  {
    id: "s-avanza",
    service: "Avanza",
    user: "elin.lindqvist",
    secret: "MFRGGZDFMZTWQ2LKMFRGGZDF",
    sample: true,
  },
  {
    id: "s-discord",
    service: "Discord",
    user: "elin#4471",
    secret: "ONSWG4TFOQ2DEMZVONSWG4TF",
    sample: true,
  },
  {
    id: "s-microsoft",
    service: "Microsoft",
    user: "elin@lindqvist.se",
    secret: "NBSWY3DPO5XXE3DENBSWY3DP",
    sample: true,
  },
];

const sampleDevices: Device[] = [
  { id: "d-iphone", name: "iPhone 15 Pro", method: "Biometri aktiv", current: true },
  { id: "d-windows", name: "Windows-dator", method: "Windows Hello" },
];

/** Devices a simulated BankID check can link, in the order they are offered. */
const linkable = [
  { name: "MacBook Air", method: "Touch ID" },
  { name: "iPad", method: "Face ID" },
  { name: "Jobbdator", method: "Windows Hello" },
];

type Stored = { accounts: Account[]; devices: Device[] };

async function read(): Promise<Stored | null> {
  const raw = secureStore
    ? await secureStore.getItemAsync(STORE_KEY)
    : await AsyncStorage.getItem(STORE_KEY);
  return raw ? (JSON.parse(raw) as Stored) : null;
}

async function write(value: Stored) {
  const raw = JSON.stringify(value);
  // Readable only while the phone is unlocked, and never copied to a backup or another device.
  if (secureStore)
    await secureStore.setItemAsync(STORE_KEY, raw, {
      keychainAccessible: secureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    });
  else await AsyncStorage.setItem(STORE_KEY, raw);
}

let nextId = 0;
const newId = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${nextId++}`;

type Vault = {
  unlocked: boolean;
  /** Reads the vault from the phone and opens it; false when it could not be read. */
  unlock: () => Promise<boolean>;
  lock: () => void;
  accounts: Account[];
  devices: Device[];
  addAccount: (input: { service: string; user: string; secret: string }) => Account;
  removeAccount: (id: string) => void;
  restoreAccount: (account: Account, index: number) => void;
  clearSamples: () => void;
  addDevice: () => Device;
  removeDevice: (id: string) => void;
};

const VaultContext = createContext<Vault | null>(null);

export function VaultProvider({ children }: { children: ReactNode }) {
  const [unlocked, setUnlocked] = useState(false);
  // The keys are in memory only while the vault is open: read on unlock, dropped on lock.
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [devices, setDevices] = useState<Device[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (loaded) write({ accounts, devices }).catch(() => {});
  }, [loaded, accounts, devices]);

  const lock = useCallback(() => {
    setUnlocked(false);
    setLoaded(false);
    setAccounts([]);
    setDevices([]);
  }, []);

  const unlock = useCallback(async () => {
    try {
      const stored = await read();
      setAccounts(stored?.accounts ?? sampleAccounts);
      setDevices(stored?.devices ?? sampleDevices);
      setLoaded(true);
      setUnlocked(true);
      return true;
    } catch {
      // A vault that cannot be read stays closed, so nothing is written over it.
      return false;
    }
  }, []);

  // Autolock: when the app leaves the screen, and a fixed time after it was opened.
  useEffect(() => {
    if (!unlocked) return;
    const timer = setTimeout(lock, AUTOLOCK_MINUTES * 60 * 1000);
    const sub =
      Platform.OS === "web"
        ? null
        : AppState.addEventListener("change", (state) => {
            if (state === "background") lock();
          });
    return () => {
      clearTimeout(timer);
      sub?.remove();
    };
  }, [unlocked, lock]);

  const value = useMemo<Vault>(
    () => ({
      unlocked,
      unlock,
      lock,
      accounts,
      devices,
      addAccount: ({ service, user, secret }) => {
        const account: Account = {
          id: newId("a"),
          service: service.trim(),
          user: user.trim(),
          secret: cleanSecret(secret),
        };
        setAccounts((list) => [account, ...list]);
        return account;
      },
      removeAccount: (id) => setAccounts((list) => list.filter((a) => a.id !== id)),
      restoreAccount: (account, index) =>
        setAccounts((list) => {
          if (list.some((a) => a.id === account.id)) return list;
          const next = [...list];
          next.splice(Math.min(index, next.length), 0, account);
          return next;
        }),
      clearSamples: () => setAccounts((list) => list.filter((a) => !a.sample)),
      addDevice: () => {
        const pick = linkable.find((d) => !devices.some((have) => have.name === d.name)) ?? {
          name: `Dator ${devices.length}`,
          method: "Windows Hello",
        };
        const device: Device = { id: newId("d"), ...pick };
        setDevices((list) => [...list, device]);
        return device;
      },
      removeDevice: (id) => setDevices((list) => list.filter((d) => d.id !== id)),
    }),
    [unlocked, unlock, lock, accounts, devices],
  );

  return <VaultContext.Provider value={value}>{children}</VaultContext.Provider>;
}

export function useVault(): Vault {
  const vault = useContext(VaultContext);
  if (!vault) throw new Error("useVault must be used inside VaultProvider");
  return vault;
}
