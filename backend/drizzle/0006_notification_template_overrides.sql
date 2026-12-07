ALTER TYPE "public"."notification_event" ADD VALUE 'invite' BEFORE 'new_task';--> statement-breakpoint
ALTER TABLE "notification_templates" ALTER COLUMN "body_ru" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "notification_templates" ALTER COLUMN "body_uz" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "notification_templates" ALTER COLUMN "body_en" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "notification_templates" ADD COLUMN "button_ru" text;--> statement-breakpoint
ALTER TABLE "notification_templates" ADD COLUMN "button_uz" text;--> statement-breakpoint
ALTER TABLE "notification_templates" ADD COLUMN "button_en" text;