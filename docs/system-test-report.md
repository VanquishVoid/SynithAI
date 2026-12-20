# SynithAI system test report

## Deployment rehearsal · 20 December 2026

Tested the staged app in a separate directory without developer environment files. See [deployment instructions](deployment.md) for host settings and rollout checks.

| Check | Result |
| --- | --- |
| Clean build | Passed with Node 24.24.0 and 26.14.0 on Windows. Vite built the client and the server ran with production dependencies. npm warned that dottie 2.0.7 is deprecated. |
| Automated checks | 24 server tests, one client test and one production routing test passed on both runtimes. Client lint passed. The production dependency audits for root, client and server reported zero known vulnerabilities at test time. |
| Production HTTP | Express served the React app, assets, authentication links and Stripe return routes. Missing API, media and private file paths returned 404. Authenticated routes rejected missing tokens. |
| Browser | The compiled app used a loopback listener, disposable PostgreSQL and local media. Signup, immediate login, reload, Standard lock and disabled billing passed at 390 × 844. The simulated billing recovery check passed against local Vite. Elite playback passed 45 track transitions and 90 lyric seeks, plus delayed responses and rewind. |
| PostgreSQL and media | Repeated migrations passed on a disposable database. The Neon production read-only check found six migrations, 45 approved tracks, 16 published releases, six approved artists and one verified admin. All 45 signed range reads and cover checks passed against development storage. |
| Provider connections | The development SMTP login, Genius search and Gemini model listing succeeded. Stripe reported an active PHP 199 monthly sandbox Price and an enabled local endpoint. No mail was sent or card charged during this rehearsal. |
| Pending hosted checks | No public host, Linux CI result, production bucket playback, hosted email delivery, AI generation or hosted Checkout was verified in this run. Review the existing linked Stripe customer and rotate shared credentials before opening public access. |

## Earlier runs

20 December 2026 · Working tree based on 13c5038 · Windows · Node 26.14 · PostgreSQL 17.12 · Microsoft Edge

**Earlier test run.** The web client and API started together using the root dev script. SMTP, Stripe and Gemini credentials are pending. Live delivery, charging and AI quality remain unverified.

## Follow-up results

| Area | Verification |
| --- | --- |
| Storage | On the temporary Neon branch, uploaded an MP3 and cover with an empty local media path. Published the song, matched its signed byte range and full cover, then verified deletion of both temporary objects. A simulated cloud failure preserved the original avatar. |
| Pending tracks | The [previous playback failure](qa/pending.png) was reproduced. Following the fix, [the album hides the pending track](qa/after.png) and the playlist hides it too. Automated checks cover likes, track counts, public collections, reapproval, deletion review and publishing with no eligible tracks. |
| Mobile staff pages | The [admin overview](qa/adminOverview390.png), [review page](qa/adminReview.png) and [artist overview](qa/artistOverview390.png) fit 390 × 844. The five navigation views in each dashboard had no page overflow at 390 and 1440 pixels. Wide tables scroll inside the card. |
| Playlist validation | Blank names and names over 100 Unicode code points return 400. The tests verify the 100-character boundary and preservation of the previous image and visibility. |
| Email and billing | The original run checked missing settings for registration, recovery and purchase. Tested local SMTP delivery and failure, verification, reset, signed Stripe events, duplicate delivery, failed and recovered subscriptions, cancellation, checkout, portal and plan access with test doubles. No real emails or charges. |
| Recommendations | With Gemini unavailable, an Elite fixture received ten catalog mood matches and eight personalized recommendations. The artist used a local description draft. The browser issued two simulated voice requests, and next, shuffle and loop worked. Provider responses and outages were simulated in automated tests. |

## Scope

