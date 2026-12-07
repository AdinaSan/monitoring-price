CREATE TABLE "basket_region_stores" (
	"basket_id" uuid NOT NULL,
	"region_id" uuid NOT NULL,
	"our_store_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	CONSTRAINT "basket_region_stores_basket_id_region_id_pk" PRIMARY KEY("basket_id","region_id")
);
--> statement-breakpoint
ALTER TABLE "basket_region_stores" ADD CONSTRAINT "basket_region_stores_basket_id_baskets_id_fk" FOREIGN KEY ("basket_id") REFERENCES "public"."baskets"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "basket_region_stores" ADD CONSTRAINT "basket_region_stores_region_id_regions_id_fk" FOREIGN KEY ("region_id") REFERENCES "public"."regions"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "basket_region_stores" ADD CONSTRAINT "basket_region_stores_our_store_id_our_stores_id_fk" FOREIGN KEY ("our_store_id") REFERENCES "public"."our_stores"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "basket_region_stores" ADD CONSTRAINT "basket_region_stores_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "basket_region_stores_our_store_idx" ON "basket_region_stores" USING btree ("our_store_id");