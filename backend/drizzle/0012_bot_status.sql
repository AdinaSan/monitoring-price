CREATE TABLE "bot_status" (
	"id" smallint PRIMARY KEY DEFAULT 1 NOT NULL,
	"last_seen_at" timestamp with time zone NOT NULL,
	CONSTRAINT "bot_status_single_row_chk" CHECK ("bot_status"."id" = 1)
);
