CREATE TYPE "public"."basket_composition" AS ENUM('file', 'set', 'list');--> statement-breakpoint
CREATE TYPE "public"."basket_kind" AS ENUM('regular', 'once');--> statement-breakpoint
CREATE TYPE "public"."sku_set" AS ENUM('kvi', 'skvi', 'top', 'first_price');--> statement-breakpoint
CREATE TABLE "sku_sales" (
	"sku_id" uuid PRIMARY KEY NOT NULL,
	"sales_qty" numeric(14, 3) NOT NULL,
	"purchase_price" numeric(14, 4),
	"period_from" date,
	"period_to" date,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" uuid,
	CONSTRAINT "sku_sales_qty_chk" CHECK ("sku_sales"."sales_qty" >= 0)
);
--> statement-breakpoint
CREATE TABLE "sku_store_prices" (
	"our_store_id" uuid NOT NULL,
	"sku_id" uuid NOT NULL,
	"price" integer NOT NULL,
	"regular_price" integer,
	"promo_until" date,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" uuid,
	CONSTRAINT "sku_store_prices_our_store_id_sku_id_pk" PRIMARY KEY("our_store_id","sku_id"),
	CONSTRAINT "sku_store_prices_price_chk" CHECK ("sku_store_prices"."price" > 0 and ("sku_store_prices"."regular_price" is null or "sku_store_prices"."regular_price" > 0))
);
--> statement-breakpoint
CREATE TABLE "basket_skus" (
	"basket_id" uuid NOT NULL,
	"sku_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "basket_skus_basket_id_sku_id_pk" PRIMARY KEY("basket_id","sku_id")
);
--> statement-breakpoint
ALTER TABLE "chains" ADD COLUMN "prices_differ" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "skus" ADD COLUMN "sets" "sku_set"[] DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE "baskets" ADD COLUMN "kind" "basket_kind" DEFAULT 'regular' NOT NULL;--> statement-breakpoint
ALTER TABLE "baskets" ADD COLUMN "composition" "basket_composition" DEFAULT 'file' NOT NULL;--> statement-breakpoint
ALTER TABLE "baskets" ADD COLUMN "set_code" "sku_set";--> statement-breakpoint
ALTER TABLE "sku_sales" ADD CONSTRAINT "sku_sales_sku_id_skus_id_fk" FOREIGN KEY ("sku_id") REFERENCES "public"."skus"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sku_sales" ADD CONSTRAINT "sku_sales_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sku_store_prices" ADD CONSTRAINT "sku_store_prices_our_store_id_our_stores_id_fk" FOREIGN KEY ("our_store_id") REFERENCES "public"."our_stores"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sku_store_prices" ADD CONSTRAINT "sku_store_prices_sku_id_skus_id_fk" FOREIGN KEY ("sku_id") REFERENCES "public"."skus"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sku_store_prices" ADD CONSTRAINT "sku_store_prices_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "basket_skus" ADD CONSTRAINT "basket_skus_basket_id_baskets_id_fk" FOREIGN KEY ("basket_id") REFERENCES "public"."baskets"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "basket_skus" ADD CONSTRAINT "basket_skus_sku_id_skus_id_fk" FOREIGN KEY ("sku_id") REFERENCES "public"."skus"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "sku_store_prices_sku_idx" ON "sku_store_prices" USING btree ("sku_id");--> statement-breakpoint
CREATE INDEX "basket_skus_sku_idx" ON "basket_skus" USING btree ("sku_id");--> statement-breakpoint
CREATE INDEX "skus_sets_idx" ON "skus" USING gin ("sets");--> statement-breakpoint
ALTER TABLE "baskets" ADD CONSTRAINT "baskets_set_code_chk" CHECK (("baskets"."composition" = 'set') = ("baskets"."set_code" is not null));