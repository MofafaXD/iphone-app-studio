# Nyckel

- The app is an Expo phone app under `expo/`; there is no web app and no backend. Why: the user asked for an iPhone app and all data stays on the device.
- The vault's screens are mounted only while it is unlocked (`Gate` in `expo/app/_layout.tsx`); locking unmounts them. Why: codes must not stay in memory or on screen behind the lock screen.
- Code generation lives in `expo/lib/totp.ts` as plain TypeScript with tests in `totp.test.ts` (`bun test` from `expo/`). Why: the phone has no global `crypto`.
- Newly added native packages load through `expo/lib/native.ts`, never a top-level import. Why: an install without the module would close at launch.
- Accounts and devices are saved through `expo/lib/vault.tsx`, in secure storage on the phone. Why: authenticator keys are credentials.
