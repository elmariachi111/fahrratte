CREATE TYPE "public"."surface" AS ENUM('paved', 'mixed', 'gravel', 'trail');--> statement-breakpoint
CREATE TYPE "public"."ride_visibility" AS ENUM('public', 'unlisted');--> statement-breakpoint
CREATE TABLE "passkey" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text,
	"public_key" text NOT NULL,
	"user_id" text NOT NULL,
	"credential_id" text NOT NULL,
	"counter" integer NOT NULL,
	"device_type" text NOT NULL,
	"backed_up" boolean NOT NULL,
	"transports" text,
	"created_at" timestamp,
	"aaguid" text
);
--> statement-breakpoint
CREATE TABLE "profiles" (
	"user_id" text PRIMARY KEY NOT NULL,
	"home_region" "region",
	"home_area" text,
	"pace" "pace",
	"bike_types" text[] DEFAULT '{}' NOT NULL,
	"languages" text[] DEFAULT '{}' NOT NULL,
	"looking_for" text[] DEFAULT '{}' NOT NULL,
	"visible_to_members" boolean DEFAULT false NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "rides" ADD COLUMN "meeting_lat" real;--> statement-breakpoint
ALTER TABLE "rides" ADD COLUMN "meeting_lng" real;--> statement-breakpoint
ALTER TABLE "rides" ADD COLUMN "surface" "surface" DEFAULT 'paved' NOT NULL;--> statement-breakpoint
ALTER TABLE "rides" ADD COLUMN "bike_types" text[] DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE "rides" ADD COLUMN "visibility" "ride_visibility" DEFAULT 'public' NOT NULL;--> statement-breakpoint
ALTER TABLE "rides" ADD COLUMN "invite_token" text;--> statement-breakpoint
ALTER TABLE "passkey" ADD CONSTRAINT "passkey_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "profiles" ADD CONSTRAINT "profiles_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "passkey_user_id_idx" ON "passkey" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "passkey_credential_id_idx" ON "passkey" USING btree ("credential_id");