CREATE TABLE "event_source_ids" (
	"source_id" text PRIMARY KEY NOT NULL,
	"event_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "event_source_ids" ADD CONSTRAINT "event_source_ids_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "event_source_ids_event_idx" ON "event_source_ids" USING btree ("event_id");--> statement-breakpoint
-- written by hand: the events of the last import keep their id. Not the older rows: among them are the duplicates
-- made before 2026-12-15 (a translated page = a second event), which must not come back
INSERT INTO "event_source_ids" ("source_id", "event_id")
SELECT e."id", e."id" FROM "events" e
WHERE e."last_seen_at" >= (SELECT max(f."imported_at") FROM "scrape_files" f WHERE f."venue_code" = e."venue_code");
