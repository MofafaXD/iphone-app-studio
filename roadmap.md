# Roadmap
- [x] Real Face ID unlock (checked in Quick view only; phone needs a rebuilt app)
- [x] Scan real QR codes when adding an account
- [x] Security pass: phone check on every unlock, keys read only on unlock, device-only storage, cover in app switcher (phone parts not tried on an iPhone)
- [x] BankID unlock through Idura's test environment: the user confirmed it works on their iPhone (25 Dec 2026). The BankID is set once at setup; linking and unlinking under Enheter are removed.
- [ ] Linking a computer or another device: not built; the switched-off button was removed from Enheter.
- [x] Unlock with biometrics only: the phone's passcode does not open the vault (not tried with real Face ID: the simulator has none enrolled)
- [x] README: the user edits and pushes it themselves; updated text given in chat, file untouched
- [ ] Unsigned .ipa built on GitHub for Sideloadly (`.github/workflows/ios-ipa.yml`): written but never run; waits on the user starting it under Actions in the repo and reporting the result.
- [x] Add-account button text readable; swipe a row away to delete (no long press) (checked in Quick view, not on an iPhone)
- [x] Google Authenticator protocols: TOTP + HOTP, SHA-1/256/512, 6 or 8 digits, any period, import of Google Authenticator's export QR (export import covered by a test only, not scanned from a real Google Authenticator)
- [x] Security: clipboard expiry, screen-capture block, inactivity lock (phone parts not tried on an iPhone; the screen-capture block needs a new .ipa)
- [ ] Bind the vault to the current Face ID; after a Face ID change only BankID opens it, and a BankID unlock binds it to the new Face ID (accounts are kept, not erased): built for vaults that have a BankID, rules covered by tests, never run on a phone. Waits on the user building a new .ipa and trying it.
- [x] Appearance choice: light, dark or automatic (follows the phone), on the Enheter tab
- [x] BankID setup screen on first start: signing in creates the vault (rule covered by tests, screen checked in Quick view where BankID is skipped; never run on a phone)
- [x] Swedish and English: follows the phone's language, switchable under Enheter (checked in Quick view; the phone-language read needs a new .ipa; the iPhone's Face ID and camera permission prompts stay in Swedish)

- [ ] Säkerhetskopia av kontona som överlever ominstallation och går att återställa på en ny iPhone, enbart genom BankID (önskat 25 dec 2026). Användaren valde 25 dec 2026 att vänta: byggs först när riktigt BankID (betalt avtal) finns, aldrig i testmiljön. Kopian låses upp med enbart BankID, utan återställningskod, så nyckeln ligger på servern (användarens val 25 dec 2026). Kräver Lovable Cloud och att servern kontrollerar BankID-svaret själv.