- All 11 automated tests passed on disposable PostgreSQL. All 82 declared API routes returned a successful response at least once. This measures route coverage, not every combination of data and state.
- Production Neon checks were read-only. The project reported 14 tables, six migrations, one admin, six catalog profiles, 16 albums, 45 songs and 45 album links. With local media disabled, all 45 protected range reads and all 45 covers matched their source bytes. An unsigned media request was rejected.
- In a separate local database, muted Edge audio started and advanced for all 45 tracks. No full-length listening or audio quality assessment was performed. Browser checks included sign-in, artist upload, admin publishing and listener visibility. The local site connected to Neon was checked for Discover, Artists, Plans, About, registration, recovery and login at 390 × 844 and 1440 × 900.
- Client lint and production build passed. All three npm dependency audits reported zero known vulnerabilities. No deployed site was inspected. The currently configured service flags are available from [the local API](http://localhost:5000/api/services).

## Route results

A measured run recorded 285 API responses including the successful preflight. Of these, 219 were successful and 63 were 4xx responses from negative tests. The remaining three were deliberate simulations of mail failure, failed cloud storage and Stripe reconciliation failure. The table excludes the preflight, static uploads and automatic HEAD handling. It records normalized paths and statuses without query strings or bodies.

| Method | API route | Responses by status and count |
| --- | --- | --- |
| GET | `/api/admin/applications` | 200 × 1 |
| POST | `/api/admin/applications/:id/approve` | 200 × 2 |
| POST | `/api/admin/applications/:id/reject` | 200 × 1 |
| GET | `/api/admin/delete-requests` | 200 × 1 |
| GET | `/api/admin/pending-songs` | 200 × 1 |
| PUT | `/api/admin/song/:id` | 200 × 1 |
| DELETE | `/api/admin/song/:id` | 200 × 1 |
| POST | `/api/admin/song/:id/approve` | 200 × 3 |
| POST | `/api/admin/song/:id/reject` | 200 × 1 |
| POST | `/api/admin/song/:id/reject-delete` | 200 × 1, 409 × 1 |
| GET | `/api/admin/stats` | 200 × 2, 403 × 1 |
| GET | `/api/admin/users` | 200 × 1, 403 × 1 |
| POST | `/api/ai/for-you` | 200 × 2, 403 × 1 |
| POST | `/api/ai/mood-queue` | 200 × 2, 400 × 1, 403 × 1 |
| POST | `/api/ai/write-description` | 200 × 2, 400 × 1, 403 × 1 |
| POST | `/api/albums` | 201 × 3, 403 × 1 |
| GET | `/api/albums/:id` | 200 × 4 |
| PUT | `/api/albums/:id` | 200 × 1 |
| DELETE | `/api/albums/:id` | 200 × 1 |
| POST | `/api/albums/:id/publish` | 200 × 3, 400 × 2 |
| POST | `/api/albums/:id/songs` | 201 × 3, 409 × 1 |
| DELETE | `/api/albums/:id/songs/:songId` | 200 × 1 |
| POST | `/api/albums/:id/unpublish` | 200 × 1 |
| GET | `/api/albums/my` | 200 × 1 |
| GET | `/api/albums/published` | 200 × 4 |
| POST | `/api/artist/:id/follow` | 200 × 2, 409 × 1 |
| DELETE | `/api/artist/:id/follow` | 200 × 1 |
| GET | `/api/artist/:id/follow-status` | 200 × 1 |
| PUT | `/api/artist/:id/notifications` | 200 × 1 |
| POST | `/api/artist/apply` | 201 × 3, 400 × 1, 409 × 1 |
| GET | `/api/artist/apply/status` | 200 × 3 |
| GET | `/api/artist/following/all` | 200 × 1 |
| GET | `/api/artist/insights` | 200 × 1 |
| GET | `/api/artist/my-followers-count` | 200 × 1 |
| GET | `/api/artist/my-songs` | 200 × 3 |
| PUT | `/api/artist/song/:id` | 200 × 2 |
| DELETE | `/api/artist/song/:id` | 200 × 2, 409 × 1 |
| POST | `/api/artist/upload` | 201 × 2 |
| GET | `/api/auth/artist/:username` | 200 × 5 |
| PUT | `/api/auth/change-password` | 200 × 1, 401 × 1 |
| POST | `/api/auth/forgot-password` | 200 × 3 |
| POST | `/api/auth/login` | 200 × 20, 401 × 2, 403 × 12 |
| GET | `/api/auth/me` | 200 × 3, 401 × 1 |
| GET | `/api/auth/notifications` | 200 × 5 |
| DELETE | `/api/auth/notifications` | 200 × 1 |
| DELETE | `/api/auth/notifications/:id` | 200 × 1 |
| PUT | `/api/auth/notifications/:id/read` | 200 × 1 |
| PUT | `/api/auth/notifications/read-all` | 200 × 1 |
| GET | `/api/auth/notifications/wait` | 204 × 1 |
| PUT | `/api/auth/profile` | 200 × 4, 400 × 1, 503 × 1 |
| POST | `/api/auth/register` | 201 × 12, 409 × 1, 503 × 1 |
| POST | `/api/auth/resend-verification` | 200 × 1 |
| POST | `/api/auth/reset-password` | 200 × 1, 400 × 1 |
| POST | `/api/auth/verify-email` | 200 × 13, 400 × 12 |
| GET | `/api/catalog` | 200 × 3 |
| GET | `/api/health` | 200 × 1 |
| GET | `/api/library/likes` | 200 × 5 |
| POST | `/api/library/likes/:songId` | 200 × 4, 404 × 1 |
| POST | `/api/library/save-album/:albumId` | 200 × 1 |
| POST | `/api/library/save-playlist/:playlistId` | 200 × 2 |
| GET | `/api/library/saved` | 200 × 2 |
| POST | `/api/playlist` | 201 × 4, 400 × 2 |
| PUT | `/api/playlist/:id` | 200 × 4, 400 × 3 |
| DELETE | `/api/playlist/:id` | 200 × 1 |
| POST | `/api/playlist/:id/songs` | 201 × 2, 409 × 1 |
| DELETE | `/api/playlist/:id/songs/:songId` | 200 × 1 |
| GET | `/api/playlist/my` | 200 × 3 |
| GET | `/api/playlist/public` | 200 × 5 |
| GET | `/api/services` | 200 × 1 |
| POST | `/api/songs/:id/play` | 200 × 2, 403 × 2, 404 × 1 |
| POST | `/api/songs/:id/skip` | 200 × 6, 403 × 1 |
| GET | `/api/songs/approved` | 200 × 1 |
| GET | `/api/songs/cover/:filename` | 200 × 1 |
| GET | `/api/songs/history` | 200 × 2 |
| GET | `/api/songs/lyrics` | 200 × 3, 403 × 2 |
| GET | `/api/songs/my-usage` | 200 × 2 |
| GET | `/api/songs/stream/:filename` | 206 × 3 |
| POST | `/api/stripe/create-checkout-session` | 200 × 2 |
| POST | `/api/stripe/portal` | 200 × 1 |
| GET | `/api/stripe/status` | 200 × 8 |
| POST | `/api/stripe/verify-session` | 200 × 1, 400 × 1, 403 × 1 |
| POST | `/api/stripe/webhook` | 200 × 7, 400 × 1, 500 × 1 |

## Repeating the checks

Follow the [local setup and test instructions](../README.md#tests) and use an empty local PostgreSQL database. The test command refuses hosted database URLs.

```powershell
npm --prefix server test
npm --prefix client run lint -- --max-warnings 0
npm --prefix client run build
npm audit
npm --prefix server audit
npm --prefix client audit
```

The route table records a historical run before optional email verification. Current listener and artist registrations return 201 when mail delivery fails. Sign-in succeeds before verification with the correct credentials. Admins still require verification. The browser checks and disabled-service checks were separate from the automated suite. For the read-only production media verification, confirm the selected Neon branch and bucket against the [recovery guide](neon-catalog.md) before running the following commands. The media verifier downloads covers and audio ranges.

```powershell
node server/catalog/run.js production status
node server/catalog/verify.js
```
