# Synith AI

AI-powered music streaming and artist platform · [Open SynithAI](https://synithai.onrender.com)

React and Vite music client with an Express API, PostgreSQL, Stripe subscriptions, Brevo or SMTP email, and Gemini recommendations.

## Run this checkout

From the repository root on Windows, run `npm.cmd run dev`. On other systems use `npm run dev`. The command starts both processes. Stop a foreground session with Ctrl+C before starting another. Open [the web app](http://localhost:5173), [API health](http://localhost:5000/api/health) or [configured services](http://localhost:5000/api/services). This checkout uses the Neon development branch. Local changes persist there. With STRIPE_DEV_WEBHOOK_ID configured, the same command starts the [sandbox webhook listener](docs/stripe-integration.md#automatic-local-sandbox-webhooks). Wait for the connection message before testing payments. Use Ctrl+C to stop the app and check that the destination is disabled.

### Credentials to add later

Follow the [step-by-step provider setup guide](docs/provider-setup.md) for Brevo HTTPS, Gmail SMTP, Gemini, Stripe sandbox webhooks and verification.

Keep the existing JWT secret and database URLs. Copy only missing variables from [server/.env.example](server/.env.example) into the ignored `server/.env` and restart both processes. The service endpoint shows configuration flags without returning credentials. A true flag means values were supplied. Delivery, credentials and provider account status still need an end-to-end check.

| Feature | Server variables | Without credentials |
| --- | --- | --- |
| Verification and resets | BREVO_API_KEY and BREVO_FROM_EMAIL, or SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, MAIL_FROM | Listeners and artists can register and sign in. Verification and password reset emails are unavailable. |
| Paid plans | STRIPE_SECRET_KEY, STRIPE_PRICE_ID, STRIPE_WEBHOOK_SECRET | Billing controls are unavailable. Elite access requires a premium status and an unexpired period end. |
| Recommendations and descriptions | GEMINI_API_KEY | Eligible accounts get labeled catalog matches and local drafts. |
| Optional Genius song link | GENIUS_ACCESS_TOKEN | Uploaded lyrics, lyrics.ovh and LRCLIB work without a Genius token. |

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

A local development session can use the catalog and existing accounts with just PostgreSQL, JWT_SECRET and CLIENT_URL. Listeners and artists can sign in immediately after registration, even when SMTP is unavailable or delivery fails. Verification is optional for these accounts. Admin sign-in requires a verified email. Stripe and Gemini require provider keys for live requests. For local Postgres set DATABASE_URL to an existing database and DB_SSL=false. For either setup, use a random JWT_SECRET, and use Stripe test credentials. Point SMTP_HOST and SMTP_PORT at your local catcher. Open its inbox to verify accounts or reset passwords. Use example.invalid addresses with the local catcher for tests. Users need access to their inbox to recover a password. Stripe customer creation omits unverified signup addresses. Never put secrets in VITE variables.

```powershell
npm --prefix server run migrate
npm run dev
```

Keep both processes running and open verification and reset emails on this PC. Vite listens on IPv4 loopback and requires port 5173 so email links stay valid. If your browser cannot reach localhost, replace only the hostname with 127.0.0.1 in the link. For another device, use a deployed site and set CLIENT_URL to its HTTPS origin before requesting a new email.

With VITE_API_URL unset or blank, Vite forwards /api/ and /uploads/ to http://127.0.0.1:5000. Check [API health through the web app](http://localhost:5173/api/health) after startup. An empty database starts with no accounts or songs. Register and verify a listener, then have the database administrator promote the intended moderator using a verified account and sign in again.

```sql
UPDATE users SET role = 'admin' WHERE email = 'moderator@example.org' AND is_verified;
```

Register an artist, complete the application, approve it as admin, then upload an MP3 and approve it from Song Reviews. Optional lyrics accept plain text or [mm:ss.xx] LRC lines. The player highlights lines with timestamps.

### Listener dashboard

Search across songs, artists, albums and personal playlists from Home. Discover contains Browse, For You and Mood. Library also offers playlist creation on small screens. The Queue button exposes mobile playback options. Select the cover to open Now Playing and lyrics.

Voice DJ accepts a typed request or optional browser dictation. Dictation requires browser support and microphone permission and may use the browser's speech service. A request goes to the recommendation API only after submission. Spoken introductions start off. Elite listeners can turn them on or off with the Intros switch on Home or Voice DJ. The choice is saved per account in this browser. Dictation is separate and requires an explicit microphone action. Catalog matching remains available when Gemini is offline.

Open the profile avatar and select Subscription & billing to manage an existing plan or refresh its status. Artist profiles with a linked subscription also offer billing management.

Run `npm --prefix client run test:ui` for isolated listener browser tests. Install Playwright Chromium beforehand from `client` with `npx playwright install chromium`, or set `$env:PW_CHANNEL='msedge'` in PowerShell to use installed Edge. These tests start a separate Vite instance and simulate API responses.

### Elite lyrics

Open the playing track's cover. Timed lines follow the audio clock, including pause, seek and rewind. Click a line or select it with Tab and Enter to seek. Scroll ahead to read, then choose **Follow** to return to the active line.

The player requests `GET /api/songs/lyrics?songId=…`. The API verifies current Elite membership and prefers artist uploads. For imported recordings it looks up a matched [LRCLIB](https://lrclib.net/docs) record ID and keeps successful timed results in server memory for up to one hour. It can search by artist and cleaned title for other tracks. Normal matches require both names and a duration within two seconds for timing. Three specific edits have [recording corrections](server/services/lrclib.js). Untimed text, lyrics.ovh and optional Genius links remain fallbacks. No additional API key or database migration is required.

The available **BEAUTY IN DEATH** audio ends at 1:43. **Roommates (Music Video)** has an unmatched ending after 2:35. See the [recording notes](docs/elite-lyrics-test-report.md#recording-limitations) for scope and timing assumptions.

If full lyrics are unavailable, the optional server-side Genius client access token enables a link to a matching song on Genius. The API never downloads the Genius lyrics page. Set `GENIUS_ACCESS_TOKEN` in `server/.env` without a Bearer prefix and restart the API. Use **Try Again** to repeat a failed lookup. Confirm provider terms and display rights before public release.

## Tests

See the [system test report](docs/system-test-report.md) and the [45-track Elite lyrics results](docs/elite-lyrics-test-report.md) for API coverage and browser checks.

Use a disposable **local** PostgreSQL database whose user can create schemas. The tests create a random schema, run migrations twice, then remove only that schema and temporary media. They start local HTTP and SMTP servers and simulate external provider responses. No application .env or live keys are required.

```powershell
$env:TEST_DATABASE_URL='postgres://localhost:5432/synith_test'
npm --prefix server test
npm --prefix client test
npm --prefix client run lint
npm --prefix client run build
npm --prefix server run test:deployment
```

## Deployment

Follow the [Render and Neon deployment guide](docs/deployment.md) for the same-origin build, hosting variables, preview checks and rollback. The root build command runs clean installs. Run it in a separate build directory or CI, away from active dev processes.

Follow the [deployment checklist](docs/stripe-integration.md#deployment-checklist). Production needs explicit database credentials. Leave STRIPE_DEV_WEBHOOK_ID unset.

- Back up PostgreSQL and uploads before upgrading. Run the migration command once per release with the server environment. SQL files run in order under a transaction and advisory lock. Existing duplicate Stripe customer IDs must be reconciled before the unique index can be added. Admins without a verification flag must request a verification email and verify before sign-in. Listener and artist verification is optional. Test old schemas on a staging copy first.
- Use NODE_ENV=production, a trusted PostgreSQL certificate chain and DB_SSL=true. For a private CA use NODE_EXTRA_CA_CERTS. Use Brevo over HTTPS on Render Free. For SMTP, configure a verified MAIL_FROM and SMTP credentials. Port 465 uses implicit TLS, other production ports require STARTTLS.
- With Neon storage, all new uploads use the private synith-media bucket. In disk mode set UPLOAD_DIR to a persistent absolute mount shared between API replicas and back it up. Never publish the songs directory. Audio uses two-hour playback tickets and supports range requests. The recovered catalog can fall back to the private Neon bucket for missing files.
- Configure CLIENT_URL as the exact frontend origin without trailing slash. Set VITE_API_URL before the Vite build or leave it unset for same-origin production. Serve client/dist with SPA fallback and proxy /api and /uploads to the API. Keep proxy timeouts above 25 seconds for notification long polling. Local events refresh immediately and other workers refresh at timeout.
- Use a PHP 199 monthly Stripe price. Configure the customer portal and register /api/stripe/webhook for checkout.session.completed, invoice.paid, invoice.payment_failed, customer.subscription.updated and customer.subscription.deleted. Verify purchase, renewal, payment failure, retry and cancellation in test mode before live rollout. Admin revenue is a gross monthly estimate, not a payout ledger.
- Configure GEMINI_API_KEY for recommendations, mood queues and descriptions. Recommendations send catalog metadata, favorites and recent titles to Gemini. History stores counts and last play per listener and song. Monthly listeners are distinct listeners over 30 days. Voice DJ uses device speech synthesis.
- Standard accounts get 20 plays per UTC day and six manual skips per UTC hour. Automatic track transitions do not charge skips. Elite adds unlimited playback, shuffle, repeat, lyrics and AI tools.
