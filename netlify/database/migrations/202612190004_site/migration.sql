CREATE TABLE IF NOT EXISTS pinset_editors(email text PRIMARY KEY);
CREATE TABLE IF NOT EXISTS pinset_posts(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), section text NOT NULL,
 title text NOT NULL, category text NOT NULL, body text NOT NULL,
 photos jsonb NOT NULL DEFAULT '[]', date date NOT NULL, published boolean NOT NULL DEFAULT false,
 revision int NOT NULL DEFAULT 1, edited timestamptz NOT NULL DEFAULT now()
);
INSERT INTO pinset_posts(id,section,title,category,body,date,published) VALUES
('701b4bc3-1003-44db-94bf-636d91162213','gunluk','İlk hasattan önce','Hazırlık',
'Beşiktaş’ta dört arkadaş bir mantar çiftliği kurmaya karar verdik. Bir araya geldiğimizde konuştuğumuz ilk soruyu buraya da yazalım. Nereden başlayacağız?

Şimdilik bir defter dolusu sorumuz var. Nasıl bir yere ihtiyacımız var? İlk olarak hangi mantarı yetiştireceğiz? Günlük işlerimizi nasıl paylaşacağız?

Bu sayfalarda aldığımız kararları, fikrimizi değiştiren denemeleri ve hazırlıklarımızı fotoğraflarla paylaşacağız. İlk hasada geldiğimizde geriye dönüp en başını da görebilelim istiyoruz.

Bir de oyunumuz var. Orada her şey Beşiktaş’ta bir balkonda, iki rafla başlıyor. Gerçek hayattaki ilk adımlarımızı ise buradan takip edebilirsiniz.',
'2026-12-19',true) ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS pinset_transfers(
 code_hash text PRIMARY KEY, sender text UNIQUE NOT NULL, payload text NOT NULL, expires timestamptz NOT NULL
);
CREATE TABLE IF NOT EXISTS pinset_attempts(
 actor text PRIMARY KEY, started timestamptz NOT NULL DEFAULT now(), attempts int NOT NULL
);
CREATE TABLE IF NOT EXISTS pinset_downloads(
 session_id uuid NOT NULL, release text NOT NULL, started timestamptz NOT NULL DEFAULT now(),
 mode text NOT NULL, stage smallint NOT NULL, engine bigint NOT NULL, pack bigint NOT NULL,
 PRIMARY KEY(session_id,release)
);
CREATE INDEX IF NOT EXISTS pinset_downloads_started ON pinset_downloads(started);
