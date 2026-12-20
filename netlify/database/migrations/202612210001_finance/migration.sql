-- Pinset Finance, Subscriptions, Usage Quotas & Settings tables

CREATE TABLE IF NOT EXISTS pinset_finance_subscriptions (
  id text PRIMARY KEY CHECK (char_length(id) >= 1 AND char_length(id) <= 80),
  name text NOT NULL CHECK (char_length(name) >= 1 AND char_length(name) <= 120),
  provider text NOT NULL DEFAULT '' CHECK (char_length(provider) <= 80),
  category text NOT NULL CHECK (category IN ('altyapi','veritabani','ai','reklam','sosyal','yazilim','diger')),
  plan_name text NOT NULL DEFAULT '' CHECK (char_length(plan_name) <= 80),
  billing_cycle text NOT NULL DEFAULT 'free' CHECK (billing_cycle IN ('free','monthly','yearly','payg','prepaid')),
  amount numeric(12,2) NOT NULL DEFAULT 0 CHECK (amount >= 0),
  currency text NOT NULL DEFAULT 'TRY' CHECK (currency IN ('TRY','USD')),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','free','paused','needs_attention')),
  renewal_date text CHECK (renewal_date IS NULL OR renewal_date ~ '^\d{4}-\d{2}-\d{2}$'),
  console_url text NOT NULL DEFAULT '' CHECK (char_length(console_url) <= 500),
  quota_label text NOT NULL DEFAULT '' CHECK (char_length(quota_label) <= 120),
  quota_used numeric(14,2),
  quota_limit numeric(14,2),
  quota_unit text NOT NULL DEFAULT '' CHECK (char_length(quota_unit) <= 40),
  notes text NOT NULL DEFAULT '' CHECK (char_length(notes) <= 800),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS pinset_finance_ledger (
  id text PRIMARY KEY CHECK (char_length(id) >= 1 AND char_length(id) <= 80),
  entry_type text NOT NULL CHECK (entry_type IN ('expense','income')),
  category text NOT NULL CHECK (category IN ('reklam','abonelik','api_ai','tesis_egitim','sponsorluk','icerik_geliri','diger')),
  title text NOT NULL CHECK (char_length(title) >= 1 AND char_length(title) <= 160),
  platform text NOT NULL DEFAULT '' CHECK (char_length(platform) <= 80),
  amount numeric(12,2) NOT NULL CHECK (amount >= 0),
  currency text NOT NULL DEFAULT 'TRY' CHECK (currency IN ('TRY','USD')),
  entry_date text NOT NULL CHECK (entry_date ~ '^\d{4}-\d{2}-\d{2}$'),
  notes text NOT NULL DEFAULT '' CHECK (char_length(notes) <= 800),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS pinset_finance_ledger_date_idx
  ON pinset_finance_ledger (entry_date DESC, created_at DESC);

CREATE TABLE IF NOT EXISTS pinset_finance_settings (
  key text PRIMARY KEY CHECK (char_length(key) >= 1 AND char_length(key) <= 80),
  value_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);
