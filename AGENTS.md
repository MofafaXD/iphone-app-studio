<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

# Nyckel

- The app is an Expo phone app under `expo/`; the TanStack Start web app at the root exists only as its future server and has no pages of its own. All vault data stays on the device. Why: the user asked for an iPhone app.
- Besides the switched-off backup, the phone sends the server one thing only: the sign-in failure report built by `toReport` in `expo/lib/signInLog.ts` (kind, age, cleaned note), and only on the person's tap in `Troubleshoot`. `src/routes/api/public/signin-diagnosis.ts` takes kinds from a fixed list and no free text, and stores nothing. Why: nothing that identifies the person or the vault may leave the phone, the caller cannot be verified while locked out, and the route must not become an open AI proxy.
- Failed sign-ins are noted with `logSignInError` (`expo/lib/signInLogStore.ts`) at the place they fail; the kinds are listed in `expo/lib/signInLog.ts` and `src/lib/signin-diagnosis.ts`, held together by a test. Why: the troubleshooting view and the AI summary read that log.
- The account backup is built but off without production BankID: the phone offers it only when `backupAllowed(BANKID.issuer)` holds (`expo/lib/backup.ts`, `backupFlow.ts`), and `src/routes/api/public/backup.ts` answers 503 until `backupSwitch` (`src/lib/backup.server.ts`) finds a non-test issuer, client ID and key in the server's secrets. Why: anyone can issue a test BankID for the same personal number.
- The backup route is a plain `fetch` route that verifies its caller itself: `verifyIdToken` checks a fresh BankID ID token before the service-role client touches `vault_backups`, a table with no policies or app-role grants. Why: BankID is the only proof of who is asking.
- Keys are shown outside the vault's rows only in `MoveAccounts`, as QR codes from `exportCodes` after a fresh `faceCheck`. Why: a move must not send keys over the network or show them to whoever holds an unlocked app.
- The vault is stored in the phone's secure storage or not at all; Quick view saves nothing and opens on the example accounts each time. Why: keys must never land in plain storage, and nothing in a browser checks who opens the vault.
- Where the codes are kept is chosen in `expo/lib/storageChoice.ts`: phone only, or phone and server (the backup); going back to phone only removes the server copy first (`useServerCopy`). Why: "only on the phone" must be true.
- The server runs on Cloudflare Workers and cannot present a TLS client certificate, so BankID's own API (test or production) is not called from it; BankID needs a broker with a key-based API. Why: BankID requires mutual TLS.
- The vault's screens are mounted only while it is unlocked (`Gate` in `expo/app/_layout.tsx`); locking unmounts them. Why: codes must not stay in memory or on screen behind the lock screen.
- Code generation and QR parsing live in `expo/lib/totp.ts` with tests in `totp.test.ts` (`bun test` from `expo/`); hashing comes from the pure-JS `@noble/hashes`, never a hand-written hash or the global `crypto`. Why: the phone has no global `crypto`, and an audited library is safer than our own.
- An account stores only the code settings that differ from Google Authenticator's defaults (`OtpSettings` in `expo/lib/totp.ts`). Why: vaults saved before the settings existed must keep opening.
- Newly added native packages load through `expo/lib/native.ts`, never a top-level import. Why: an install without the module would close at launch.
- Accounts are saved through `expo/lib/vault.tsx`, in secure storage on the phone. Why: authenticator keys are credentials.
- The vault has two ways in, both started from `LockScreen`: `faceCheck` in `expo/lib/faceBindingFlow.ts` (biometrics with the passcode fallback off, through `deviceCheck` in `expo/lib/unlock.ts` or, once the vault is bound, by reading a mark saved under the current biometrics) and `bankIdCheck` in `expo/lib/bankidFlow.ts`, a fresh BankID sign-in by the person the vault belongs to; `expo/lib/vault.tsx` reads the keys from storage only on unlock and drops them on lock, and what a vault opens with is decided in `expo/lib/vaultData.ts`. Why: neither a stand-in check nor a passcode may open the vault on a phone, and keys must not sit in memory behind the lock screen.
- BankID is an OpenID Connect + PKCE sign-in to the broker Idura that returns to the app's own scheme, with its rules in `expo/lib/bankid.ts` (tests in `bankid.test.ts`); the request carries `appswitch:resumeUrl` and `expo/app/+native-intent.tsx` swallows that return link; Idura's Expo SDK and the root server are not used for it. Why: the SDK needs an Apple Team ID a sideloaded app lacks, a public app with PKCE needs no client secret, and without the resume link Idura's page never finishes inside the app's sign-in window.
- `.github/workflows/ios-ipa.yml` builds an unsigned .ipa on GitHub's Mac runners, started by hand, from a fresh `expo prebuild`; nothing native is committed. Why: the user sideloads the app and has no Mac.
- Every text the app shows comes from `expo/lib/language.ts` (Swedish and English under the same key) through `useT()` in `expo/lib/i18n.ts`; `language.test.ts` fails when a key lacks a language. Why: the app follows the phone's language and the user can switch it.
- Whether a start opens on the BankID setup screen is decided in `expo/lib/setup.ts`; a phone that already holds a vault never gets it. Why: an existing vault must stay reachable if BankID fails.
- The vault's BankID is written once, by the setup screen or by the first BankID unlock of an older vault after a biometric check, and no code removes or replaces it. Why: the user wants no way to link or unlink BankID.
- Binding to the current Face ID follows `expo/lib/faceBinding.ts` (tests beside it): iOS only, only for a vault with a BankID, and a changed Face ID never erases anything. Why: BankID must always remain as the way back in.
