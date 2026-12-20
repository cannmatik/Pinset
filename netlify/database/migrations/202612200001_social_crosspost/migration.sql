-- Hybrid multi-platform cross-posting columns on pinset_social_posts
ALTER TABLE pinset_social_posts
  ADD COLUMN IF NOT EXISTS target_platforms text[] NOT NULL DEFAULT ARRAY[]::text[],
  ADD COLUMN IF NOT EXISTS media_url text NOT NULL DEFAULT '' CHECK (char_length(media_url) <= 600),
  ADD COLUMN IF NOT EXISTS media_type text NOT NULL DEFAULT '' CHECK (media_type IN ('','video','image')),
  ADD COLUMN IF NOT EXISTS cover_url text NOT NULL DEFAULT '' CHECK (char_length(cover_url) <= 600),
  ADD COLUMN IF NOT EXISTS platform_overrides jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS publish_results jsonb NOT NULL DEFAULT '{}'::jsonb;

-- Encrypted social account & Postiz bridge connections
CREATE TABLE IF NOT EXISTS pinset_social_connections (
  provider text PRIMARY KEY CHECK (provider IN ('postiz','instagram','tiktok','youtube','x')),
  mode text NOT NULL DEFAULT 'oauth' CHECK (mode IN ('oauth','postiz','env')),
  base_url text NOT NULL DEFAULT '' CHECK (char_length(base_url) <= 300),
  account_id text NOT NULL DEFAULT '' CHECK (char_length(account_id) <= 128),
  account_name text NOT NULL DEFAULT '' CHECK (char_length(account_name) <= 120),
  integrations jsonb NOT NULL DEFAULT '[]'::jsonb,
  encrypted_tokens text NOT NULL DEFAULT '',
  token_expires_at timestamptz,
  scopes text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now()
);
