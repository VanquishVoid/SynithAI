# Configure SynithAI email, billing and recommendations

Use the [server example](../server/.env.example) as a reference. Use the ignored `server/.env` locally and server-side secrets on the host. Keep its existing `JWT_SECRET` and `CLIENT_URL`. Leave the root Neon file and client settings alone when adding provider credentials. Never paste secrets into a ticket, a commit, a screenshot or a chat.

## 1. Choose a test database first

The linked preview uses Neon development. Even Stripe sandbox checkouts can change real customer IDs and account entitlements if the API points at production. For signup and payment tests, use a separate Neon branch and a disposable listener account. Keep test keys and test database settings together.

If you are using the Neon CLI setup in this repository, stop the running app before switching. Create a development branch in the Neon console, note its exact name and check that the private storage bucket is available. From the repository root in PowerShell, substitute the branch name for `YOUR_DEV_BRANCH`.

```powershell
neon.cmd env pull --project-id misty-credit-28416897 --branch YOUR_DEV_BRANCH --file .env.local
Select-String -Path .env.local -Pattern '^NEON_BRANCH(_ID)?='
```

This replaces the Neon settings in the ignored root file. If you have explicitly set `DATABASE_URL` in the shell or `server/.env`, that setting takes precedence. Check the branch before starting the app. To switch back, stop the app, remove sandbox credentials from the active configuration and repeat the pull with `--branch production`.

## 2. Email verification and password recovery

### Render Free with Brevo over HTTPS

