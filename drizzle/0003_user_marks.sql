CREATE TYPE "public"."artist_reaction" AS ENUM('like', 'dislike');--> statement-breakpoint
CREATE TABLE "user_artist_reactions" (
	"user_id" text NOT NULL,
	"artist_key" text NOT NULL,
	"artist_name" text NOT NULL,
	"reaction" "artist_reaction" NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "user_artist_reactions_user_id_artist_key_pk" PRIMARY KEY("user_id","artist_key")
);
--> statement-breakpoint
CREATE TABLE "user_event_marks" (
	"user_id" text NOT NULL,
	"event_id" text NOT NULL,
	"seen" boolean DEFAULT false NOT NULL,
	"attending" boolean DEFAULT false NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "user_event_marks_user_id_event_id_pk" PRIMARY KEY("user_id","event_id")
);
--> statement-breakpoint
ALTER TABLE "user_artist_reactions" ADD CONSTRAINT "user_artist_reactions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_event_marks" ADD CONSTRAINT "user_event_marks_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_event_marks" ADD CONSTRAINT "user_event_marks_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;