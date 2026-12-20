# Synith AI

React and Vite music client with an Express API, PostgreSQL, Stripe subscriptions, SMTP email, and Gemini recommendations.

## Run this checkout

From the repository root on Windows, run `npm.cmd run dev`. On other systems use `npm run dev`. The command starts both processes. Stop a foreground session with Ctrl+C before starting another. Open [the web app](http://localhost:5173), [API health](http://localhost:5000/api/health) or [configured services](http://localhost:5000/api/services). This checkout uses the production Neon branch. Edits and plays persist there. Use a separate branch or disposable PostgreSQL for QA.

### Credentials to add later

Follow the [step-by-step provider setup guide](docs/provider-setup.md) for Gmail SMTP, Gemini, Stripe sandbox webhooks and verification.

Keep the existing JWT secret and database URLs. Copy only missing variables from [server/.env.example](server/.env.example) into the ignored `server/.env` and restart both processes. The service endpoint shows configuration flags without returning credentials. A true flag means values were supplied. Delivery, credentials and provider account status still need an end-to-end check.

| Feature | Server variables | Without credentials |
| --- | --- | --- |
| Verification and resets | SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, MAIL_FROM | Existing verified accounts can sign in. New registration and reset delivery are unavailable. |
| Paid plans | STRIPE_SECRET_KEY, STRIPE_PRICE_ID, STRIPE_WEBHOOK_SECRET | Billing controls are unavailable. Existing entitlements are preserved. |
| Recommendations and descriptions | GEMINI_API_KEY | Eligible accounts get labeled catalog matches and local drafts. |
| Lyrics fallback | GENIUS_ACCESS_TOKEN | Uploaded lyrics and lyrics.ovh remain available. |

[.env.example](.env.example) lists the root Neon variables generated in `.env.local`. [client/.env.example](client/.env.example) covers the public Vite API origin only. No client override is needed for the default local setup. Never put private keys in client variables.

## Neon PostgreSQL

Neon CLI links the project in the ignored .neon file. Run `neon env pull` at the repository root after checking the selected project and branch. Keep credentials in the ignored root .env.local. Leave DATABASE_URL unset in server/.env when using this setup. Existing shell or server/.env database settings take precedence. The API uses the pooled URL. CLI migrations use DATABASE_URL_UNPOOLED when defined. Keep both URLs on the same branch. Never use a hosted URL for TEST_DATABASE_URL.

See the [Neon catalog recovery guide](docs/neon-catalog.md) for the 45-song import, private media bucket, verification steps and admin provisioning.

For an alternative deployment see the [Supabase migration guide](docs/supabase.md).

## First-time setup

Use Node 24 or 26 and Neon or a local PostgreSQL database. For local email testing, use an SMTP catcher such as Mailpit with an isolated test database. Run these commands from the repository root.

```powershell
npm ci
npm --prefix client ci
npm --prefix server ci
if (!(Test-Path server/.env)) { Copy-Item server/.env.example server/.env }
if (!(Test-Path client/.env.local)) { Copy-Item client/.env.example client/.env.local }
```

A local development session can use the catalog and existing accounts with just PostgreSQL, JWT_SECRET and CLIENT_URL. Registration, email verification and password resets need SMTP. Stripe and Gemini require provider keys for live requests. For local Postgres set DATABASE_URL to an existing database and DB_SSL=false. For either setup, use a random JWT_SECRET, and use Stripe test credentials. Point SMTP_HOST and SMTP_PORT at your local catcher. Open its inbox to verify accounts or reset passwords. Never put secrets in VITE variables.

```powershell
npm --prefix server run migrate
npm run dev
```

The client defaults to http://localhost:5173 and the API to http://localhost:5000. Check /api/health after startup. An empty database starts with no accounts or songs. Register and verify a listener, then have the database administrator promote the intended moderator using a verified account and sign in again.

```sql
UPDATE users SET role = 'admin' WHERE email = 'moderator@example.org' AND is_verified;
```

Register an artist, complete the application, approve it as admin, then upload an MP3 and approve it from Song Reviews. Optional lyrics accept plain text or [mm:ss.xx] LRC lines. The player highlights lines with timestamps. Other tracks can use lyrics.ovh and optional Genius fallback.

## Tests

See the [system test report](docs/system-test-report.md) for the measured API coverage, browser checks and follow-up checks.

Use a disposable **local** PostgreSQL database whose user can create schemas. The tests create a random schema, run migrations twice, then remove only that schema and temporary media. They start local HTTP and SMTP servers and simulate external provider responses. No application .env or live keys are required.

```powershell
$env:TEST_DATABASE_URL='postgres://localhost:5432/synith_test'
npm --prefix server test
npm --prefix client run lint
npm --prefix client run build
```

## Deployment

- Back up PostgreSQL and uploads before upgrading. Run the migration command once per release with the server environment. SQL files run in order under a transaction and advisory lock. Existing duplicate Stripe customer IDs must be reconciled before the unique index can be added. Accounts with no previous verification flag must verify by requesting a new email. Test old schemas on a staging copy first.
- Use NODE_ENV=production, a trusted PostgreSQL certificate chain and DB_SSL=true. For a private CA use NODE_EXTRA_CA_CERTS. Configure a verified MAIL_FROM and SMTP credentials. Port 465 uses implicit TLS, other production ports require STARTTLS.
- With Neon storage, all new uploads use the private synith-media bucket. In disk mode set UPLOAD_DIR to a persistent absolute mount shared between API replicas and back it up. Never publish the songs directory. Audio uses two-hour playback tickets and supports range requests. The recovered catalog can fall back to the private Neon bucket for missing files.
- Configure CLIENT_URL as the exact frontend origin without trailing slash. Set VITE_API_URL before the Vite build or leave it unset for same-origin production. Serve client/dist with SPA fallback and proxy /api and /uploads to the API. Keep proxy timeouts above 25 seconds for notification long polling. Local events refresh immediately and other workers refresh at timeout.
- Use a PHP 199 monthly Stripe price. Configure the customer portal and register /api/stripe/webhook for checkout.session.completed, invoice.paid, invoice.payment_failed, customer.subscription.updated and customer.subscription.deleted. Verify purchase, renewal, payment failure, retry and cancellation in test mode before live rollout. Admin revenue is a gross monthly estimate, not a payout ledger.
- Configure GEMINI_API_KEY for recommendations, mood queues and descriptions. Recommendations send catalog metadata, favorites and recent titles to Gemini. History stores counts and last play per listener and song. Monthly listeners are distinct listeners over 30 days. Voice DJ uses device speech synthesis.
- Standard accounts get 20 plays per UTC day and six manual skips per UTC hour. Automatic track transitions do not charge skips. Elite adds unlimited playback, shuffle, repeat, lyrics and AI tools.
