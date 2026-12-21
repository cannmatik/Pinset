CREATE TABLE IF NOT EXISTS pinset_poll (
  voter text PRIMARY KEY,
  owner text NOT NULL,
  mushroom smallint CHECK(mushroom IN (0,1)),
  location smallint CHECK(location IN (0,1)),
  package_choice smallint CHECK(package_choice IN (0,1))
);
