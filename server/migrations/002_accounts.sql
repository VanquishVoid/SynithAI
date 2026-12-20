ALTER TABLE users
  ADD COLUMN IF NOT EXISTS reset_token varchar(255),
  ADD COLUMN IF NOT EXISTS reset_token_expiry timestamptz,
  ADD COLUMN IF NOT EXISTS verification_token varchar(255),
  ADD COLUMN IF NOT EXISTS is_verified boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS stripe_customer_id varchar(100),
  ADD COLUMN IF NOT EXISTS stripe_subscription_id varchar(100),
  ADD COLUMN IF NOT EXISTS subscription_ends_at timestamptz,
  ADD COLUMN IF NOT EXISTS subscription_status varchar(20) NOT NULL DEFAULT 'free',
  ADD COLUMN IF NOT EXISTS daily_plays integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS skips_used integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS last_reset_date date;
CREATE UNIQUE INDEX IF NOT EXISTS users_stripe_customer ON users(stripe_customer_id);
