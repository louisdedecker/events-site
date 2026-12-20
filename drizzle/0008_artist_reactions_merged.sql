-- Feature 004 (task 3): one liked / disliked state per artist. Drizzle generated the structure changes; the steps that
-- move the data are written by hand. Everything runs in one transaction: an error leaves the old tables as they were.

-- The old version of the app still answers while this runs (deploy): it waits, so no tap is lost in between.
LOCK TABLE "user_artist_reactions", "user_artists", "artists" IN ACCESS EXCLUSIVE MODE;--> statement-breakpoint

-- artistMatchKey() of src/lib/your-artists/names.ts in SQL; pg_temp = gone when the connection closes. It takes names
-- already in lower case (artist_key and the pasted names are, by JavaScript): PostgreSQL's lower() depends on the server.
CREATE FUNCTION pg_temp.artist_match_key(lower_name text) RETURNS text LANGUAGE sql AS $$
  WITH spaces AS (
    -- what \s is in JavaScript (PostgreSQL's \s depends on the server); "è" = "e" + an accent (NFD), accent removed
    SELECT regexp_replace(
      regexp_replace(normalize(lower_name, NFD), '[\u0300-\u036f]', '', 'g'),
      '[\u0009-\u000d\u0020\u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000\ufeff]+', ' ', 'g') AS s
  ), keys AS (
    SELECT btrim(normalize(s, NFC)) AS cleaned,
      regexp_replace(
        regexp_replace(
          btrim(replace(replace(replace(replace(translate(s, 'яøđłð', 'rodld'),
            'æ', 'ae'), 'œ', 'oe'), 'ß', 'ss'), 'þ', 'th')),
          '^the ', ''),
        '[^a-z0-9]', '', 'g') AS normed
    FROM spaces
  )
  SELECT CASE WHEN length(normed) > 1 THEN normed ELSE cleaned END FROM keys
$$;--> statement-breakpoint

-- The new content of user_artist_reactions: per user and artist the most recent reaction; a pasted artist is liked,
-- unless the user reacted to that artist.
CREATE TEMP TABLE "merged_reactions" AS
SELECT DISTINCT ON (user_id, match_key) user_id, match_key, artist_name, reaction, updated_at
FROM (
  SELECT user_id, pg_temp.artist_match_key(artist_key) AS match_key, artist_name, reaction, updated_at, 1 AS priority
  FROM "user_artist_reactions"
  UNION ALL
  SELECT ua.user_id, pg_temp.artist_match_key(a.name), a.name, 'like', ua.created_at, 2
  FROM "user_artists" ua JOIN "artists" a ON a.id = ua.artist_id
) AS old_rows
ORDER BY user_id, match_key, priority, updated_at DESC, artist_name;--> statement-breakpoint

DROP TABLE "user_artists";--> statement-breakpoint
DELETE FROM "user_artist_reactions";--> statement-breakpoint

-- artists: the match key becomes the unique column
ALTER TABLE "artists" DROP CONSTRAINT "artists_name_unique";--> statement-breakpoint
ALTER TABLE "artists" ADD COLUMN "match_key" text;--> statement-breakpoint
UPDATE "artists" SET "match_key" = pg_temp.artist_match_key("name");--> statement-breakpoint
DELETE FROM "artists" a USING "artists" b WHERE a.match_key = b.match_key AND a.id > b.id;--> statement-breakpoint
ALTER TABLE "artists" ALTER COLUMN "match_key" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "artists" ADD CONSTRAINT "artists_match_key_unique" UNIQUE("match_key");--> statement-breakpoint
INSERT INTO "artists" ("match_key", "name")
SELECT DISTINCT ON (match_key) match_key, artist_name FROM "merged_reactions" ORDER BY match_key, updated_at
ON CONFLICT DO NOTHING;--> statement-breakpoint

-- user_artist_reactions: points to artists instead of holding its own key
ALTER TABLE "user_artist_reactions" DROP CONSTRAINT "user_artist_reactions_user_id_artist_key_pk";--> statement-breakpoint
ALTER TABLE "user_artist_reactions" DROP COLUMN "artist_key";--> statement-breakpoint
ALTER TABLE "user_artist_reactions" ADD COLUMN "artist_id" bigint NOT NULL;--> statement-breakpoint
ALTER TABLE "user_artist_reactions" ADD CONSTRAINT "user_artist_reactions_user_id_artist_id_pk" PRIMARY KEY("user_id","artist_id");--> statement-breakpoint
ALTER TABLE "user_artist_reactions" ADD CONSTRAINT "user_artist_reactions_artist_id_artists_id_fk" FOREIGN KEY ("artist_id") REFERENCES "public"."artists"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
INSERT INTO "user_artist_reactions" ("user_id", "artist_id", "artist_name", "reaction", "updated_at")
SELECT m.user_id, a.id, m.artist_name, m.reaction, m.updated_at
FROM "merged_reactions" m JOIN "artists" a ON a.match_key = m.match_key;--> statement-breakpoint
DROP TABLE "merged_reactions";
