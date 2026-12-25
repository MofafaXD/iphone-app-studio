import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { AppState, Platform } from "react-native";

import { secureStore } from "./native";
import { cleanSecret } from "./totp";
import { type Account, openVault } from "./vaultData";

export type { Account };

const STORE_KEY = "nyckel.vault.v1";
/** The vault locks itself this long after it was opened. */
export const AUTOLOCK_MINUTES = 5;

async function read(): Promise<string | null> {
  return secureStore ? secureStore.getItemAsync(STORE_KEY) : AsyncStorage.getItem(STORE_KEY);
}

async function write(raw: string) {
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
  /** True while the latest change is not saved on the phone. */
  saveFailed: boolean;
  addAccount: (input: { service: string; user: string; secret: string }) => Account;
  removeAccount: (id: string) => void;
  restoreAccount: (account: Account, index: number) => void;
  clearSamples: () => void;
};

const VaultContext = createContext<Vault | null>(null);

export function VaultProvider({ children }: { children: ReactNode }) {
  const [unlocked, setUnlocked] = useState(false);
  // The keys are in memory only while the vault is open: read on unlock, dropped on lock.
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  // Saves run one after another, so an older list can never land on top of a newer one.
  const saving = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    if (!loaded) return;
    const raw = JSON.stringify({ accounts });
    saving.current = saving.current
      .then(() => write(raw))
      .then(
        () => setSaveFailed(false),
        () => setSaveFailed(true),
      );
  }, [loaded, accounts]);

  const lock = useCallback(() => {
    setUnlocked(false);
    setLoaded(false);
    setAccounts([]);
    setSaveFailed(false);
  }, []);

  const unlock = useCallback(async () => {
    try {
      setAccounts(openVault(await read(), Platform.OS));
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
      saveFailed,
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
    }),
    [unlocked, unlock, lock, accounts, saveFailed],
  );

  return <VaultContext.Provider value={value}>{children}</VaultContext.Provider>;
}

export function useVault(): Vault {
  const vault = useContext(VaultContext);
  if (!vault) throw new Error("useVault must be used inside VaultProvider");
  return vault;
}
