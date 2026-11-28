CREATE TYPE "public"."event_category" AS ENUM('concert', 'movie', 'theatre', 'comedy', 'dance', 'exhibition', 'festival', 'workshop', 'other');--> statement-breakpoint
CREATE TYPE "public"."session_status" AS ENUM('available', 'last_tickets', 'sold_out', 'cancelled', 'postponed', 'free', 'unknown');--> statement-breakpoint
CREATE TABLE "event_translations" (
	"event_id" text NOT NULL,
	"language" char(2) NOT NULL,
	"title" text NOT NULL,
	"subtitle" text,
	"description" text,
	"url" text NOT NULL,
	"tags" text[],
	CONSTRAINT "event_translations_event_id_language_pk" PRIMARY KEY("event_id","language")
);
--> statement-breakpoint
CREATE TABLE "events" (
	"id" text PRIMARY KEY NOT NULL,
	"venue_code" text NOT NULL,
	"category" "event_category" NOT NULL,
	"location_venue" text NOT NULL,
	"city" text NOT NULL,
	"address" text,
	"lat" double precision,
	"lng" double precision,
	"image" text,
	"thumbnail" text,
	"performance_language" text,
	"details" jsonb,
	"first_start" timestamp with time zone,
	"last_date" date NOT NULL,
	"first_seen_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_seen_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "scrape_files" (
	"venue_code" text NOT NULL,
	"language" char(2) NOT NULL,
	"scraped_at" timestamp with time zone NOT NULL,
	"event_count" integer NOT NULL,
	"schema_version" integer NOT NULL,
	"imported_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "scrape_files_venue_code_language_pk" PRIMARY KEY("venue_code","language")
);
--> statement-breakpoint
CREATE TABLE "sessions" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "sessions_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"event_id" text NOT NULL,
	"position" integer NOT NULL,
	"start_raw" text NOT NULL,
	"start_at" timestamp with time zone,
	"date" date NOT NULL,
	"end_raw" text,
	"end_at" timestamp with time zone,
	"end_date" date,
	"time" time,
	"doors" time,
	"room" text,
	"status" "session_status" NOT NULL,
	"ticket_url" text,
	"prices" jsonb,
	"attributes" text[],
	"participants" jsonb
);
--> statement-breakpoint
CREATE TABLE "venues" (
	"code" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"source_url" text NOT NULL,
	"categories" text[] NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "event_translations" ADD CONSTRAINT "event_translations_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_venue_code_venues_code_fk" FOREIGN KEY ("venue_code") REFERENCES "public"."venues"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "scrape_files" ADD CONSTRAINT "scrape_files_venue_code_venues_code_fk" FOREIGN KEY ("venue_code") REFERENCES "public"."venues"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "events_venue_idx" ON "events" USING btree ("venue_code");--> statement-breakpoint
CREATE INDEX "events_first_start_idx" ON "events" USING btree ("first_start");--> statement-breakpoint
CREATE INDEX "events_last_date_idx" ON "events" USING btree ("last_date");--> statement-breakpoint
CREATE INDEX "sessions_event_idx" ON "sessions" USING btree ("event_id");--> statement-breakpoint
CREATE INDEX "sessions_date_idx" ON "sessions" USING btree ("date");