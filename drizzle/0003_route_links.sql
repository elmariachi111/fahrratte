ALTER TABLE "rides" ADD COLUMN "route_url" text;--> statement-breakpoint
ALTER TABLE "routes" ADD COLUMN "description" text DEFAULT '' NOT NULL;