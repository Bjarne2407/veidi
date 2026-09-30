ALTER TABLE "event" ADD COLUMN "offset_min" integer NOT NULL;--> statement-breakpoint
ALTER TABLE "event" ADD CONSTRAINT "event_offset_min_check" CHECK ("event"."offset_min" between -720 and 840);