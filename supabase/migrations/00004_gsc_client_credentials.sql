-- Store GSC OAuth client credentials in settings instead of env vars
ALTER TABLE settings ADD COLUMN IF NOT EXISTS gsc_client_id TEXT;
ALTER TABLE settings ADD COLUMN IF NOT EXISTS gsc_client_secret TEXT;
