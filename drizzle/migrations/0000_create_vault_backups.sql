CREATE TABLE public.vault_backups (
  owner text PRIMARY KEY CHECK (owner ~ '^[0-9a-f]{64}$'),
  sealed text NOT NULL CHECK (length(sealed) <= 400000),
  updated_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON public.vault_backups FROM anon, authenticated;
GRANT ALL ON public.vault_backups TO service_role;
ALTER TABLE public.vault_backups ENABLE ROW LEVEL SECURITY;
COMMENT ON TABLE public.vault_backups IS 'Sealed account backups, one per BankID owner fingerprint. No policies on purpose: only the server (service role) reads or writes, after verifying a production BankID answer.';