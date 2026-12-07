CREATE TYPE "public"."reserve_mode" AS ENUM('full', 'missing_only');--> statement-breakpoint
CREATE TYPE "public"."store_role" AS ENUM('primary', 'reserve');--> statement-breakpoint
ALTER TABLE "stores" ADD COLUMN "role" "store_role" DEFAULT 'primary' NOT NULL;--> statement-breakpoint
ALTER TABLE "stores" ADD COLUMN "reserve_mode" "reserve_mode";--> statement-breakpoint
ALTER TABLE "stores" ADD CONSTRAINT "stores_reserve_mode_chk" CHECK (("stores"."role" = 'reserve') = ("stores"."reserve_mode" is not null));