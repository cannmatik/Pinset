-- Brand Kit v3.0 cutover (game-first & honest pre-facility wording):
-- Update social profile taglines (<= 120 chars) and route bio links to /links/ with platform UTM attribution.
-- Preserves handle, profile_url, webhook_url, and is_active.

UPDATE pinset_social_profiles
SET
  tagline = 'İlk filizden ilk hasada · Ücretsiz PİNSET oyunu, Sezon 1 & tesis hazırlığı',
  bio_link = 'https://pinsetmantar.com/links/?utm_source=instagram&utm_medium=bio',
  updated_at = now()
WHERE platform = 'instagram';

UPDATE pinset_social_profiles
SET
  tagline = 'Oyun vs gerçek, tesis kurulum süreci ve 30 saniyede mantar bilimi',
  bio_link = 'https://pinsetmantar.com/links/?utm_source=tiktok&utm_medium=bio',
  updated_at = now()
WHERE platform = 'tiktok';

UPDATE pinset_social_profiles
SET
  tagline = 'Beşiktaş Mantar Savaşları, Shorts ve pratik mantar bilimi',
  bio_link = 'https://pinsetmantar.com/links/?utm_source=youtube&utm_medium=bio',
  updated_at = now()
WHERE platform = 'youtube';
