ALTER TYPE "public"."import_kind" ADD VALUE 'history_wave';--> statement-breakpoint
CREATE TABLE "history_wave_rows" (
	"history_wave_id" uuid NOT NULL,
	"sku_id" uuid NOT NULL,
	"chain_id" uuid NOT NULL,
	"our_price" numeric(14, 2),
	"sales_qty" numeric(14, 3) NOT NULL,
	"competitor_price" numeric(14, 2),
	CONSTRAINT "history_wave_rows_history_wave_id_sku_id_chain_id_pk" PRIMARY KEY("history_wave_id","sku_id","chain_id"),
	CONSTRAINT "history_wave_rows_prices_chk" CHECK (("history_wave_rows"."our_price" is null or "history_wave_rows"."our_price" > 0) and ("history_wave_rows"."competitor_price" is null or "history_wave_rows"."competitor_price" > 0) and "history_wave_rows"."sales_qty" >= 0)
);
--> statement-breakpoint
CREATE TABLE "history_waves" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" uuid,
	"basket_id" uuid NOT NULL,
	"region_id" uuid NOT NULL,
	"iso_year" smallint NOT NULL,
	"number" smallint NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"file_name" text NOT NULL,
	"import_session_id" uuid,
	"created_by" uuid NOT NULL,
	CONSTRAINT "history_waves_basket_region_week_uq" UNIQUE("basket_id","region_id","iso_year","number"),
	CONSTRAINT "history_waves_number_chk" CHECK ("history_waves"."number" between 1 and 53)
);
--> statement-breakpoint
ALTER TABLE "history_wave_rows" ADD CONSTRAINT "history_wave_rows_history_wave_id_history_waves_id_fk" FOREIGN KEY ("history_wave_id") REFERENCES "public"."history_waves"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "history_wave_rows" ADD CONSTRAINT "history_wave_rows_sku_id_skus_id_fk" FOREIGN KEY ("sku_id") REFERENCES "public"."skus"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "history_wave_rows" ADD CONSTRAINT "history_wave_rows_chain_id_chains_id_fk" FOREIGN KEY ("chain_id") REFERENCES "public"."chains"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "history_waves" ADD CONSTRAINT "history_waves_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "history_waves" ADD CONSTRAINT "history_waves_basket_id_baskets_id_fk" FOREIGN KEY ("basket_id") REFERENCES "public"."baskets"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "history_waves" ADD CONSTRAINT "history_waves_region_id_regions_id_fk" FOREIGN KEY ("region_id") REFERENCES "public"."regions"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "history_waves" ADD CONSTRAINT "history_waves_import_session_id_import_sessions_id_fk" FOREIGN KEY ("import_session_id") REFERENCES "public"."import_sessions"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "history_waves" ADD CONSTRAINT "history_waves_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "history_wave_rows_chain_idx" ON "history_wave_rows" USING btree ("chain_id");--> statement-breakpoint
CREATE INDEX "history_wave_rows_sku_idx" ON "history_wave_rows" USING btree ("sku_id");--> statement-breakpoint
CREATE INDEX "history_waves_basket_starts_idx" ON "history_waves" USING btree ("basket_id","starts_at");