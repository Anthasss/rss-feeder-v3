ALTER TABLE "topic_runs" ADD COLUMN "notebook" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "topic_runs" ADD COLUMN "notebook_url" text DEFAULT '' NOT NULL;