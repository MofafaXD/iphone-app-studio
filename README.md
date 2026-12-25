# Nyckel

Nyckel is a Swedish two-factor authenticator for iPhone. It holds the keys for your accounts and shows the six-digit codes that change every 30 seconds. There are no passwords, e-mail fields or SMS codes: the vault opens only with biometrics.

## What it does

- Shows a real time-based code (TOTP, RFC 6238) for every account, with one shared countdown.
- Adds an account by scanning its QR code with the camera, or by typing the key.
- Copies a code with one tap.
- Locks itself after five minutes and when the app leaves the screen.

## Security

- The keys never leave the phone. They are saved in the phone's secure storage, readable only while the phone is unlocked and left out of backups.
- The keys are read into memory only when the vault is opened and dropped when it locks.
- The vault opens only with biometrics: Face ID, Touch ID or fingerprint. The phone's passcode is not accepted.
- The code screen is covered when the app leaves the foreground.
- A damaged vault stays closed instead of being overwritten.

## Not finished

- BankID is not connected yet. The button is shown but switched off, and comes in a later version.
- Linking other devices is switched off until BankID is connected.

## What and why BankID?

- BankID is a Swedish electronic ID, used mostly by banks and authorities to identify who you are securely.
- We use BankID because it is widely adopted by the Swedish population. That makes the app easy to adopt and gives all Swedes access to secure 2FA.

## Code

- `expo/` is the app (Expo, React Native, TypeScript).
- `expo/lib/totp.ts` generates the codes and reads QR codes, `expo/lib/unlock.ts` decides when the vault opens, and `expo/lib/vaultData.ts` decides what a vault opens with. All have tests: `bun test` from `expo/`.
- `src/` is an empty server for later use. The app does not call it.