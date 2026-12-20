# Restoring the Synith AI catalog on Neon

The recovery source is the audio and cover files in server/uploads plus [the release manifest](../server/catalog/releases.json). This rebuilds a catalog from files. It cannot restore Supabase users, passwords, subscriptions, listening history, playlists, or original IDs.

## What was recovered

- 45 approved song rows and 45 album links on 16 published releases. Each album contains only the available uploads. Track positions are relative to that subset. Genres and order are curated.
- Six approved, non-login artist profiles for Radiohead, Coldplay, Malcolm Todd, Chase Atlantic, Ariana Grande and Arthur Nery. Their internal addresses use the reserved catalog.invalid domain. These profiles cannot authenticate or request resets.
- The 45 uploads have 42 distinct SHA-256 values. Both copies of Earrings, Mr. Incorrect and Fix You are intentionally retained. Yellow and the two Earrings uploads had no reliable identifying tags. Their titles were inferred from associated artwork and runtime and are marked inferred in the manifest. Yellow contains AAC in an MP4 container despite its extension.
- 45 audio objects and 45 matched covers in the private synith-media bucket. The importer leaves unmatched uploads on disk.

## Running the recovery tools

Use Node 24 or 26 with server development dependencies installed. Run from the repository root. Inspect the selected project and branch before changing configuration. Project misty-credit-28416897 uses production branch br-snowy-sun-bifx3jd8. The catalog tools check the branch ID and use that branch's direct connection from the specified env file. Keep secrets outside Git.

For a new rehearsal, use a fresh disposable Neon branch, provision the private bucket declared in neon.ts there, and pull its settings to .local-check/rehearsal.env. Set SYNITH_REHEARSAL_BRANCH to its actual branch ID. Substitute rehearsal for production in the commands below. Rehearsal media sync checks just the first song and cover. The catalog import still covers the entire manifest.

For production, confirm the root .env.local was pulled for production and take a backup before a new import. The existing production catalog is already populated. Use status for read-only counts.

```powershell
node server/catalog/run.js production status
```

On a new target, run these steps in order. Media sync checks hashes by downloading each object, adds only missing objects and refuses mismatches. It is separate from the database transaction. The database importer will refuse a partial match or conflicting artist identity.

```powershell
node server/catalog/run.js production migrate
node server/catalog/run.js production media
node server/catalog/run.js production catalog
node server/catalog/run.js production check-media
node server/catalog/verify.js
```

The final verifier uses the app's configured database and bucket with an empty temporary media directory. It checks signed byte ranges, full covers, catalog mapping and access without a ticket. It leaves play counters untouched. The separate HTTP integration suite uses disposable local PostgreSQL.

## Runtime and access

The app uses local files first, then reads missing media through the API from Neon. The root Neon env file supplies storage settings when it also supplies the database. With explicit deployment settings, set SYNITH_STORAGE=neon and supply AWS_ENDPOINT_URL_S3, AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY and AWS_REGION for that same branch. Keep all these values server-side. With Neon storage configured, uploads go directly to the private bucket. The API validates each request, writes the objects, then saves their keys in Postgres. Failed writes leave the prior record intact. Failed database saves trigger cleanup of newly stored files. Replacements and deletions clean up generated UUID keys on a best-effort basis. Imported media stays archived because its cover keys may be shared by multiple records. Disk mode requires a persistent UPLOAD_DIR in production. Check /api/services for the active storage mode.

The app administrator is a Synith account. The operator can pipe a JSON object containing email and password on standard input to `node server/catalog/administrator.js production create` for a new, owner-confirmed address. Generate a random password of 20 to 72 bytes, save it in a secure credential store first, and never put it on the command line. Creation marks this address verified, hashes the password with bcrypt and checks login and the protected dashboard over loopback. Existing addresses are rejected. Use the verify action with the same input for login checks without creating an account.
