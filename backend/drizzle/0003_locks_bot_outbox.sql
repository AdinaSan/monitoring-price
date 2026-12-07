CREATE TYPE "public"."bot_outbox_type" AS ENUM('task.assigned', 'lock.reminder', 'rows.returned', 'collection.summary', 'thanks.digest');--> statement-breakpoint
CREATE TABLE "bot_outbox" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"type" "bot_outbox_type" NOT NULL,
	"user_id" uuid NOT NULL,
	"dedup_key" text NOT NULL,
	"telegram_id" bigint NOT NULL,
	"language" "locale" NOT NULL,
	"payload" jsonb NOT NULL,
	"published_at" timestamp with time zone,
	"stream_entry_id" text,
	"attempts" integer DEFAULT 0 NOT NULL,
	"last_error" text,
	"dead_at" timestamp with time zone,
	CONSTRAINT "bot_outbox_attempts_chk" CHECK ("bot_outbox"."attempts" >= 0)
);
--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "bot_blocked_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "bot_outbox" ADD CONSTRAINT "bot_outbox_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "bot_outbox_dedup_uq" ON "bot_outbox" USING btree ("dedup_key");--> statement-breakpoint
CREATE INDEX "bot_outbox_pending_idx" ON "bot_outbox" USING btree ("created_at") WHERE "bot_outbox"."published_at" is null and "bot_outbox"."dead_at" is null;--> statement-breakpoint
CREATE INDEX "bot_outbox_user_idx" ON "bot_outbox" USING btree ("user_id");