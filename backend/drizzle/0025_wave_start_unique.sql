ALTER TABLE "waves" DROP CONSTRAINT "waves_basket_week_uq";--> statement-breakpoint
CREATE INDEX "waves_basket_week_idx" ON "waves" USING btree ("basket_id","iso_year","number");--> statement-breakpoint
ALTER TABLE "waves" ADD CONSTRAINT "waves_basket_start_uq" UNIQUE("basket_id","starts_at");