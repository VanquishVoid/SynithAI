# Deploy SynithAI with Render and Neon

Use one [Render Node web service](https://render.com/docs/deploy-node-express-app) for the React build and the Express API. Keep the existing Neon database and private media bucket. Local development still uses `npm.cmd run dev` and the Vite proxy.

**Use a preview first.** [Render Free](https://render.com/docs/free) sleeps after 15 idle minutes, discards local writes and blocks outbound SMTP ports 25, 465 and 587. Its cold starts can delay Stripe events. Use [Brevo HTTPS](provider-setup.md#render-free-with-brevo-over-https) for verification and recovery. Monitor both Render bandwidth and Neon Free compute, storage and transfer. Open dashboard tabs can keep Neon awake.

### Existing Free preview

[SynithAI](https://synithai.onrender.com) runs on the `feat/neon-migration-platform-stabilization` branch in Singapore. Automatic deploys are off. After CI passes, deploy the tested commit manually. This preview shares the development Neon database and media with local development. It uses its own JWT secret and Stripe sandbox webhook. SMTP is disabled. Add the two Brevo variables separately to enable hosted email.

For this service, non-secret settings use Render environment variables. Database, media, AI, signing and billing credentials are loaded from the Render secret file `synith.env`. Edit that file in the Environment tab when rotating credentials. The start command sets the public origin from Render and loads the file at runtime.

```sh
CLIENT_URL="$RENDER_EXTERNAL_URL" node --env-file=/etc/secrets/synith.env server/server.js
```

## 1. Prepare the release

1. Push the committed branch from the repository root when you are ready. Use `git push origin feat/neon-migration-platform-stabilization` or merge the reviewed branch and deploy the merge. Check that GitHub Actions passes. The repository already tracks catalog media. Check repository visibility, streaming rights and lyric display rights before publishing.
2. Back up the intended Neon database and private media. Use an isolated branch and matching bucket for the preview. Use a distinct production branch for launch. Avoid adding branches or compute beyond your free allowance. Do not copy local development secrets to the host.
3. Generate a new signing secret for the host using `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`. Save it in a password manager and the hosting dashboard only. Changing this value invalidates sessions and stream tickets. Rotate any previously shared admin password before public access.
4. Keep live payments disabled for the preview. The existing production database had a linked Stripe customer at the readiness check. Review its mode and any subscription entitlements before switching Stripe environments. Never assume sandbox customer IDs work with another Stripe account or with live keys.

## 2. Create one web service

In the [Render dashboard](https://dashboard.render.com/), select **New → Web Service**, connect the GitHub repository and choose the tested branch. Leave Root Directory empty. Use the Node runtime and a region close to Neon. Disable automatic deploys until the preview passes.

| Setting | Value |
| --- | --- |
| Build Command | `npm run build` |
| Start Command | `npm start` |
| Health Check Path | `/api/health` |
| NODE_VERSION | `24.24.0` |
| NODE_ENV | `production` |
| SERVE_CLIENT | `true` |
| CLIENT_URL | Exact public HTTPS origin, e.g. `https://your-service.onrender.com`, without a trailing slash |
| DB_SSL | `true` |
| SYNITH_STORAGE | `neon` |
| UPLOAD_DIR | `/tmp/synith-private-media` to avoid serving tracked local files before cloud storage |

Render supplies `PORT`. Leave `VITE_API_URL` unset for same-origin routing. If the final hostname differs, correct `CLIENT_URL` and redeploy before signup, reset or Checkout tests. The server binds to all interfaces in production. The build installs the client build tools and server runtime packages from their lockfiles. It does not run migrations. [Render Node versions](https://render.com/docs/node-version) and [health checks](https://render.com/docs/health-checks) are configured on the web service.

## 3. Supply private settings

Set these in Render's Environment tab before starting the service. Production skips the local `server/.env` and root `.env.local`. Never put credentials in client variables, source files or build commands.

- **Neon** — In the project's Connect dialog choose the target branch, database and role. Set `DATABASE_URL` to the pooled PostgreSQL connection and `DATABASE_URL_UNPOOLED` to the direct connection for migrations. Use `sslmode=verify-full`. Keep both on the same branch. The migration command uses the direct URL if supplied.
- **Media** — Use the same branch's private `synith-media` bucket. Set `AWS_ENDPOINT_URL_S3`, `AWS_REGION`, `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY` from its S3 settings. The temporary upload path above is only a lookup path. With Neon storage enabled, new uploads go to the private bucket. Do not use ephemeral disk alone.
- **Auth** — Set `JWT_SECRET` to the generated host secret. Verification is optional for listeners and artists. Admin login requires verification.
- **Mail** — On Render Free, set `BREVO_API_KEY` and `BREVO_FROM_EMAIL` in Environment. Follow the [mail setup guide](provider-setup.md#render-free-with-brevo-over-https). For a host allowing SMTP, set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` and `MAIL_FROM` together. Use an authorized sender, port 587 with STARTTLS or 465 with implicit TLS. Leave all mail fields unset when disabled.
- **AI and lyrics** — Set `GEMINI_API_KEY` for live AI and optionally `GENIUS_ACCESS_TOKEN` for matched external links. LRCLIB requires no key. The [provider guide](provider-setup.md) covers credential setup.
- **Billing** — Leave all Stripe values unset initially. Never set `STRIPE_DEV_WEBHOOK_ID` on the host. The development tunnel is local only.

## 4. Verify the database and start

The existing production catalog already has six migrations, 45 approved tracks and 16 published albums. **Do not rerun the catalog importer on this database.** On a new database or a release with pending migrations, run `npm --prefix server run migrate` once from a trusted release environment with the target production variables. Use a pre-deploy step if available. A free preview without a shell can run the command from a separate trusted terminal with the same explicit database settings and `NODE_ENV=production`. Avoid applying migrations to the developer's active branch by accident. Check [catalog recovery](neon-catalog.md) only for an empty target.

Start the deploy and confirm the log says `Synith API ready`. Verify the public origin with PowerShell.

```powershell
$origin = 'https://your-service.onrender.com'
Invoke-RestMethod "$origin/api/health"
Invoke-RestMethod "$origin/api/services"
(Invoke-RestMethod "$origin/api/catalog").songs.Count
(Invoke-WebRequest "$origin/home").StatusCode
```

Expect `ok`, storage `neon`, 45 tracks for this catalog, and HTTP 200. Health is deliberately database-free. The catalog confirms actual database access. Service flags only indicate configured credentials.

## 5. Validate the preview and enable sandbox billing

- Register a test listener, sign in immediately, reload a deep link and verify Standard restrictions. Check an authorized artist upload and admin approval in the preview. Redeploy and confirm the uploaded cover and audio survive. Exercise password reset and verification where mail is enabled.
- Use a separate hosted Stripe sandbox with a recurring PHP 199 monthly Price, enabled portal and a [Stripe webhook destination](https://docs.stripe.com/webhooks) at `https://your-service.onrender.com/api/stripe/webhook`. Select `checkout.session.completed`, `invoice.paid`, `invoice.payment_failed`, `customer.subscription.updated` and `customer.subscription.deleted`.
- Save the matching sandbox `STRIPE_SECRET_KEY`, `STRIPE_PRICE_ID` and this destination's `STRIPE_WEBHOOK_SECRET` on Render. Redeploy. Test success, abandoned checkout, a declined payment, renewal, recovery, cancellation and access removal. Verify signed event delivery even when the customer closes Checkout before returning. Check the [billing review](stripe-integration.md) before taking real payments.
- Confirm an Elite account can play and seek through private media, select a lyric, see timed highlights and use AI features. Verify Standard accounts receive HTTP 403 for lyrics. Review [known recording limitations](elite-lyrics-test-report.md#recording-limitations).
- Before public launch, review the immediate-login policy for unverified addresses, abuse controls, account recovery, provider permissions, backups, monitoring and costs. Test the hosted environment separately from localhost.

## Rollback

Disable billing for the affected environment if necessary. Redeploy the previous working commit with its matching environment settings. Database migrations and uploaded media are separate from application code. Check schema compatibility before rollback, preserve new writes and use the approved backup recovery procedure if a data restore is required.
