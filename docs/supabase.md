# Moving Synith AI to Supabase

Use PostgreSQL as the database behind the existing Express server. React calls Express. Keep the current password hashes, JWT login, numeric IDs and Stripe references. Moving these accounts into Supabase Auth would be a separate project. Never put a database URL, secret key or service-role key in Vite.

## Choose a path

- **Already on Supabase and staying in that project** — back up the project, rehearse the upgrade on a copy, and run the repository migrations against the existing database once. Skip the data transfer. Check for duplicate Stripe customer IDs and pending email verifications before launch.
- **Starting fresh** — follow Setup, then register the first accounts. The Git clone has audio files but no application rows. A fresh schema cannot reconstruct titles, owners, playlists or accounts.
- **Moving existing data to a new project** — first rehearse Setup and Transfer on an empty staging project. Repeat on a separate empty destination for cutover. Preserve the original database for rollback.

## Setup

1. Choose a region close to the API. Singapore (ap-southeast-1) is a good starting point for a Philippines-based audience with a Singapore API. Confirm latency from the actual host.
2. In a dedicated project for Express, disable the Data API if unused. Keep app tables inaccessible to anon and authenticated. If another application needs the Data API, review grants and enable RLS before loading any data. Existing Express JWTs do not establish Supabase Auth sessions. Use the table owner for migrations and a dedicated runtime login with only the grants it needs. Test access with that login.
3. In Connect, copy the **Session pooler** URI on port 5432 for IPv4 networks. Direct port 5432 works for an IPv6-capable API host. Use the dashboard hostname and username exactly. Percent-encode special characters in URI passwords. Avoid the transaction pooler for migration work.
4. Follow the [installation steps](../README.md). In server/.env use DATABASE_URL for the target, DB_SSL=true, and the trusted CA if required. Remove local DB_SSL=false. For a private CA set NODE_EXTRA_CA_CERTS in the process environment before launching Node. Confirm the destination host and database before continuing.
5. From the repository root run `npm --prefix server run migrate`. This creates the 12 original app tables plus listening_history and schema_migrations. It does not copy data. Keep the API stopped during the transfer.

## Transfer between databases

These commands assume a trusted PostgreSQL source using the app's public schema, a new empty target after Setup, matching column names and compatible types. If the previous app used MySQL, do not use this procedure. Compare schemas first. Stop for unexpected columns, extra business tables or custom enum values. Preserve any additional business data explicitly. The migration command is the only schema writer in this example.

Install the PostgreSQL client utilities for a compatible major version. Configure two local libpq service entries named synith_source and synith_target using a protected password file and verified TLS for hosted databases. Use a private encrypted backup location outside Git. Take a full source backup first. Pause uploads, user writes, scheduled jobs and billing event processing for the final copy. Plan to replay missed Stripe events after cutover.

Run in PowerShell. This example selects only the Synith tables. It excludes platform schemas and migration ledgers.

```powershell
$ErrorActionPreference = 'Stop'
$tables = @('users','artist_applications','songs','albums','album_songs','playlists',
  'playlist_songs','song_likes','saved_albums','saved_playlists','followers','notifications','listening_history')
$filters = $tables | ForEach-Object { "--table=public.$_" }
$archive = Join-Path $env:SYNITH_BACKUP_DIR 'synith-data.dump'
if (Test-Path -LiteralPath $archive) { throw 'Choose a new backup directory.' }
pg_dump --dbname=service=synith_source --format=custom --data-only --no-owner --no-privileges --file=$archive @filters
if ($LASTEXITCODE) { throw 'Export failed.' }
pg_restore --list $archive
if ($LASTEXITCODE) { throw 'Cannot inspect backup.' }
```

Inspect the table list and counts before restoring. An older source may lack listening_history. Missing users or songs should be investigated. Verify that the target is empty and that both connections are pointed at the intended projects.

```powershell
pg_restore --dbname=service=synith_target --data-only --no-owner --no-privileges --single-transaction --exit-on-error $archive
if ($LASTEXITCODE) { throw 'Restore failed. Do not cut over.' }
```

A selective dump may omit sequences. On the **new target only**, while writers are stopped, run the following SQL in the SQL editor. This advances identity counters to the imported IDs. Do not run it on an active system.

```sql
DO $$
DECLARE t text; seq text; last_id bigint;
BEGIN
  FOREACH t IN ARRAY ARRAY['users','artist_applications','songs','albums','album_songs',
    'playlists','playlist_songs','song_likes','saved_albums','saved_playlists','followers','notifications']
  LOOP
    seq := pg_get_serial_sequence('public.' || t, 'id');
    EXECUTE format('SELECT max(id) FROM public.%I', t) INTO last_id;
    IF seq IS NOT NULL AND last_id IS NOT NULL THEN
      PERFORM setval(seq::regclass, last_id, true);
    END IF;
  END LOOP;
END $$;
```

Compare exact counts on both databases for every transferred table using `SELECT count(*) FROM public.users;` and equivalent queries for the other names. Validate a sample of joins, including playlist order, album ownership, likes and Stripe status. Check that new registrations receive unused IDs. Older accounts without a verified flag may need to request a new verification email.

## Files and cutover

- Copy the authoritative songs, covers and avatars directories to the persistent UPLOAD_DIR, preserving names and case. Compare file hashes and confirm every database path resolves. Do not assume the Git samples are the complete catalog.
- Supabase Storage is optional. The existing adapter uses a filesystem. Switching to a bucket requires implementing upload, replacement, deletion and signed private playback with range support. Do not point UPLOAD_DIR at a bucket URL.
- Test login, password reset, artist upload, moderation, stream seeking, playlist edits, AI and Stripe test-mode checkout. Use staging email and billing credentials. Check that production webhook traffic will reach only the active API.
- Switch server configuration, restart the API, verify /api/health and /api/catalog, then resume writes. If validation fails before resuming writes, switch back to the untouched source and its original media volume. If new writes occurred, reconcile them before rollback. Retain backups under your retention policy.

## References

[Supabase regions](https://supabase.com/docs/guides/platform/regions) · [Connection modes](https://supabase.com/docs/guides/database/connecting-to-postgres) · [Postgres migration](https://supabase.com/kb/guides/migrate-from-postgres) · [Data API access](https://supabase.com/docs/guides/api/securing-your-api) · [Private media](https://supabase.com/docs/guides/storage/buckets/fundamentals) · [pg_dump](https://www.postgresql.org/docs/current/app-pgdump.html) · [pg_restore](https://www.postgresql.org/docs/current/app-pgrestore.html)
