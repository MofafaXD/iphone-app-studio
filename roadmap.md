# Roadmap
- [x] Real Face ID unlock (checked in Quick view only; phone needs a rebuilt app)
- [x] Scan real QR codes when adding an account
- [x] Security pass: phone check on every unlock, keys read only on unlock, device-only storage, cover in app switcher (phone parts not tried on an iPhone)
- [ ] BankID test environment: waits on the user choosing a BankID broker and giving its test details; BankID's own API needs a client certificate the server cannot present. BankID stays a stand-in until then.
- [ ] Linking a computer or another device: switched off in the app until BankID is connected.
- [x] Unlock with biometrics only: the phone's passcode does not open the vault (not tried with real Face ID: the simulator has none enrolled)
- [x] README: the user edits and pushes it themselves; updated text given in chat, file untouched
- [ ] Unsigned .ipa built on GitHub for Sideloadly (`.github/workflows/ios-ipa.yml`): written but never run; waits on the user starting it under Actions in the repo and reporting the result.