1. Create a [Brevo Free](https://help.brevo.com/hc/en-us/articles/208589409-About-Brevo-s-pricing-plans) account. The plan allows 300 sends per day. Enable transactional sending and [verify the sender address](https://help.brevo.com/hc/en-us/articles/208836149-Create-a-new-sender-From-name-and-From-email). A custom authenticated domain is best for launch. [Brevo can rewrite a free sender address](https://help.brevo.com/hc/en-us/articles/14925263522578-Comply-with-Gmail-Yahoo-and-Microsoft-s-requirements-for-email-senders).
2. Open **Settings → SMTP & API → API Keys & MCP**. [Generate an API key](https://help.brevo.com/hc/en-us/articles/40159485019794-Create-and-manage-your-API-keys) for transactional sending. SMTP passwords do not work with the [HTTPS API](https://developers.brevo.com/reference/send-transac-email).
3. In **Render → synithai → Environment**, set `BREVO_API_KEY` and `BREVO_FROM_EMAIL` as server variables. The second value is the verified address alone, without a display name. Choose **Save and deploy**. Leave the existing secret file intact. The preview uses its public HTTPS URL for links.
4. Check [service status](https://synithai.onrender.com/api/services) for `"mail":true`. This verifies configuration only. Use a test inbox you control, register a listener and follow the verification link. For an existing unverified account, enter its address on the sign-in page and choose **Resend verification email**. Then use **Forgot password?**, follow the email link and sign in with the new password. Reset links last one hour and work once.
5. Check Brevo's transactional logs and the spam folder if delivery fails. Resend and reset have a one-minute cooldown per account and action on each running instance. Check the quota before public launch. Never share links, API keys or request headers in chat or logs.

Both Brevo settings together take priority over SMTP. Failed sends do not retry through a second provider. Without either configuration, registration and immediate sign-in still work for listeners and artists. Admin sign-in requires verification.

### Gmail SMTP for development

1. Choose a Gmail mailbox you control. Its password is independent of the SynithAI administrator login.
2. Enable [Google two-step verification](https://myaccount.google.com/signinoptions/two-step-verification), then open [App passwords](https://myaccount.google.com/apppasswords) in the same account.
3. Create an entry named SynithAI SMTP. Copy its 16-character code without display spaces. Use that code for SMTP_PASS. Keep the full mailbox address in both SMTP_USER and MAIL_FROM.
4. If Google hides the option, check [account eligibility](https://support.google.com/accounts/answer/185833). A transactional SMTP provider with a verified sender also works. Use its host, port, username and SMTP credential.

```dotenv
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=YOUR_SENDER@gmail.com
SMTP_PASS="YOUR_APP_PASSWORD"
MAIL_FROM="Synith AI <YOUR_SENDER@gmail.com>"
```

[Google SMTP settings](https://support.google.com/mail/answer/7104828) use STARTTLS on 587. The server also supports implicit TLS on 465. For public launch, use a verified transactional sender and set CLIENT_URL to the public frontend origin so recipients can open the links.

## 3. Gemini

1. Open [Google AI Studio](https://aistudio.google.com/apikey), sign in and accept the terms if prompted.
2. Choose a dedicated project. Create or import a project from the Projects page if needed. Use **Create API key**, select the project, and copy the generated key. Check [Google’s key instructions](https://ai.google.dev/gemini-api/docs/api-key) if you lack permission.
3. Add this line to the same server file.

```dotenv
GEMINI_API_KEY="YOUR_AI_STUDIO_KEY"
```

Check project quota and pricing before testing. The app sends catalog and preference data to Gemini when enabled. Its [current integration](../server/services/gemini.js) uses a [legacy SDK](https://ai.google.dev/gemini-api/docs/libraries). The server tries `gemini-3.1-flash-lite` first, then `gemini-flash-latest`. Verify a generation request when changing projects. A successful model listing alone does not guarantee that generation works. The app falls back to local results when a provider request fails.

## 4. Stripe subscriptions

1. Check [Stripe’s supported business countries](https://stripe.com/global) first. Charging in PHP and qualifying for a merchant account are separate questions. If your business is based only in the Philippines, confirm eligibility before planning a live Stripe launch.
2. In the Stripe Dashboard, switch to a [sandbox](https://docs.stripe.com/sandboxes). Stay in that same sandbox for credentials, prices, customer portal, CLI and testing.
3. In [API keys](https://dashboard.stripe.com/apikeys), reveal the sandbox secret beginning with `sk_test_`. The app uses hosted Checkout and does not need a publishable key in the client.
4. In [Product catalog](https://dashboard.stripe.com/products), add **SynithAI Elite**. Set a flat recurring price of **PHP 199 per month**. Save it and copy the price ID beginning with `price_`. The product ID beginning with `prod_` will not work. See [Stripe pricing setup](https://docs.stripe.com/products-prices/manage-prices).
5. Save a [customer portal configuration](https://dashboard.stripe.com/settings/billing/portal) for the sandbox. Enable the subscription management and cancellation options you intend to offer.
6. This checkout uses [automatic sandbox webhook forwarding](stripe-integration.md#automatic-local-sandbox-webhooks). Use the existing dedicated sandbox endpoint. Its metadata must include `purpose=synithai-sandbox-local`. Keep the destination ID and signing secret together in the ignored server file.
7. Start from the repository root with `npm.cmd run dev`. OpenSSH must be available. Wait for the connected message before testing. If you prefer the [Stripe CLI](https://docs.stripe.com/cli/listen), remove STRIPE_DEV_WEBHOOK_ID and use the CLI listener’s secret instead.

```dotenv
STRIPE_SECRET_KEY="sk_test_REPLACE_ME"
STRIPE_PRICE_ID="price_REPLACE_ME"
STRIPE_WEBHOOK_SECRET="whsec_REPLACE_ME"
STRIPE_DEV_WEBHOOK_ID="we_REPLACE_ME"
```

For deployment, register your public HTTPS API URL ending in `/api/stripe/webhook` in [Workbench](https://dashboard.stripe.com/webhooks). Select snapshot events for `checkout.session.completed`, `invoice.paid`, `invoice.payment_failed`, `customer.subscription.updated` and `customer.subscription.deleted`. Use that destination’s own signing secret. Each environment needs matching keys, prices and portal settings. See [Stripe webhook instructions](https://docs.stripe.com/webhooks).

## 5. Restart and verify

Leave unused credentials blank. Replace each placeholder before enabling its group. Stop any existing dev session first, then run these in separate terminals from the project root.

```powershell
npm.cmd run dev
```

```powershell
Invoke-RestMethod http://localhost:5000/api/services
```

The flags indicate configuration presence only. Test each feature independently.

- **Mail** — Register a disposable listener with an address you control. Sign in immediately, open the optional verification link while signed in, then sign out and test password reset. The localhost links must open on the computer running the app.
- **Billing** — Open the listener’s Subscription tab. Use [Stripe’s test card](https://docs.stripe.com/testing) `4242 4242 4242 4242`, a future expiry and any three-digit CVC in sandbox Checkout. Confirm the redirect, successful webhook responses, Elite access after reload and customer portal access. Never use real payment details for this test.
- **Gemini** — With an Elite listener, generate For You or Mood. An artist can also draft a description. In browser Developer Tools, look at the API response body for `source` equal to `gemini`. A value of `local` means the fallback ran. Avoid sharing request headers, cookies or tokens.
