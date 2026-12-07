CREATE TYPE "public"."import_kind" AS ENUM('sku_catalog', 'basket_version');--> statement-breakpoint
CREATE TYPE "public"."import_row_action" AS ENUM('create', 'update', 'unchanged', 'invalid');--> statement-breakpoint
CREATE TYPE "public"."import_status" AS ENUM('draft', 'applied', 'discarded', 'expired');--> statement-breakpoint
CREATE TABLE "import_session_rows" (
	"session_id" uuid NOT NULL,
	"row_number" integer NOT NULL,
	"key" text,
	"action" "import_row_action" NOT NULL,
	"has_errors" boolean NOT NULL,
	"has_warnings" boolean NOT NULL,
	"values" jsonb NOT NULL,
	"issues" jsonb NOT NULL,
	CONSTRAINT "import_session_rows_session_id_row_number_pk" PRIMARY KEY("session_id","row_number"),
	CONSTRAINT "import_session_rows_row_number_chk" CHECK ("import_session_rows"."row_number" > 0)
);
--> statement-breakpoint
CREATE TABLE "import_sessions" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" uuid,
	"kind" "import_kind" NOT NULL,
	"status" "import_status" DEFAULT 'draft' NOT NULL,
	"basket_id" uuid,
	"base_version_id" uuid,
	"file_name" text NOT NULL,
	"file_size" integer NOT NULL,
	"sheet_name" text NOT NULL,
	"summary" jsonb NOT NULL,
	"details" jsonb,
	"result" jsonb,
	"result_version_id" uuid,
	"created_by" uuid NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"applied_at" timestamp with time zone,
	"applied_by" uuid,
	"discarded_at" timestamp with time zone,
	CONSTRAINT "import_sessions_basket_chk" CHECK (("import_sessions"."kind" = 'basket_version') = ("import_sessions"."basket_id" is not null)),
	CONSTRAINT "import_sessions_file_size_chk" CHECK ("import_sessions"."file_size" >= 0)
);
--> statement-breakpoint
ALTER TABLE "import_session_rows" ADD CONSTRAINT "import_session_rows_session_id_import_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."import_sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "import_sessions" ADD CONSTRAINT "import_sessions_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "import_sessions" ADD CONSTRAINT "import_sessions_basket_id_baskets_id_fk" FOREIGN KEY ("basket_id") REFERENCES "public"."baskets"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "import_sessions" ADD CONSTRAINT "import_sessions_base_version_id_basket_versions_id_fk" FOREIGN KEY ("base_version_id") REFERENCES "public"."basket_versions"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "import_sessions" ADD CONSTRAINT "import_sessions_result_version_id_basket_versions_id_fk" FOREIGN KEY ("result_version_id") REFERENCES "public"."basket_versions"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "import_sessions" ADD CONSTRAINT "import_sessions_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "import_sessions" ADD CONSTRAINT "import_sessions_applied_by_users_id_fk" FOREIGN KEY ("applied_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "import_session_rows_errors_idx" ON "import_session_rows" USING btree ("session_id","row_number") WHERE "import_session_rows"."has_errors";--> statement-breakpoint
CREATE INDEX "import_session_rows_warnings_idx" ON "import_session_rows" USING btree ("session_id","row_number") WHERE "import_session_rows"."has_warnings";--> statement-breakpoint
CREATE INDEX "import_sessions_kind_created_idx" ON "import_sessions" USING btree ("kind","created_at");--> statement-breakpoint
CREATE INDEX "import_sessions_basket_idx" ON "import_sessions" USING btree ("basket_id");--> statement-breakpoint
CREATE INDEX "import_sessions_expires_idx" ON "import_sessions" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "import_sessions_result_version_idx" ON "import_sessions" USING btree ("result_version_id");