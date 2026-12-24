ALTER TYPE "public"."assignment_kind" ADD VALUE 'basket' BEFORE 'self_picked';--> statement-breakpoint
ALTER TYPE "public"."basket_frequency" ADD VALUE 'once' BEFORE 'week';--> statement-breakpoint
CREATE TABLE "basket_operators" (
	"basket_id" uuid NOT NULL,
	"operator_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	CONSTRAINT "basket_operators_basket_id_operator_id_pk" PRIMARY KEY("basket_id","operator_id")
);
--> statement-breakpoint
ALTER TABLE "basket_schedules" ADD COLUMN "start_date" date;--> statement-breakpoint
ALTER TABLE "basket_operators" ADD CONSTRAINT "basket_operators_basket_id_baskets_id_fk" FOREIGN KEY ("basket_id") REFERENCES "public"."baskets"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "basket_operators" ADD CONSTRAINT "basket_operators_operator_id_users_id_fk" FOREIGN KEY ("operator_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "basket_operators" ADD CONSTRAINT "basket_operators_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "basket_operators_operator_idx" ON "basket_operators" USING btree ("operator_id");--> statement-breakpoint
ALTER TABLE "basket_schedules" ADD CONSTRAINT "basket_schedules_once_date_chk" CHECK ("basket_schedules"."frequency"::text <> 'once' or "basket_schedules"."start_date" is not null);