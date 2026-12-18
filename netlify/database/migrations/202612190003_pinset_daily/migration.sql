CREATE TABLE IF NOT EXISTS pinset_daily (
  played_on date NOT NULL,
  player_hash text NOT NULL,
  seen timestamptz NOT NULL DEFAULT now(),
  provider text NOT NULL,
  platform text NOT NULL,
  level integer NOT NULL CHECK(level BETWEEN 1 AND 6),
  game_day integer NOT NULL CHECK(game_day>0),
  version text NOT NULL,
  milestones int,
  synced boolean NOT NULL,
  checked timestamptz,
  slot text,
  PRIMARY KEY (played_on,player_hash)
);
