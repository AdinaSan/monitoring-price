CREATE TABLE "scan_ean_bindings" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"ean" text NOT NULL,
	"chain_id" uuid NOT NULL,
	"region_id" uuid NOT NULL,
	"sku_id" uuid NOT NULL,
	"source_row_id" uuid,
	"bound_by" uuid,
	"bound_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "scan_ean_bindings_ean_chk" CHECK ("scan_ean_bindings"."ean" ~ '^([0-9]{8}|[0-9]{13})$')
);
--> statement-breakpoint
ALTER TABLE "scan_ean_bindings" ADD CONSTRAINT "scan_ean_bindings_chain_id_chains_id_fk" FOREIGN KEY ("chain_id") REFERENCES "public"."chains"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "scan_ean_bindings" ADD CONSTRAINT "scan_ean_bindings_region_id_regions_id_fk" FOREIGN KEY ("region_id") REFERENCES "public"."regions"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "scan_ean_bindings" ADD CONSTRAINT "scan_ean_bindings_sku_id_skus_id_fk" FOREIGN KEY ("sku_id") REFERENCES "public"."skus"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "scan_ean_bindings" ADD CONSTRAINT "scan_ean_bindings_source_row_id_task_rows_id_fk" FOREIGN KEY ("source_row_id") REFERENCES "public"."task_rows"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "scan_ean_bindings" ADD CONSTRAINT "scan_ean_bindings_bound_by_users_id_fk" FOREIGN KEY ("bound_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "scan_ean_bindings_key_uq" ON "scan_ean_bindings" USING btree ("ean","chain_id","region_id");--> statement-breakpoint
CREATE INDEX "scan_ean_bindings_sku_idx" ON "scan_ean_bindings" USING btree ("sku_id");