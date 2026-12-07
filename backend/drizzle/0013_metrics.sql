CREATE TYPE "public"."metric_format" AS ENUM('number', 'percent', 'sum');--> statement-breakpoint
CREATE TYPE "public"."metric_level" AS ENUM('sku', 'competitor', 'basket', 'category', 'km', 'region', 'wave');--> statement-breakpoint
CREATE TABLE "metrics" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" uuid,
	"archived_at" timestamp with time zone,
	"code" text NOT NULL,
	"is_standard" boolean DEFAULT false NOT NULL,
	"name_ru" text,
	"name_uz" text,
	"name_en" text,
	"formula" text,
	"format" "metric_format",
	"decimals" smallint,
	"level" "metric_level",
	"version" integer DEFAULT 1 NOT NULL,
	CONSTRAINT "metrics_code_uq" UNIQUE("code"),
	CONSTRAINT "metrics_custom_complete_chk" CHECK ("metrics"."is_standard" OR ("metrics"."name_ru" IS NOT NULL AND "metrics"."name_uz" IS NOT NULL AND "metrics"."name_en" IS NOT NULL AND "metrics"."formula" IS NOT NULL AND "metrics"."format" IS NOT NULL AND "metrics"."decimals" IS NOT NULL AND "metrics"."level" IS NOT NULL)),
	CONSTRAINT "metrics_version_chk" CHECK ("metrics"."version" >= 1)
);
--> statement-breakpoint
ALTER TABLE "metrics" ADD CONSTRAINT "metrics_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;