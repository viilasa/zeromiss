ALTER TABLE "leads" ADD COLUMN "timeline_months" smallint;--> statement-breakpoint
ALTER TABLE "leads" ADD COLUMN "wants_viewing" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "leads" ADD COLUMN "handoff_summary" text;--> statement-breakpoint
ALTER TABLE "leads" ADD COLUMN "handoff_reason" text;--> statement-breakpoint
ALTER TABLE "leads" ADD COLUMN "handed_off_at" timestamp with time zone;