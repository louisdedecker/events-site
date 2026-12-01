-- "will attend" becomes "interested" (a heart toggle): rename the column, the users' marks are kept.
-- Custom migration (drizzle-kit generate --custom): a generated one would ask "renamed or created?" interactively.
ALTER TABLE "user_event_marks" RENAME COLUMN "attending" TO "interested";
