CREATE TABLE "bookings" (
	"id" serial PRIMARY KEY,
	"ticket_id" text NOT NULL UNIQUE,
	"customer_name" text NOT NULL,
	"phone" text NOT NULL,
	"area" text NOT NULL,
	"device" text NOT NULL,
	"service" text NOT NULL,
	"mode" text NOT NULL,
	"preferred_date" text NOT NULL,
	"time_slot" text NOT NULL,
	"notes" text DEFAULT '' NOT NULL,
	"estimated_quote" text DEFAULT '' NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"source" text DEFAULT 'website' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "quote_logs" (
	"id" serial PRIMARY KEY,
	"device" text NOT NULL,
	"services_json" text NOT NULL,
	"est_min_inr" integer NOT NULL,
	"est_max_inr" integer NOT NULL,
	"est_hours" integer NOT NULL,
	"speed_gain_pct" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "bookings_phone_idx" ON "bookings" ("phone");--> statement-breakpoint
CREATE INDEX "bookings_status_idx" ON "bookings" ("status");--> statement-breakpoint
CREATE INDEX "bookings_created_at_idx" ON "bookings" ("created_at");--> statement-breakpoint
CREATE INDEX "quote_logs_created_at_idx" ON "quote_logs" ("created_at");