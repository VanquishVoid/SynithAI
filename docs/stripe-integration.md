# SynithAI Elite subscription review

Stripe MCP authenticated through OAuth and the Stripe implementation planner ran in the SynithAI sandbox. The planner result is a draft. The sandbox now uses an active monthly Price and a default customer portal. The local server has its own test key, Price ID and signing secret in the ignored server/.env file.

## Launch scope

Listeners buy Elite from SynithAI for **₱199 per month** on the web. Use Stripe-hosted Checkout in subscription mode for the first payment, Stripe Billing for renewals, and the customer portal for subscription management. One recurring Price covers this offer. Avoid adding a second payment flow for the first invoice. See [Stripe's subscription guide](https://docs.stripe.com/payments/checkout/build-subscriptions).

Defer artist payouts and Connect onboarding. Before enabling payouts, decide which revenue is shared, which plays qualify, who covers refunds and disputes, and where artists and the platform operate. If a subscription ultimately funds multiple artists, evaluate [separate charges and transfers](https://docs.stripe.com/connect/separate-charges-and-transfers) and keep a per-artist ledger. No funds should be routed to artists during the Elite launch.

## Stripe planner draft compared with SynithAI

| Decision | Planner guidance and application impact |
| --- | --- |
| Checkout and pricing | Keep hosted Checkout, flat-rate monthly pricing and the customer portal. The app already offers a free tier. Keep that tier and assume no paid trial unless the product owner chooses one. |
| Billing cycle | The planner recommends [flexible billing](https://docs.stripe.com/billing/subscriptions/billing-mode) with payment up front. The current Checkout call does not specify billing mode. Check the effective mode in the sandbox and test renewal and proration before making changes. |
| Cancellation | Configure [cancellation at period end](https://docs.stripe.com/billing/subscriptions/cancel) in the portal. Test that paid access remains until the period ends and is revoked after cancellation. |
| Payment recovery | Evaluate [Smart Retries](https://docs.stripe.com/billing/revenue-recovery/smart-retries), failed-payment emails and automatic card updates. The current plan function removes Elite access immediately on a past-due status. Decide whether to allow a grace period and what happens after all retries fail. Test both recovery and exhausted retries. |
| Tax and merchant setup | Confirm the business registration country and applicable obligations before enabling Stripe Tax. Assess Managed Payments eligibility and preference separately. PHP pricing alone does not determine the merchant's location. |

## Current implementation

- [React client](../client/src/pages/UserDashboard.jsx) starts Checkout and opens the billing portal. [The return page](../client/src/pages/SubscriptionSuccess.jsx) asks the API to verify the Checkout Session.
- [Express billing routes](../server/Routes/stripe.js) associate Stripe customers with SynithAI account IDs, omit unverified signup email addresses, read the Price server-side and check the session's customer, metadata, mode and payment state. Preserve these checks because listener email verification is optional.
- [Express middleware](../server/app.js) preserves raw webhook bodies. Signature verification runs before subscription updates. Duplicate delivery is safe for the tested repeat of the same completed checkout. There is no durable record of processed event IDs.
- The API stores subscription ID, status and end date in PostgreSQL. [Playback](../server/Routes/songs.js) and [AI](../server/Routes/ai.js) use the stored premium flag. Stripe settings missing from the server disable billing actions.

## Changes to prioritize

| Priority | Finding and recommendation | Acceptance check |
| --- | --- | --- |
| Before taking payments | Checkout uses a one-minute idempotency key. Two open sessions created in different minutes can outlive that window. Persist one pending session per user and price, reuse open sessions and check Stripe for existing subscriptions before replacement. Enable [single-subscription controls](https://docs.stripe.com/payments/checkout/limit-subscriptions) and route existing subscribers to the portal. | Two tabs and a retry after the minute changes produce at most one paid subscription. A canceled or expired attempt can be retried. |
| Before taking payments | Access can stay premium after a missed webhook. Use the recorded period end to trigger reconciliation with Stripe. Run a scheduled check for stale rows, define a bounded grace policy for outages and reconcile at sign-in or before protected access. | A missed cancellation eventually removes access. A renewed subscriber retains it. A temporary Stripe outage preserves the agreed grace period. |
| Before taking payments | Checkout and portal errors expose provider details. Signature failures also echo the error. Return generic messages with request IDs and log only safe diagnostics. | Rejected signatures and Stripe failures return no provider payload, API key, signature or account details. |
| Before scaling | Persist event IDs and processing status. Apply updates atomically and allow failed work to retry. Guard against an older checkout replacing a newer subscription. Keep raw-body signature verification and retrieve current state for ambiguous events. See [Stripe webhooks](https://docs.stripe.com/webhooks). | Replay events out of order and concurrently. A retry after a transient failure succeeds exactly once. |
| When adding payment methods | Checkout pins card payments. Before enabling [dynamic payment methods](https://docs.stripe.com/payments/payment-methods/dynamic-payment-methods), handle [delayed payment success and failure](https://docs.stripe.com/payments/checkout/fulfill-orders). A completed, unpaid session currently leaves no subscription mapping for a later invoice. | An unpaid session grants no access. A later successful payment enables Elite without a browser return, and failure keeps the account free. |

## Sandbox checklist

1. Use one Stripe sandbox and an isolated PostgreSQL database or Neon test branch. This checkout uses the development branch locally. Keep sandbox customers and test entitlements out of the production database. Use separate Stripe sandboxes for local and hosted testing.
2. Create or reuse an active **SynithAI Elite** recurring Price with currency PHP, unit amount 19900 in centavos and a one-month interval. Save a [portal configuration](https://docs.stripe.com/billing/subscriptions/customer-portal) in the same sandbox.
3. In [Stripe API keys](https://dashboard.stripe.com/test/apikeys), prefer a [restricted test key](https://docs.stripe.com/keys/restricted-api-keys) scoped to creating customers, creating and reading Checkout Sessions, retrieving subscriptions and creating portal sessions. Confirm access using test calls. Keep secrets out of source control, chat, client code and Vite variables.
4. Follow the [local setup guide](provider-setup.md#4-stripe-subscriptions). Set `STRIPE_SECRET_KEY`, `STRIPE_PRICE_ID` and `STRIPE_WEBHOOK_SECRET` in the ignored `server/.env`. Use the dedicated sandbox destination’s signing secret with automatic forwarding. Deployed destinations use their own signing secrets. Restart the API after editing environment values.
5. Check [service status](http://localhost:5173/api/services). The billing flag only checks that values are present. Use [Stripe test payment methods](https://docs.stripe.com/testing) to exercise hosted Checkout in the sandbox with a disposable account, then close the tab before redirect and confirm the signed webhook still grants Elite. Repeat with a declined payment, portal cancellation, renewal, failed renewal and recovery. Check both the database and protected API behavior.
6. Before live use, confirm business eligibility, tax obligations, cancellation terms, verified webhook delivery over HTTPS and separate live keys, Price, portal and database. Keep Connect disabled for this phase.

### Recovering a disabled billing button

On Plans or Subscription, **Checking billing…** means the app is checking [service status](http://localhost:5173/api/services). A failed check retries after five seconds. If the API explicitly reports billing disabled, the app checks again after 30 seconds. Returning to the tab, reconnecting or pressing Retry also rechecks availability. Retry only checks status. Select Upgrade or Manage separately after the check succeeds.

If the response still has `billing: false`, confirm the three Stripe settings and restart the API after editing `server/.env`. The local browser regression check is in [billing-availability.browser.js](../client/test/billing-availability.browser.js). It uses an isolated browser context and mocks API responses.

## Automatic local sandbox webhooks

This checkout uses the Neon **development** branch. Run `npm.cmd run dev` from the repository root. The launcher starts Vite and the API, waits for the API to respond, and connects the dedicated test destination. Wait for `[stripe] Sandbox webhook connected` before testing. No second terminal or Stripe CLI is needed.

- The ignored `server/.env` contains the test API key, recurring Price ID, signing secret and `STRIPE_DEV_WEBHOOK_ID` for this destination. Never commit those settings. To opt out, leave the last value empty and restart. If you use the Stripe CLI instead, use that listener's own signing secret.
- Use a dedicated sandbox destination marked with Stripe metadata `purpose=synithai-sandbox-local` and the five snapshot event types below. The key must be able to read and update that destination. Do not share it with production, staging, or another developer. The destination URL changes on each connection.
- The development launcher uses OpenSSH on port 22 and a [localhost.run tunnel](https://localhost.run/docs/cli/). It pins the provider's ED25519 host key, opens a separate loopback listener and only forwards signed sandbox POSTs to `/api/stripe/webhook`. The provider handles sandbox traffic. No frontend, database, or general API port is published. Do not remove host verification to work around an SSH connection problem.
- The API checks the signature and event mode again. The dashboard refreshes the plan on focus and during its existing notification checks while Subscription is visible. A true billing flag on `/api/services` indicates the server has credentials. Confirm forwarding separately from the terminal and Stripe Workbench.
- On an SSH disconnect the launcher attempts to disable its destination and reconnects after 15 seconds. Ctrl+C requests shutdown. Wait for `Sandbox destination disabled`. After a forced exit or network outage, verify the endpoint in [Workbench](https://dashboard.stripe.com/test/webhooks). Disable any stale temporary URL. Changes during downtime can require event redelivery or reconciliation.

## Deployment checklist

1. Use a stable HTTPS frontend, API, and webhook destination. Build with `npm.cmd --prefix client run build`, serve `client/dist` with SPA fallback and proxy `/api/` and `/uploads/` to the API. Preserve raw request bodies and the Stripe-Signature header. For separate origins set `VITE_API_URL` before building.
2. Configure `NODE_ENV=production`, the exact HTTPS `CLIENT_URL`, independent JWT and provider secrets, and explicit database and storage credentials. Run migrations against the intended database after taking a backup. Start the API with `npm.cmd --prefix server start`. The production server never opens a development tunnel or loads the root Neon fallback file.
3. Use a dedicated HTTPS endpoint and its matching `STRIPE_WEBHOOK_SECRET`. Subscribe to `checkout.session.completed`, `invoice.paid`, `invoice.payment_failed`, `customer.subscription.updated`, and `customer.subscription.deleted`. Omit `STRIPE_DEV_WEBHOOK_ID`. Use separate sandbox and live customer records. Audit any test customer IDs or premium entitlements already present in the deployment database before enabling live billing.
4. Verify the [Stripe webhook](https://docs.stripe.com/webhooks) from a hosted sandbox first. Test a checkout without a browser return, renewal failure, recovery and cancellation. Confirm the deployment's email delivery, AI model availability, lyrics fallback, media ranges and uploads separately.
5. Monitor [Neon Free usage](https://neon.com/docs/introduction/plans). Compute and storage limits are shared across project branches. Avoid frequent database health queries. A site that regularly reads from the database can prevent scale-to-zero. Measure audio transfer and storage before opening public streaming.

## Repeat test with automatic forwarding

The root dev command connected, recovered from a forced SSH disconnect, and disabled the destination on shutdown. The run used isolated PostgreSQL and real Stripe sandbox Checkout. All 17 forwarded events returned HTTP 200. Tests covered decline and retry, mobile cancellation, portal scheduling, session ownership, duplicate upgrade refusal, a blocked browser return, a test-clock renewal failure, recovery, and cancellation. All temporary subscriptions were canceled.

A separate local production-mode smoke test used the compiled client, explicit PostgreSQL settings, same-origin routing and an SPA fallback. Sign-in, opening Subscription, and loading the current plan passed at 1280 × 720 and 390 × 844. A signed test request was accepted and an invalid signature was rejected. An actual hosted deployment and live charges have not been tested.

## Verification evidence

The two Stripe-focused [integration tests](../server/test/integration.test.js) passed against isolated PostgreSQL and simulated Stripe responses. They cover unverified email handling, Checkout, customer mismatch, portal, unsigned webhook rejection, repeated completion, failed payment, recovery, retry and cancellation. They do not establish that real credentials, the Price, portal settings, sandbox Checkout or webhook forwarding are correctly configured.

### Stripe sandbox run on December 20, 2026

Used temporary local PostgreSQL, isolated listener accounts, Stripe-hosted test Checkout and a webhook-only HTTPS tunnel. No live payments were made.

| Scenario | Result |
| --- | --- |
| Decline and retry | Stripe declined the first card and the account stayed Free. The replacement test card paid a PHP 199 invoice and the verified browser return opened Elite. |
| Mobile abandonment | At 390 × 844, leaving Checkout returned to the cancellation page with Free access. |
| Authorization | A different listener's session verification returned 403. An already subscribed listener's upgrade request returned 400. |
| Portal | Customer portal displayed the monthly charge and scheduled cancellation at the paid-through date. Elite remained active. |
| Webhook only | A second paid checkout activated Elite while the browser success handler was blocked. The public receiver rejected an unsigned request with 400 and an unrelated API path with 404. |
| Renewal and cancellation | A Stripe test clock with a seeded local subscription simulated a failed renewal, recovery and end-of-period cancellation. Access changed from Elite to Free, back to Elite, then to Free. |
| Cleanup | All 14 signed deliveries across the five event types returned 200. All 14 server integration tests passed separately. QA subscriptions were canceled, the unused Checkout Session expired, the test clock was deleted, the Stripe destination was disabled, and the tunnel and temporary database were closed. |

A permanent HTTPS webhook destination and environment-specific credentials are required before deployment. No live merchant eligibility or real-card processing was tested.
