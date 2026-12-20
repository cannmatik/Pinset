-- Expand pinset_opens source constraint to allow 'site' while remaining backwards-compatible
ALTER TABLE pinset_opens DROP CONSTRAINT IF EXISTS pinset_opens_source_check;
ALTER TABLE pinset_opens
  ADD CONSTRAINT pinset_opens_source_check
  CHECK (source IN ('instagram','tiktok','home','site','other','unknown'));

-- UTM campaign breakdown table (aggregated daily, privacy-safe, zero PII)
CREATE TABLE IF NOT EXISTS pinset_campaign_opens (
  opened_on date NOT NULL,
  source text NOT NULL CHECK (source IN ('instagram','tiktok','home','site','other','unknown')),
  campaign text NOT NULL DEFAULT '' CHECK (char_length(campaign) <= 80),
  medium text NOT NULL DEFAULT '' CHECK (char_length(medium) <= 32),
  launches integer NOT NULL DEFAULT 1,
  PRIMARY KEY (opened_on, source, campaign, medium)
);
CREATE INDEX IF NOT EXISTS pinset_campaign_opens_date ON pinset_campaign_opens (opened_on DESC);

-- Owner-editable public marketing/analytics identifiers (NO secret keys)
CREATE TABLE IF NOT EXISTS pinset_marketing_settings (
  id smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  ga4_measurement_id text NOT NULL DEFAULT 'G-0SJPHFD1Z8' CHECK (char_length(ga4_measurement_id) <= 32),
  meta_pixel_id text NOT NULL DEFAULT '' CHECK (char_length(meta_pixel_id) <= 32),
  tiktok_pixel_id text NOT NULL DEFAULT '' CHECK (char_length(tiktok_pixel_id) <= 32),
  updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO pinset_marketing_settings (id, ga4_measurement_id)
VALUES (1, 'G-0SJPHFD1Z8')
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS pinset_social_profiles (
  platform text PRIMARY KEY CHECK (platform IN ('instagram','tiktok','youtube','x')),
  handle text NOT NULL DEFAULT '' CHECK (char_length(handle) <= 80),
  profile_url text NOT NULL DEFAULT '' CHECK (char_length(profile_url) <= 300),
  bio_link text NOT NULL DEFAULT '' CHECK (char_length(bio_link) <= 300),
  tagline text NOT NULL DEFAULT '' CHECK (char_length(tagline) <= 120),
  webhook_url text NOT NULL DEFAULT '' CHECK (char_length(webhook_url) <= 500),
  is_active boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO pinset_social_profiles (platform, handle, profile_url, bio_link, tagline, is_active) VALUES
('instagram', '@pinset.mantar', 'https://www.instagram.com/pinset.mantar/', 'https://pinsetmantar.com/game/?utm_source=instagram&utm_medium=bio&utm_campaign=profil', '4 arkadaş sıfırdan başlıyoruz: atölye günlüğü, Reels ve notlar', true),
('tiktok', '@pinset.mantar', 'https://www.tiktok.com/@pinset.mantar', 'https://pinsetmantar.com/game/?utm_source=tiktok&utm_medium=bio&utm_campaign=profil', 'Filtresiz pinleme anları, hatalar ve oyun vs gerçek videoları', true),
('youtube', 'Pinset Mantar', 'https://www.youtube.com/channel/UC4FJ3IXzpO-1_ZOP7TckNVg', 'https://pinsetmantar.com/game/?utm_source=youtube&utm_medium=bio&utm_campaign=profil', 'Shorts, kuruluş vlogları ve 30 saniyede mantar bilimi', true),
('x', '', '', 'https://pinsetmantar.com/game/?utm_source=x&utm_medium=bio&utm_campaign=profil', 'İsteğe bağlı topluluk güncellemeleri', false)
ON CONFLICT (platform) DO NOTHING;

CREATE TABLE IF NOT EXISTS pinset_social_posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text UNIQUE CHECK (slug IS NULL OR char_length(slug) <= 80),
  week smallint CHECK (week IS NULL OR week BETWEEN 1 AND 52),
  day smallint CHECK (day IS NULL OR day BETWEEN 1 AND 7),
  platform text NOT NULL CHECK (platform IN ('instagram_reels','tiktok','youtube_shorts','instagram_carousel','instagram_story','x_post')),
  pillar text NOT NULL DEFAULT 'Gerçek Tesis' CHECK (char_length(pillar) <= 48),
  title text NOT NULL CHECK (char_length(title) <= 140),
  hook text NOT NULL DEFAULT '' CHECK (char_length(hook) <= 300),
  visual_brief text NOT NULL DEFAULT '' CHECK (char_length(visual_brief) <= 1600),
  script text NOT NULL DEFAULT '' CHECK (char_length(script) <= 4000),
  caption text NOT NULL DEFAULT '' CHECK (char_length(caption) <= 2200),
  hashtags text NOT NULL DEFAULT '' CHECK (char_length(hashtags) <= 600),
  campaign_slug text NOT NULL DEFAULT '' CHECK (char_length(campaign_slug) <= 80),
  scheduled_date date,
  status text NOT NULL DEFAULT 'taslak' CHECK (status IN ('taslak','cekilecek','hazir','planlandi','yayimlandi')),
  live_url text NOT NULL DEFAULT '' CHECK (char_length(live_url) <= 400),
  featured_on_site boolean NOT NULL DEFAULT false,
  webhook_last_sent_at timestamptz,
  revision int NOT NULL DEFAULT 1,
  edited timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS pinset_social_posts_status_sched
  ON pinset_social_posts (status, scheduled_date DESC NULLS LAST, edited DESC);

CREATE INDEX IF NOT EXISTS pinset_social_posts_featured
  ON pinset_social_posts (featured_on_site)
  WHERE featured_on_site;
