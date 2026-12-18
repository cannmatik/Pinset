CREATE TABLE IF NOT EXISTS pinset_opens (
  opened_on date NOT NULL,
  source text NOT NULL CHECK(source IN ('instagram','tiktok','home','other','unknown')),
  launches integer NOT NULL DEFAULT 1,
  PRIMARY KEY(opened_on,source)
);
