# Nyckel

Nyckel is a Swedish two-factor authenticator for iPhone. It holds the keys for your accounts and shows the six-digit codes that change every 30 seconds. There are no passwords, e-mail fields or SMS codes: the vault opens with the phone's own Face ID.

## What it does

- Shows a real time-based code (TOTP, RFC 6238) for every account, with one shared countdown.
- Adds an account by scanning its QR code with the camera, or by typing the key.
- Copies a code with one tap.
- Locks itself after five minutes and when the app leaves the screen.

## Security

- The keys never leave the phone. They are saved in the phone's secure storage, readable only while the phone is unlocked and left out of backups.
- The keys are read into memory only when the vault is opened and dropped when it locks.
- Nothing opens the vault on a phone without Face ID, Touch ID or the phone's passcode.
- The code screen is covered when the app leaves the foreground.

## Not finished

- BankID is a stand-in. The BankID button shows a mock step and then asks for Face ID; no real BankID check is made.
- Linking other devices is a mock.

## Code

- `expo/` is the app (Expo, React Native, TypeScript).
- `expo/lib/totp.ts` generates the codes and reads QR codes; `expo/lib/unlock.ts` decides when the vault opens. Both have tests: `bun test` from `expo/`.
- `src/` is an empty server for later use. The app does not call it.

Built with [Lovable](https://lovable.dev).
