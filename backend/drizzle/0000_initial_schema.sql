CREATE TYPE "public"."access_event_type" AS ENUM('invite_created', 'invite_reissued', 'invite_revoked', 'activated', 'phone_mismatch', 'invite_rejected', 'stranger_rejected', 'access_disabled', 'access_restored', 'role_changed');--> statement-breakpoint
CREATE TYPE "public"."assignment_kind" AS ENUM('permanent', 'one_time', 'self_picked');--> statement-breakpoint
CREATE TYPE "public"."basket_frequency" AS ENUM('week', 'two_weeks', 'month');--> statement-breakpoint
CREATE TYPE "public"."basket_version_status" AS ENUM('draft', 'active', 'superseded');--> statement-breakpoint
CREATE TYPE "public"."chain_kind" AS ENUM('chain', 'bazaar');--> statement-breakpoint
CREATE TYPE "public"."change_source" AS ENUM('mini_app', 'admin', 'offline_sync', 'system');--> statement-breakpoint
CREATE TYPE "public"."export_status" AS ENUM('queued', 'running', 'completed', 'failed');--> statement-breakpoint
CREATE TYPE "public"."invitation_status" AS ENUM('active', 'used', 'revoked', 'expired');--> statement-breakpoint
CREATE TYPE "public"."locale" AS ENUM('ru', 'uz', 'en');--> statement-breakpoint
CREATE TYPE "public"."lock_release_reason" AS ENUM('released', 'finished', 'expired', 'unlocked_by_office', 'operator_disabled', 'wave_closed');--> statement-breakpoint
CREATE TYPE "public"."login_failure_reason" AS ENUM('invalid_credentials', 'locked', 'disabled');--> statement-breakpoint
CREATE TYPE "public"."market_status" AS ENUM('not_started', 'in_progress', 'collected', 'rework', 'approved');--> statement-breakpoint
CREATE TYPE "public"."notification_channel" AS ENUM('telegram', 'email');--> statement-breakpoint
CREATE TYPE "public"."notification_event" AS ENUM('new_task', 'lock_expiry_reminder', 'row_returned', 'thanks_digest', 'collection_summary', 'collection_auto_finished', 'rows_pending_review', 'wave_collected', 'export_ready', 'operator_login_denied');--> statement-breakpoint
CREATE TYPE "public"."pack_unit" AS ENUM('g', 'kg', 'ml', 'l', 'pcs');--> statement-breakpoint
CREATE TYPE "public"."photo_link_mode" AS ENUM('admin_only', 'temporary');--> statement-breakpoint
CREATE TYPE "public"."pi_mode" AS ENUM('fact', 'regular', 'card');--> statement-breakpoint
CREATE TYPE "public"."product_group" AS ENUM('dry', 'non_food', 'fresh');--> statement-breakpoint
CREATE TYPE "public"."promo_index_rule" AS ENUM('count', 'separate', 'exclude');--> statement-breakpoint
CREATE TYPE "public"."promo_input_field" AS ENUM('regular_price', 'promo_until', 'discount_percent', 'mechanic_note');--> statement-breakpoint
CREATE TYPE "public"."row_availability" AS ENUM('in', 'oos', 'analog');--> statement-breakpoint
CREATE TYPE "public"."row_event_action" AS ENUM('enter', 'actual', 'accept', 'edit', 'return', 'thanks');--> statement-breakpoint
CREATE TYPE "public"."row_status" AS ENUM('not_marked', 'actual', 'entered', 'attention', 'rework', 'office_checked');--> statement-breakpoint
CREATE TYPE "public"."row_warning" AS ENUM('price_deviation', 'extra_zero');--> statement-breakpoint
CREATE TYPE "public"."session_kind" AS ENUM('admin', 'mini_app');--> statement-breakpoint
CREATE TYPE "public"."sku_source" AS ENUM('sap', 'xlsx', 'manual');--> statement-breakpoint
CREATE TYPE "public"."system_parameter_type" AS ENUM('integer', 'decimal', 'boolean', 'string', 'time_of_day');--> statement-breakpoint
CREATE TYPE "public"."user_role" AS ENUM('operator', 'manager', 'approver', 'super');--> statement-breakpoint
CREATE TYPE "public"."user_status" AS ENUM('invited', 'active', 'disabled');--> statement-breakpoint
CREATE TYPE "public"."wave_close_reason" AS ENUM('deadline', 'manual');--> statement-breakpoint
CREATE TYPE "public"."wave_status" AS ENUM('active', 'closed');--> statement-breakpoint
CREATE SEQUENCE "public"."sku_manual_code_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1;--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" uuid,
	"archived_at" timestamp with time zone,
	"role" "user_role" NOT NULL,
	"status" "user_status" DEFAULT 'active' NOT NULL,
	"full_name" text NOT NULL,
	"phone" text,
	"telegram_id" bigint,
	"telegram_username" text,
	"email" text,
	"login" text,
	"password_hash" text,
	"password_changed_at" timestamp with time zone,
	"locale" "locale" DEFAULT 'ru' NOT NULL,
	"failed_login_count" integer DEFAULT 0 NOT NULL,
	"login_locked_until" timestamp with time zone,
	"last_login_at" timestamp with time zone,
	CONSTRAINT "users_phone_e164_chk" CHECK ("users"."phone" ~ '^\+[1-9][0-9]{7,14}$'),
	CONSTRAINT "users_login_lower_chk" CHECK ("users"."login" = lower("users"."login")),
	CONSTRAINT "users_email_lower_chk" CHECK ("users"."email" = lower("users"."email")),
	CONSTRAINT "users_operator_phone_chk" CHECK ("users"."role" <> 'operator' or "users"."phone" is not null),
	CONSTRAINT "users_office_login_chk" CHECK ("users"."role" = 'operator' or "users"."login" is not null),
	CONSTRAINT "users_failed_login_count_chk" CHECK ("users"."failed_login_count" >= 0)
);
--> statement-breakpoint
CREATE TABLE "cities" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" uuid,
	"archived_at" timestamp with time zone,
	"region_id" uuid NOT NULL,
	"name_ru" text NOT NULL,
	"name_uz" text,
	"name_en" text
);
--> statement-breakpoint
CREATE TABLE "regions" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" uuid,
	"archived_at" timestamp with time zone,
	"code" text NOT NULL,
	"name_ru" text NOT NULL,
	"name_uz" text NOT NULL,
	"name_en" text NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "regions_code_uq" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "user_regions" (
	"user_id" uuid NOT NULL,
	"region_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	CONSTRAINT "user_regions_user_id_region_id_pk" PRIMARY KEY("user_id","region_id")
);
--> statement-breakpoint
CREATE TABLE "login_attempts" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"login" text NOT NULL,
	"user_id" uuid,
	"success" boolean NOT NULL,
	"failure_reason" "login_failure_reason",
	"ip" "inet",
	"user_agent" text
);
--> statement-breakpoint
CREATE TABLE "sessions" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"user_id" uuid NOT NULL,
	"kind" "session_kind" NOT NULL,
	"token_hash" text NOT NULL,
	"remember_me" boolean DEFAULT false NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"last_seen_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ip" "inet",
	"user_agent" text,
	"revoked_at" timestamp with time zone,
	"revoked_by" uuid,
	CONSTRAINT "sessions_token_hash_uq" UNIQUE("token_hash")
);
--> statement-breakpoint
CREATE TABLE "access_events" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"event" "access_event_type" NOT NULL,
	"user_id" uuid,
	"invitation_id" uuid,
	"actor_id" uuid,
	"telegram_id" bigint,
	"phone" text,
	"details" jsonb
);
--> statement-breakpoint
CREATE TABLE "invitations" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" uuid,
	"user_id" uuid NOT NULL,
	"phone" text NOT NULL,
	"token_hash" text NOT NULL,
	"status" "invitation_status" DEFAULT 'active' NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"used_at" timestamp with time zone,
	"used_by_telegram_id" bigint,
	"revoked_at" timestamp with time zone,
	"revoked_by" uuid,
	"created_by" uuid NOT NULL,
	CONSTRAINT "invitations_token_hash_uq" UNIQUE("token_hash"),
	CONSTRAINT "invitations_phone_e164_chk" CHECK ("invitations"."phone" ~ '^\+[1-9][0-9]{7,14}$'),
	CONSTRAINT "invitations_used_chk" CHECK ("invitations"."status" <> 'used' or "invitations"."used_at" is not null)
);
--> statement-breakpoint
CREATE TABLE "audit_log" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"actor_id" uuid,
	"entity" text NOT NULL,
	"entity_id" uuid,
	"action" text NOT NULL,
	"diff" jsonb,
	"ip" "inet",
	"user_agent" text,
	"request_id" text
);
--> statement-breakpoint
CREATE TABLE "chains" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" uuid,
	"archived_at" timestamp with time zone,
	"name" text NOT NULL,
	"kind" "chain_kind" NOT NULL
);
--> statement-breakpoint
CREATE TABLE "our_stores" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" uuid,
	"archived_at" timestamp with time zone,
	"code" text NOT NULL,
	"name" text NOT NULL,
	"city_id" uuid NOT NULL,
	"address" text
);
--> statement-breakpoint
CREATE TABLE "store_assignments" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" uuid,
	"archived_at" timestamp with time zone,
	"operator_id" uuid NOT NULL,
	"store_id" uuid NOT NULL,
	"created_by" uuid
);
--> statement-breakpoint
CREATE TABLE "stores" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" uuid,
	"archived_at" timestamp with time zone,
	"chain_id" uuid NOT NULL,
	"city_id" uuid NOT NULL,
	"name" text NOT NULL,
	"address" text,
	"our_store_id" uuid
);
--> statement-breakpoint
CREATE TABLE "categories" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" uuid,
	"archived_at" timestamp with time zone,
	"sap_code" text,
	"name_ru" text NOT NULL,
	"name_uz" text,
	"name_en" text,
	"product_group" "product_group"
);
--> statement-breakpoint
CREATE TABLE "skus" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" uuid,
	"archived_at" timestamp with time zone,
	"code" text NOT NULL,
	"source" "sku_source" NOT NULL,
	"name" text NOT NULL,
	"category_id" uuid,
	"brand" text,
	"pack_qty" numeric(14, 3),
	"pack_unit" "pack_unit",
	"spec" text,
	"ean" text,
	"km_number" integer,
	CONSTRAINT "skus_manual_code_chk" CHECK (("skus"."source" = 'manual') = ("skus"."code" like 'M-%')),
	CONSTRAINT "skus_pack_chk" CHECK (("skus"."pack_qty" is null) = ("skus"."pack_unit" is null) and ("skus"."pack_qty" is null or "skus"."pack_qty" > 0))
);
--> statement-breakpoint
CREATE TABLE "promo_types" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" uuid,
	"archived_at" timestamp with time zone,
	"code" text NOT NULL,
	"name_ru" text NOT NULL,
	"name_uz" text NOT NULL,
	"name_en" text NOT NULL,
	"index_rule" "promo_index_rule" NOT NULL,
	"paid_qty" smallint,
	"free_qty" smallint,
	"input_fields" "promo_input_field"[] DEFAULT '{}' NOT NULL,
	"is_visible" boolean DEFAULT true NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "promo_types_code_uq" UNIQUE("code"),
	CONSTRAINT "promo_types_bundle_chk" CHECK (("promo_types"."paid_qty" is null and "promo_types"."free_qty" is null) or ("promo_types"."paid_qty" > 0 and "promo_types"."free_qty" > 0))
);
--> statement-breakpoint
CREATE TABLE "basket_competitors" (
	"basket_id" uuid NOT NULL,
	"chain_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	CONSTRAINT "basket_competitors_basket_id_chain_id_pk" PRIMARY KEY("basket_id","chain_id")
);
--> statement-breakpoint
CREATE TABLE "basket_schedules" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" uuid,
	"basket_id" uuid NOT NULL,
	"frequency" "basket_frequency" NOT NULL,
	"start_weekday" smallint NOT NULL,
	"collection_days" smallint NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	CONSTRAINT "basket_schedules_basket_uq" UNIQUE("basket_id"),
	CONSTRAINT "basket_schedules_weekday_chk" CHECK ("basket_schedules"."start_weekday" between 1 and 7),
	CONSTRAINT "basket_schedules_collection_days_chk" CHECK ("basket_schedules"."collection_days" > 0)
);
--> statement-breakpoint
CREATE TABLE "basket_stores" (
	"basket_id" uuid NOT NULL,
	"store_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	CONSTRAINT "basket_stores_basket_id_store_id_pk" PRIMARY KEY("basket_id","store_id")
);
--> statement-breakpoint
CREATE TABLE "baskets" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" uuid,
	"archived_at" timestamp with time zone,
	"code" text NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"owner_id" uuid,
	CONSTRAINT "baskets_code_uq" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "basket_item_commercials" (
	"basket_item_id" uuid PRIMARY KEY NOT NULL,
	"sales_qty" numeric(14, 3) NOT NULL,
	"purchase_price" numeric(14, 4),
	CONSTRAINT "basket_item_commercials_sales_qty_chk" CHECK ("basket_item_commercials"."sales_qty" >= 0)
);
--> statement-breakpoint
CREATE TABLE "basket_items" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" uuid,
	"version_id" uuid NOT NULL,
	"sku_id" uuid NOT NULL,
	"our_price" integer,
	"our_regular_price" integer,
	"our_promo_until" date,
	"sort_order" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "basket_items_version_sku_uq" UNIQUE("version_id","sku_id"),
	CONSTRAINT "basket_items_prices_chk" CHECK (("basket_items"."our_price" is null or "basket_items"."our_price" > 0) and ("basket_items"."our_regular_price" is null or "basket_items"."our_regular_price" > 0))
);
--> statement-breakpoint
CREATE TABLE "basket_versions" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" uuid,
	"basket_id" uuid NOT NULL,
	"version" integer NOT NULL,
	"status" "basket_version_status" DEFAULT 'draft' NOT NULL,
	"valid_from" date,
	"sales_period_from" date,
	"sales_period_to" date,
	"source_file_key" text,
	"created_by" uuid,
	"activated_at" timestamp with time zone,
	"activated_by" uuid,
	CONSTRAINT "basket_versions_basket_version_uq" UNIQUE("basket_id","version"),
	CONSTRAINT "basket_versions_version_chk" CHECK ("basket_versions"."version" > 0)
);
--> statement-breakpoint
CREATE TABLE "our_store_prices" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" uuid,
	"basket_item_id" uuid NOT NULL,
	"our_store_id" uuid NOT NULL,
	"price" integer NOT NULL,
	"regular_price" integer,
	CONSTRAINT "our_store_prices_item_store_uq" UNIQUE("basket_item_id","our_store_id"),
	CONSTRAINT "our_store_prices_price_chk" CHECK ("our_store_prices"."price" > 0)
);
--> statement-breakpoint
CREATE TABLE "wave_competitors" (
	"wave_id" uuid NOT NULL,
	"chain_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "wave_competitors_wave_id_chain_id_pk" PRIMARY KEY("wave_id","chain_id")
);
--> statement-breakpoint
CREATE TABLE "waves" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" uuid,
	"basket_id" uuid NOT NULL,
	"basket_version_id" uuid NOT NULL,
	"iso_year" smallint NOT NULL,
	"number" smallint NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"weights_frozen_at" timestamp with time zone NOT NULL,
	"status" "wave_status" DEFAULT 'active' NOT NULL,
	"closed_at" timestamp with time zone,
	"close_reason" "wave_close_reason",
	"closed_by" uuid,
	CONSTRAINT "waves_basket_week_uq" UNIQUE("basket_id","iso_year","number"),
	CONSTRAINT "waves_period_chk" CHECK ("waves"."ends_at" > "waves"."starts_at"),
	CONSTRAINT "waves_number_chk" CHECK ("waves"."number" between 1 and 53),
	CONSTRAINT "waves_closed_chk" CHECK (("waves"."status" = 'closed') = ("waves"."closed_at" is not null) and ("waves"."closed_at" is null) = ("waves"."close_reason" is null))
);
--> statement-breakpoint
CREATE TABLE "task_locks" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"task_id" uuid NOT NULL,
	"locked_by" uuid NOT NULL,
	"locked_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_activity_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"reminder_sent_at" timestamp with time zone,
	"released_at" timestamp with time zone,
	"release_reason" "lock_release_reason",
	"released_by" uuid,
	CONSTRAINT "task_locks_expires_chk" CHECK ("task_locks"."expires_at" > "task_locks"."locked_at"),
	CONSTRAINT "task_locks_release_chk" CHECK (("task_locks"."released_at" is null) = ("task_locks"."release_reason" is null))
);
--> statement-breakpoint
CREATE TABLE "tasks" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" uuid,
	"wave_id" uuid NOT NULL,
	"store_id" uuid NOT NULL,
	"region_id" uuid NOT NULL,
	"operator_id" uuid,
	"assignment_kind" "assignment_kind",
	"status" "market_status" DEFAULT 'not_started' NOT NULL,
	"started_at" timestamp with time zone,
	"collected_at" timestamp with time zone,
	"collected_by" uuid,
	"sent_to_approval_at" timestamp with time zone,
	"sent_to_approval_by" uuid,
	"approved_at" timestamp with time zone,
	"approved_by" uuid,
	"version" integer DEFAULT 1 NOT NULL,
	CONSTRAINT "tasks_wave_store_uq" UNIQUE("wave_id","store_id"),
	CONSTRAINT "tasks_approved_chk" CHECK (("tasks"."status" = 'approved') = ("tasks"."approved_at" is not null)),
	CONSTRAINT "tasks_assignment_chk" CHECK (("tasks"."operator_id" is null) = ("tasks"."assignment_kind" is null))
);
--> statement-breakpoint
CREATE TABLE "task_rows" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" uuid,
	"task_id" uuid NOT NULL,
	"basket_item_id" uuid NOT NULL,
	"sku_id" uuid NOT NULL,
	"store_id" uuid NOT NULL,
	"status" "row_status" DEFAULT 'not_marked' NOT NULL,
	"availability" "row_availability",
	"shelf_price" integer,
	"regular_price" integer,
	"is_promo" boolean DEFAULT false NOT NULL,
	"promo_type_id" uuid,
	"promo_discount_percent" numeric(5, 2),
	"promo_until" date,
	"promo_note" text,
	"analog_brand" text,
	"analog_description" text,
	"analog_pack_qty" numeric(14, 3),
	"analog_pack_unit" "pack_unit",
	"price_per_our_pack" numeric(14, 2),
	"is_bazaar_range" boolean DEFAULT false NOT NULL,
	"bazaar_min_price" integer,
	"bazaar_max_price" integer,
	"bazaar_avg_price" numeric(14, 2),
	"comment" text,
	"warnings" "row_warning"[] DEFAULT '{}' NOT NULL,
	"entered_by" uuid,
	"entered_at" timestamp with time zone,
	"reviewed_by" uuid,
	"reviewed_at" timestamp with time zone,
	"offline_conflict_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	CONSTRAINT "task_rows_task_sku_uq" UNIQUE("task_id","sku_id"),
	CONSTRAINT "task_rows_prices_chk" CHECK (("task_rows"."shelf_price" is null or "task_rows"."shelf_price" > 0) and ("task_rows"."regular_price" is null or "task_rows"."regular_price" > 0)),
	CONSTRAINT "task_rows_bazaar_chk" CHECK ("task_rows"."bazaar_min_price" is null or "task_rows"."bazaar_max_price" is null or ("task_rows"."bazaar_min_price" > 0 and "task_rows"."bazaar_min_price" <= "task_rows"."bazaar_max_price")),
	CONSTRAINT "task_rows_discount_chk" CHECK ("task_rows"."promo_discount_percent" is null or "task_rows"."promo_discount_percent" between 0 and 100),
	CONSTRAINT "task_rows_analog_pack_chk" CHECK (("task_rows"."analog_pack_qty" is null) = ("task_rows"."analog_pack_unit" is null) and ("task_rows"."analog_pack_qty" is null or "task_rows"."analog_pack_qty" > 0)),
	CONSTRAINT "task_rows_version_chk" CHECK ("task_rows"."version" > 0)
);
--> statement-breakpoint
CREATE TABLE "row_events" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"row_id" uuid NOT NULL,
	"actor_id" uuid,
	"action" "row_event_action" NOT NULL,
	"source" "change_source" NOT NULL,
	"old_value" jsonb,
	"new_value" jsonb,
	"comment" text,
	"row_version" integer NOT NULL,
	CONSTRAINT "row_events_row_version_chk" CHECK ("row_events"."row_version" > 0)
);
--> statement-breakpoint
CREATE TABLE "photos" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" uuid,
	"task_id" uuid NOT NULL,
	"operator_id" uuid NOT NULL,
	"file_key" text NOT NULL,
	"thumbnail_key" text,
	"mime_type" text NOT NULL,
	"size_bytes" integer NOT NULL,
	"width_px" integer,
	"height_px" integer,
	"taken_at" timestamp with time zone,
	"client_photo_id" uuid,
	"file_deleted_at" timestamp with time zone,
	CONSTRAINT "photos_file_key_uq" UNIQUE("file_key"),
	CONSTRAINT "photos_size_chk" CHECK ("photos"."size_bytes" > 0)
);
--> statement-breakpoint
CREATE TABLE "row_photos" (
	"row_id" uuid NOT NULL,
	"photo_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	CONSTRAINT "row_photos_row_id_photo_id_pk" PRIMARY KEY("row_id","photo_id")
);
--> statement-breakpoint
CREATE TABLE "idempotency_keys" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"user_id" uuid NOT NULL,
	"key" text NOT NULL,
	"request_method" text NOT NULL,
	"request_path" text NOT NULL,
	"request_hash" text NOT NULL,
	"response_status" smallint,
	"response_body" jsonb,
	"completed_at" timestamp with time zone,
	"expires_at" timestamp with time zone NOT NULL,
	CONSTRAINT "idempotency_keys_user_key_uq" UNIQUE("user_id","key")
);
--> statement-breakpoint
CREATE TABLE "pi_snapshots" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"wave_id" uuid NOT NULL,
	"basket_id" uuid NOT NULL,
	"chain_id" uuid,
	"region_id" uuid,
	"product_group" "product_group",
	"mode" "pi_mode" NOT NULL,
	"exact_match_only" boolean DEFAULT false NOT NULL,
	"pi" numeric(12, 6),
	"found_count" integer NOT NULL,
	"total_count" integer NOT NULL,
	"analog_count" integer DEFAULT 0 NOT NULL,
	"our_turnover" numeric(20, 3),
	"competitor_turnover" numeric(20, 3),
	CONSTRAINT "pi_snapshots_slice_uq" UNIQUE NULLS NOT DISTINCT("wave_id","chain_id","region_id","product_group","mode","exact_match_only"),
	CONSTRAINT "pi_snapshots_counts_chk" CHECK ("pi_snapshots"."found_count" >= 0 and "pi_snapshots"."found_count" <= "pi_snapshots"."total_count" and "pi_snapshots"."analog_count" >= 0 and "pi_snapshots"."analog_count" <= "pi_snapshots"."found_count")
);
--> statement-breakpoint
CREATE TABLE "export_jobs" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" uuid,
	"params" jsonb NOT NULL,
	"status" "export_status" DEFAULT 'queued' NOT NULL,
	"is_draft" boolean DEFAULT false NOT NULL,
	"photo_link_mode" "photo_link_mode" DEFAULT 'admin_only' NOT NULL,
	"file_key" text,
	"error_message" text,
	"attempts" integer DEFAULT 0 NOT NULL,
	"started_at" timestamp with time zone,
	"finished_at" timestamp with time zone,
	"created_by" uuid NOT NULL,
	"links_revoked_at" timestamp with time zone,
	"links_revoked_by" uuid,
	CONSTRAINT "export_jobs_attempts_chk" CHECK ("export_jobs"."attempts" >= 0)
);
--> statement-breakpoint
CREATE TABLE "export_photo_link_opens" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"link_id" uuid NOT NULL,
	"ip" "inet",
	"user_agent" text
);
--> statement-breakpoint
CREATE TABLE "export_photo_links" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"export_job_id" uuid NOT NULL,
	"photo_id" uuid NOT NULL,
	"token_hash" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"revoked_at" timestamp with time zone,
	CONSTRAINT "export_photo_links_token_hash_uq" UNIQUE("token_hash"),
	CONSTRAINT "export_photo_links_job_photo_uq" UNIQUE("export_job_id","photo_id")
);
--> statement-breakpoint
CREATE TABLE "notification_templates" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" uuid,
	"event" "notification_event" NOT NULL,
	"channel" "notification_channel" NOT NULL,
	"is_enabled" boolean DEFAULT true NOT NULL,
	"subject_ru" text,
	"subject_uz" text,
	"subject_en" text,
	"body_ru" text NOT NULL,
	"body_uz" text NOT NULL,
	"body_en" text NOT NULL,
	CONSTRAINT "notification_templates_event_channel_uq" UNIQUE("event","channel")
);
--> statement-breakpoint
CREATE TABLE "user_notification_subscriptions" (
	"user_id" uuid NOT NULL,
	"event" "notification_event" NOT NULL,
	"channel" "notification_channel" NOT NULL,
	"is_enabled" boolean NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "user_notification_subscriptions_user_id_event_channel_pk" PRIMARY KEY("user_id","event","channel")
);
--> statement-breakpoint
CREATE TABLE "system_parameters" (
	"key" text PRIMARY KEY NOT NULL,
	"value_type" "system_parameter_type" NOT NULL,
	"value" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" uuid,
	CONSTRAINT "system_parameters_value_type_chk" CHECK (case "system_parameters"."value_type"
        when 'integer' then jsonb_typeof("system_parameters"."value") = 'number' and ("system_parameters"."value" #>> '{}')::numeric % 1 = 0
        when 'decimal' then jsonb_typeof("system_parameters"."value") = 'number'
        when 'boolean' then jsonb_typeof("system_parameters"."value") = 'boolean'
        when 'string' then jsonb_typeof("system_parameters"."value") = 'string'
        when 'time_of_day' then jsonb_typeof("system_parameters"."value") = 'string' and ("system_parameters"."value" #>> '{}') ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
        else false end)
);
--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cities" ADD CONSTRAINT "cities_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cities" ADD CONSTRAINT "cities_region_id_regions_id_fk" FOREIGN KEY ("region_id") REFERENCES "public"."regions"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "regions" ADD CONSTRAINT "regions_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_regions" ADD CONSTRAINT "user_regions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_regions" ADD CONSTRAINT "user_regions_region_id_regions_id_fk" FOREIGN KEY ("region_id") REFERENCES "public"."regions"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_regions" ADD CONSTRAINT "user_regions_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "login_attempts" ADD CONSTRAINT "login_attempts_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_revoked_by_users_id_fk" FOREIGN KEY ("revoked_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "access_events" ADD CONSTRAINT "access_events_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "access_events" ADD CONSTRAINT "access_events_invitation_id_invitations_id_fk" FOREIGN KEY ("invitation_id") REFERENCES "public"."invitations"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "access_events" ADD CONSTRAINT "access_events_actor_id_users_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invitations" ADD CONSTRAINT "invitations_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invitations" ADD CONSTRAINT "invitations_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invitations" ADD CONSTRAINT "invitations_revoked_by_users_id_fk" FOREIGN KEY ("revoked_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invitations" ADD CONSTRAINT "invitations_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit_log" ADD CONSTRAINT "audit_log_actor_id_users_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chains" ADD CONSTRAINT "chains_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "our_stores" ADD CONSTRAINT "our_stores_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "our_stores" ADD CONSTRAINT "our_stores_city_id_cities_id_fk" FOREIGN KEY ("city_id") REFERENCES "public"."cities"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "store_assignments" ADD CONSTRAINT "store_assignments_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "store_assignments" ADD CONSTRAINT "store_assignments_operator_id_users_id_fk" FOREIGN KEY ("operator_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "store_assignments" ADD CONSTRAINT "store_assignments_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "store_assignments" ADD CONSTRAINT "store_assignments_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stores" ADD CONSTRAINT "stores_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stores" ADD CONSTRAINT "stores_chain_id_chains_id_fk" FOREIGN KEY ("chain_id") REFERENCES "public"."chains"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stores" ADD CONSTRAINT "stores_city_id_cities_id_fk" FOREIGN KEY ("city_id") REFERENCES "public"."cities"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stores" ADD CONSTRAINT "stores_our_store_id_our_stores_id_fk" FOREIGN KEY ("our_store_id") REFERENCES "public"."our_stores"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "categories" ADD CONSTRAINT "categories_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "skus" ADD CONSTRAINT "skus_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "skus" ADD CONSTRAINT "skus_category_id_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."categories"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "promo_types" ADD CONSTRAINT "promo_types_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "basket_competitors" ADD CONSTRAINT "basket_competitors_basket_id_baskets_id_fk" FOREIGN KEY ("basket_id") REFERENCES "public"."baskets"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "basket_competitors" ADD CONSTRAINT "basket_competitors_chain_id_chains_id_fk" FOREIGN KEY ("chain_id") REFERENCES "public"."chains"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "basket_competitors" ADD CONSTRAINT "basket_competitors_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "basket_schedules" ADD CONSTRAINT "basket_schedules_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "basket_schedules" ADD CONSTRAINT "basket_schedules_basket_id_baskets_id_fk" FOREIGN KEY ("basket_id") REFERENCES "public"."baskets"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "basket_stores" ADD CONSTRAINT "basket_stores_basket_id_baskets_id_fk" FOREIGN KEY ("basket_id") REFERENCES "public"."baskets"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "basket_stores" ADD CONSTRAINT "basket_stores_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "basket_stores" ADD CONSTRAINT "basket_stores_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "baskets" ADD CONSTRAINT "baskets_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "baskets" ADD CONSTRAINT "baskets_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "basket_item_commercials" ADD CONSTRAINT "basket_item_commercials_basket_item_id_basket_items_id_fk" FOREIGN KEY ("basket_item_id") REFERENCES "public"."basket_items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "basket_items" ADD CONSTRAINT "basket_items_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "basket_items" ADD CONSTRAINT "basket_items_version_id_basket_versions_id_fk" FOREIGN KEY ("version_id") REFERENCES "public"."basket_versions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "basket_items" ADD CONSTRAINT "basket_items_sku_id_skus_id_fk" FOREIGN KEY ("sku_id") REFERENCES "public"."skus"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "basket_versions" ADD CONSTRAINT "basket_versions_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "basket_versions" ADD CONSTRAINT "basket_versions_basket_id_baskets_id_fk" FOREIGN KEY ("basket_id") REFERENCES "public"."baskets"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "basket_versions" ADD CONSTRAINT "basket_versions_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "basket_versions" ADD CONSTRAINT "basket_versions_activated_by_users_id_fk" FOREIGN KEY ("activated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "our_store_prices" ADD CONSTRAINT "our_store_prices_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "our_store_prices" ADD CONSTRAINT "our_store_prices_basket_item_id_basket_items_id_fk" FOREIGN KEY ("basket_item_id") REFERENCES "public"."basket_items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "our_store_prices" ADD CONSTRAINT "our_store_prices_our_store_id_our_stores_id_fk" FOREIGN KEY ("our_store_id") REFERENCES "public"."our_stores"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wave_competitors" ADD CONSTRAINT "wave_competitors_wave_id_waves_id_fk" FOREIGN KEY ("wave_id") REFERENCES "public"."waves"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wave_competitors" ADD CONSTRAINT "wave_competitors_chain_id_chains_id_fk" FOREIGN KEY ("chain_id") REFERENCES "public"."chains"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "waves" ADD CONSTRAINT "waves_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "waves" ADD CONSTRAINT "waves_basket_id_baskets_id_fk" FOREIGN KEY ("basket_id") REFERENCES "public"."baskets"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "waves" ADD CONSTRAINT "waves_basket_version_id_basket_versions_id_fk" FOREIGN KEY ("basket_version_id") REFERENCES "public"."basket_versions"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "waves" ADD CONSTRAINT "waves_closed_by_users_id_fk" FOREIGN KEY ("closed_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task_locks" ADD CONSTRAINT "task_locks_task_id_tasks_id_fk" FOREIGN KEY ("task_id") REFERENCES "public"."tasks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task_locks" ADD CONSTRAINT "task_locks_locked_by_users_id_fk" FOREIGN KEY ("locked_by") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task_locks" ADD CONSTRAINT "task_locks_released_by_users_id_fk" FOREIGN KEY ("released_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_wave_id_waves_id_fk" FOREIGN KEY ("wave_id") REFERENCES "public"."waves"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_region_id_regions_id_fk" FOREIGN KEY ("region_id") REFERENCES "public"."regions"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_operator_id_users_id_fk" FOREIGN KEY ("operator_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_collected_by_users_id_fk" FOREIGN KEY ("collected_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_sent_to_approval_by_users_id_fk" FOREIGN KEY ("sent_to_approval_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_approved_by_users_id_fk" FOREIGN KEY ("approved_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task_rows" ADD CONSTRAINT "task_rows_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task_rows" ADD CONSTRAINT "task_rows_task_id_tasks_id_fk" FOREIGN KEY ("task_id") REFERENCES "public"."tasks"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task_rows" ADD CONSTRAINT "task_rows_basket_item_id_basket_items_id_fk" FOREIGN KEY ("basket_item_id") REFERENCES "public"."basket_items"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task_rows" ADD CONSTRAINT "task_rows_sku_id_skus_id_fk" FOREIGN KEY ("sku_id") REFERENCES "public"."skus"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task_rows" ADD CONSTRAINT "task_rows_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task_rows" ADD CONSTRAINT "task_rows_promo_type_id_promo_types_id_fk" FOREIGN KEY ("promo_type_id") REFERENCES "public"."promo_types"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task_rows" ADD CONSTRAINT "task_rows_entered_by_users_id_fk" FOREIGN KEY ("entered_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task_rows" ADD CONSTRAINT "task_rows_reviewed_by_users_id_fk" FOREIGN KEY ("reviewed_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "row_events" ADD CONSTRAINT "row_events_row_id_task_rows_id_fk" FOREIGN KEY ("row_id") REFERENCES "public"."task_rows"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "row_events" ADD CONSTRAINT "row_events_actor_id_users_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "photos" ADD CONSTRAINT "photos_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "photos" ADD CONSTRAINT "photos_task_id_tasks_id_fk" FOREIGN KEY ("task_id") REFERENCES "public"."tasks"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "photos" ADD CONSTRAINT "photos_operator_id_users_id_fk" FOREIGN KEY ("operator_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "row_photos" ADD CONSTRAINT "row_photos_row_id_task_rows_id_fk" FOREIGN KEY ("row_id") REFERENCES "public"."task_rows"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "row_photos" ADD CONSTRAINT "row_photos_photo_id_photos_id_fk" FOREIGN KEY ("photo_id") REFERENCES "public"."photos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "row_photos" ADD CONSTRAINT "row_photos_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "idempotency_keys" ADD CONSTRAINT "idempotency_keys_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pi_snapshots" ADD CONSTRAINT "pi_snapshots_wave_id_waves_id_fk" FOREIGN KEY ("wave_id") REFERENCES "public"."waves"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pi_snapshots" ADD CONSTRAINT "pi_snapshots_basket_id_baskets_id_fk" FOREIGN KEY ("basket_id") REFERENCES "public"."baskets"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pi_snapshots" ADD CONSTRAINT "pi_snapshots_chain_id_chains_id_fk" FOREIGN KEY ("chain_id") REFERENCES "public"."chains"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pi_snapshots" ADD CONSTRAINT "pi_snapshots_region_id_regions_id_fk" FOREIGN KEY ("region_id") REFERENCES "public"."regions"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "export_jobs" ADD CONSTRAINT "export_jobs_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "export_jobs" ADD CONSTRAINT "export_jobs_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "export_jobs" ADD CONSTRAINT "export_jobs_links_revoked_by_users_id_fk" FOREIGN KEY ("links_revoked_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "export_photo_link_opens" ADD CONSTRAINT "export_photo_link_opens_link_id_export_photo_links_id_fk" FOREIGN KEY ("link_id") REFERENCES "public"."export_photo_links"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "export_photo_links" ADD CONSTRAINT "export_photo_links_export_job_id_export_jobs_id_fk" FOREIGN KEY ("export_job_id") REFERENCES "public"."export_jobs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "export_photo_links" ADD CONSTRAINT "export_photo_links_photo_id_photos_id_fk" FOREIGN KEY ("photo_id") REFERENCES "public"."photos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notification_templates" ADD CONSTRAINT "notification_templates_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_notification_subscriptions" ADD CONSTRAINT "user_notification_subscriptions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "system_parameters" ADD CONSTRAINT "system_parameters_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "users_login_active_uq" ON "users" USING btree ("login") WHERE "users"."archived_at" is null;--> statement-breakpoint
CREATE UNIQUE INDEX "users_email_active_uq" ON "users" USING btree ("email") WHERE "users"."archived_at" is null;--> statement-breakpoint
CREATE UNIQUE INDEX "users_phone_active_uq" ON "users" USING btree ("phone") WHERE "users"."archived_at" is null;--> statement-breakpoint
CREATE UNIQUE INDEX "users_telegram_id_active_uq" ON "users" USING btree ("telegram_id") WHERE "users"."archived_at" is null;--> statement-breakpoint
CREATE INDEX "users_role_status_idx" ON "users" USING btree ("role","status");--> statement-breakpoint
CREATE UNIQUE INDEX "cities_region_name_active_uq" ON "cities" USING btree ("region_id","name_ru") WHERE "cities"."archived_at" is null;--> statement-breakpoint
CREATE INDEX "user_regions_region_idx" ON "user_regions" USING btree ("region_id");--> statement-breakpoint
CREATE INDEX "login_attempts_login_created_idx" ON "login_attempts" USING btree ("login","created_at");--> statement-breakpoint
CREATE INDEX "login_attempts_user_created_idx" ON "login_attempts" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "sessions_user_active_idx" ON "sessions" USING btree ("user_id") WHERE "sessions"."revoked_at" is null;--> statement-breakpoint
CREATE INDEX "sessions_expires_at_idx" ON "sessions" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "access_events_user_created_idx" ON "access_events" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "access_events_event_created_idx" ON "access_events" USING btree ("event","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "invitations_phone_active_uq" ON "invitations" USING btree ("phone") WHERE "invitations"."status" = 'active';--> statement-breakpoint
CREATE INDEX "invitations_user_idx" ON "invitations" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "audit_log_entity_idx" ON "audit_log" USING btree ("entity","entity_id","created_at");--> statement-breakpoint
CREATE INDEX "audit_log_actor_idx" ON "audit_log" USING btree ("actor_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "chains_name_active_uq" ON "chains" USING btree (lower("name")) WHERE "chains"."archived_at" is null;--> statement-breakpoint
CREATE UNIQUE INDEX "our_stores_code_uq" ON "our_stores" USING btree ("code");--> statement-breakpoint
CREATE UNIQUE INDEX "store_assignments_store_active_uq" ON "store_assignments" USING btree ("store_id") WHERE "store_assignments"."archived_at" is null;--> statement-breakpoint
CREATE INDEX "store_assignments_operator_idx" ON "store_assignments" USING btree ("operator_id");--> statement-breakpoint
CREATE INDEX "stores_chain_idx" ON "stores" USING btree ("chain_id");--> statement-breakpoint
CREATE INDEX "stores_city_idx" ON "stores" USING btree ("city_id");--> statement-breakpoint
CREATE INDEX "stores_our_store_idx" ON "stores" USING btree ("our_store_id");--> statement-breakpoint
CREATE UNIQUE INDEX "categories_sap_code_uq" ON "categories" USING btree ("sap_code");--> statement-breakpoint
CREATE UNIQUE INDEX "skus_code_uq" ON "skus" USING btree ("code");--> statement-breakpoint
CREATE INDEX "skus_category_idx" ON "skus" USING btree ("category_id");--> statement-breakpoint
CREATE INDEX "skus_ean_idx" ON "skus" USING btree ("ean");--> statement-breakpoint
CREATE INDEX "basket_competitors_chain_idx" ON "basket_competitors" USING btree ("chain_id");--> statement-breakpoint
CREATE INDEX "basket_stores_store_idx" ON "basket_stores" USING btree ("store_id");--> statement-breakpoint
CREATE INDEX "basket_items_sku_idx" ON "basket_items" USING btree ("sku_id");--> statement-breakpoint
CREATE UNIQUE INDEX "basket_versions_basket_active_uq" ON "basket_versions" USING btree ("basket_id") WHERE "basket_versions"."status" = 'active';--> statement-breakpoint
CREATE INDEX "our_store_prices_store_idx" ON "our_store_prices" USING btree ("our_store_id");--> statement-breakpoint
CREATE INDEX "wave_competitors_chain_idx" ON "wave_competitors" USING btree ("chain_id");--> statement-breakpoint
CREATE INDEX "waves_week_idx" ON "waves" USING btree ("iso_year","number");--> statement-breakpoint
CREATE INDEX "waves_status_ends_idx" ON "waves" USING btree ("status","ends_at");--> statement-breakpoint
CREATE UNIQUE INDEX "task_locks_task_active_uq" ON "task_locks" USING btree ("task_id") WHERE "task_locks"."released_at" is null;--> statement-breakpoint
CREATE UNIQUE INDEX "task_locks_operator_active_uq" ON "task_locks" USING btree ("locked_by") WHERE "task_locks"."released_at" is null;--> statement-breakpoint
CREATE INDEX "task_locks_expires_active_idx" ON "task_locks" USING btree ("expires_at") WHERE "task_locks"."released_at" is null;--> statement-breakpoint
CREATE INDEX "task_locks_operator_locked_idx" ON "task_locks" USING btree ("locked_by","locked_at");--> statement-breakpoint
CREATE INDEX "tasks_wave_region_status_idx" ON "tasks" USING btree ("wave_id","region_id","status");--> statement-breakpoint
CREATE INDEX "tasks_operator_status_idx" ON "tasks" USING btree ("operator_id","status");--> statement-breakpoint
CREATE INDEX "tasks_store_idx" ON "tasks" USING btree ("store_id");--> statement-breakpoint
CREATE INDEX "task_rows_task_status_idx" ON "task_rows" USING btree ("task_id","status");--> statement-breakpoint
CREATE INDEX "task_rows_sku_store_idx" ON "task_rows" USING btree ("sku_id","store_id","created_at");--> statement-breakpoint
CREATE INDEX "task_rows_reviewed_by_idx" ON "task_rows" USING btree ("reviewed_by");--> statement-breakpoint
CREATE INDEX "row_events_row_created_idx" ON "row_events" USING btree ("row_id","created_at");--> statement-breakpoint
CREATE INDEX "row_events_actor_created_idx" ON "row_events" USING btree ("actor_id","created_at");--> statement-breakpoint
CREATE INDEX "row_events_action_created_idx" ON "row_events" USING btree ("action","created_at");--> statement-breakpoint
CREATE INDEX "photos_task_idx" ON "photos" USING btree ("task_id");--> statement-breakpoint
CREATE INDEX "photos_created_idx" ON "photos" USING btree ("created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "photos_operator_client_uq" ON "photos" USING btree ("operator_id","client_photo_id");--> statement-breakpoint
CREATE INDEX "row_photos_photo_idx" ON "row_photos" USING btree ("photo_id");--> statement-breakpoint
CREATE INDEX "idempotency_keys_expires_idx" ON "idempotency_keys" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "pi_snapshots_basket_idx" ON "pi_snapshots" USING btree ("basket_id","created_at");--> statement-breakpoint
CREATE INDEX "export_jobs_created_by_created_idx" ON "export_jobs" USING btree ("created_by","created_at");--> statement-breakpoint
CREATE INDEX "export_jobs_status_idx" ON "export_jobs" USING btree ("status");--> statement-breakpoint
CREATE INDEX "export_photo_link_opens_link_idx" ON "export_photo_link_opens" USING btree ("link_id","created_at");