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
import { cleanSecret, type OtpSettings, settingsOf } from "./totp";
import { type Account, freeName, openVault } from "./vaultData";

export type { Account };

const STORE_KEY = "nyckel.vault.v1";
/** The vault locks itself this long after the last touch. */
export const AUTOLOCK_MINUTES = 2;

export type NewAccount = { service: string; user: string; secret: string } & OtpSettings;

/** Keys go in the phone's secure storage or nowhere: only Quick view, which has none, uses ordinary storage. */
function plainStorageAllowed(): boolean {
  if (Platform.OS !== "web") throw new Error("This install has no secure storage");
  return true;
}

async function read(): Promise<string | null> {
  if (secureStore) return secureStore.getItemAsync(STORE_KEY);
  return plainStorageAllowed() ? AsyncStorage.getItem(STORE_KEY) : null;
}

async function write(raw: string) {
  // Readable only while the phone is unlocked, and never copied to a backup or another device.
  if (secureStore)
    await secureStore.setItemAsync(STORE_KEY, raw, {
      keychainAccessible: secureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    });
  else if (plainStorageAllowed()) await AsyncStorage.setItem(STORE_KEY, raw);
}

/** True when a vault has been saved on this phone; what it holds is not kept. */
export async function hasSavedVault(): Promise<boolean> {
  return (await read()) !== null;
}

let nextId = 0;
const newId = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${nextId++}`;

function toAccount({ service, user, secret, ...settings }: NewAccount): Account {
  return { id: newId("a"), service: service.trim(), user: user.trim(), secret: cleanSecret(secret), ...settings };
}

/** Two entries are the same account when they would show the same codes. */
export function sameAccount(a: { secret: string } & OtpSettings, b: { secret: string } & OtpSettings): boolean {
  const x = settingsOf(a);
  const y = settingsOf(b);
  return (
    cleanSecret(a.secret) === cleanSecret(b.secret) &&
    x.type === y.type &&
    x.algorithm === y.algorithm &&
    x.digits === y.digits &&
    (x.type === "hotp" || x.period === y.period)
  );
}

type Vault = {
  unlocked: boolean;
  /** Reads the vault from the phone and opens it; false when it could not be read. */
  unlock: () => Promise<boolean>;
  lock: () => void;
  accounts: Account[];
  /** True while the latest change is not saved on the phone. */
  saveFailed: boolean;
  addAccount: (input: NewAccount) => Account;
  /** Adds every account that is not in the vault yet; returns how many were added. */
  addAccounts: (inputs: NewAccount[]) => number;
  /** Moves a counter-based account on to its next code. */
  nextCode: (id: string) => void;
  /** Tells the vault it is being used, which puts off the autolock. */
  touch: () => void;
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
  const lastTouch = useRef(0);
  const touch = useCallback(() => {
    lastTouch.current = Date.now();
  }, []);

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
    lastTouch.current = Date.now();
    const timer = setInterval(() => {
      if (Date.now() - lastTouch.current >= AUTOLOCK_MINUTES * 60 * 1000) lock();
    }, 5000);
    const sub =
      Platform.OS === "web"
        ? null
        : AppState.addEventListener("change", (state) => {
            if (state === "background") lock();
          });
    return () => {
      clearInterval(timer);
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
      addAccount: (input) => {
        const account = toAccount(input);
        setAccounts((list) => [account, ...list]);
        return account;
      },
      addAccounts: (inputs) => {
        const fresh: Account[] = [];
        for (const input of inputs) {
          const account = toAccount(input);
          const known = [...accounts, ...fresh];
          // An imported account whose name is taken is numbered, so two rows never read the same.
          if (!known.some((a) => sameAccount(a, account)))
            fresh.push({ ...account, service: freeName(account.service, account.user, known) });
        }
        if (fresh.length > 0) setAccounts((list) => [...fresh, ...list]);
        return fresh.length;
      },
      nextCode: (id) =>
        setAccounts((list) => list.map((a) => (a.id === id ? { ...a, counter: settingsOf(a).counter + 1 } : a))),
      touch,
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
    [unlocked, unlock, lock, accounts, saveFailed, touch],
  );

  return <VaultContext.Provider value={value}>{children}</VaultContext.Provider>;
}

export function useVault(): Vault {
  const vault = useContext(VaultContext);
  if (!vault) throw new Error("useVault must be used inside VaultProvider");
  return vault;
}
