CREATE TABLE IF NOT EXISTS "users" (
  "id" SERIAL ,
  "username" VARCHAR(50) NOT NULL,
  "email" VARCHAR(100) NOT NULL UNIQUE,
  "password" VARCHAR(255) NOT NULL,
  "role" VARCHAR(20) NOT NULL DEFAULT 'user',
  "artist_status" VARCHAR(20) DEFAULT NULL,
  "bio" TEXT DEFAULT NULL,
  "avatar_path" VARCHAR(255) DEFAULT NULL,
  "subscription_status" VARCHAR(20) NOT NULL DEFAULT 'free',
  "stripe_customer_id" VARCHAR(100) DEFAULT NULL,
  "stripe_subscription_id" VARCHAR(100) DEFAULT NULL,
  "subscription_ends_at" TIMESTAMP WITH TIME ZONE DEFAULT NULL,
  "daily_plays" INTEGER NOT NULL DEFAULT 0,
  "skips_used" INTEGER NOT NULL DEFAULT 0,
  "last_reset_date" DATE DEFAULT NULL,
  "reset_token" VARCHAR(255) DEFAULT NULL,
  "reset_token_expiry" TIMESTAMP WITH TIME ZONE DEFAULT NULL,
  "is_verified" BOOLEAN NOT NULL DEFAULT false,
  "verification_token" VARCHAR(255) DEFAULT NULL,
  "created_at" TIMESTAMP WITH TIME ZONE NOT NULL,
  "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL, PRIMARY KEY ("id"));

CREATE TABLE IF NOT EXISTS "artist_applications" (
  "id" SERIAL ,
  "user_id" INTEGER NOT NULL REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "real_name" VARCHAR(100) NOT NULL,
  "artist_name" VARCHAR(100) NOT NULL,
  "bio" TEXT NOT NULL,
  "genre" VARCHAR(100) NOT NULL,
  "country" VARCHAR(80),
  "facebook_url" VARCHAR(255),
  "youtube_url" VARCHAR(255),
  "soundcloud_url" VARCHAR(255),
  "reason" TEXT NOT NULL,
  "status" VARCHAR(20) NOT NULL DEFAULT 'pending',
  "admin_note" TEXT,
  "created_at" TIMESTAMP WITH TIME ZONE NOT NULL,
  "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL, PRIMARY KEY ("id"));

CREATE TABLE IF NOT EXISTS "songs" (
  "id" SERIAL ,
  "artist_id" INTEGER NOT NULL REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "title" VARCHAR(200) NOT NULL,
  "genre" VARCHAR(80),
  "description" TEXT,
  "file_path" VARCHAR(500) NOT NULL,
  "cover_path" VARCHAR(500),
  "duration" INTEGER,
  "status" VARCHAR(20) NOT NULL DEFAULT 'pending',
  "admin_note" TEXT,
  "plays" INTEGER NOT NULL DEFAULT 0,
  "created_at" TIMESTAMP WITH TIME ZONE NOT NULL,
  "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL, PRIMARY KEY ("id"));

CREATE TABLE IF NOT EXISTS "albums" (
  "id" SERIAL ,
  "artist_id" INTEGER NOT NULL REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "title" VARCHAR(200) NOT NULL,
  "description" TEXT,
  "cover_path" VARCHAR(500),
  "genre" VARCHAR(80),
  "status" VARCHAR(20) NOT NULL DEFAULT 'draft',
  "created_at" TIMESTAMP WITH TIME ZONE NOT NULL,
  "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL, PRIMARY KEY ("id"));

CREATE TABLE IF NOT EXISTS "album_songs" (
  "id" SERIAL ,
  "album_id" INTEGER NOT NULL REFERENCES "albums" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "song_id" INTEGER NOT NULL REFERENCES "songs" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "track_no" INTEGER DEFAULT 1,
  "created_at" TIMESTAMP WITH TIME ZONE NOT NULL, UNIQUE ("album_id",
  "song_id"), PRIMARY KEY ("id"));

CREATE TABLE IF NOT EXISTS "playlists" (
  "id" SERIAL ,
  "userId" INTEGER NOT NULL REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "name" VARCHAR(100) NOT NULL,
  "description" TEXT,
  "visibility" varchar(10) CHECK ("visibility" IN ('public','private')) DEFAULT 'private',
  "coverPath" VARCHAR(255),
  "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL,
  "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL, PRIMARY KEY ("id"));

CREATE TABLE IF NOT EXISTS "playlist_songs" (
  "id" SERIAL ,
  "playlistId" INTEGER NOT NULL REFERENCES "playlists" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "songId" INTEGER NOT NULL REFERENCES "songs" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "position" INTEGER DEFAULT 0,
  "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL,
  "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL, UNIQUE ("playlistId",
  "songId"), PRIMARY KEY ("id"));

CREATE TABLE IF NOT EXISTS "song_likes" (
  "id" SERIAL ,
  "userId" INTEGER NOT NULL REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "songId" INTEGER NOT NULL REFERENCES "songs" ("id") ON DELETE NO ACTION ON UPDATE CASCADE,
  "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL,
  "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL, PRIMARY KEY ("id"));

CREATE TABLE IF NOT EXISTS "saved_albums" (
  "id" SERIAL ,
  "userId" INTEGER NOT NULL REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "albumId" INTEGER NOT NULL REFERENCES "albums" ("id") ON DELETE NO ACTION ON UPDATE CASCADE,
  "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL,
  "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL, PRIMARY KEY ("id"));

CREATE TABLE IF NOT EXISTS "saved_playlists" (
  "id" SERIAL ,
  "userId" INTEGER NOT NULL REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "playlistId" INTEGER NOT NULL REFERENCES "playlists" ("id") ON DELETE NO ACTION ON UPDATE CASCADE,
  "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL,
  "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL, PRIMARY KEY ("id"));

CREATE TABLE IF NOT EXISTS "followers" (
  "id" SERIAL ,
  "user_id" INTEGER NOT NULL REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "artist_id" INTEGER NOT NULL REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "notifications" BOOLEAN DEFAULT true,
  "created_at" TIMESTAMP WITH TIME ZONE NOT NULL,
  "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL, PRIMARY KEY ("id"));

CREATE UNIQUE INDEX IF NOT EXISTS "followers_user_id_artist_id" ON "followers" ("user_id",
  "artist_id");

CREATE TABLE IF NOT EXISTS "notifications" (
  "id" SERIAL ,
  "user_id" INTEGER NOT NULL REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "type" VARCHAR(255) NOT NULL,
  "title" VARCHAR(255) NOT NULL,
  "message" TEXT NOT NULL,
  "is_read" BOOLEAN DEFAULT false,
  "link" VARCHAR(255),
  "created_at" TIMESTAMP WITH TIME ZONE NOT NULL,
  "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL, PRIMARY KEY ("id"));
