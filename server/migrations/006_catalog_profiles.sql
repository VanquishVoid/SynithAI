ALTER TABLE users ADD COLUMN IF NOT EXISTS catalog_only boolean NOT NULL DEFAULT false;
