CREATE TYPE "public"."title_language" AS ENUM('indonesian', 'english', 'original');--> statement-breakpoint
CREATE TABLE "similarity_runs" (
	"id" serial PRIMARY KEY NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"notebook" text NOT NULL,
	"notebook_version" text NOT NULL,
	"topic_run_id" integer NOT NULL,
	"method" "topic_method" NOT NULL,
	"title_language" "title_language" NOT NULL,
	"k_top" integer NOT NULL,
	"topic_priors" jsonb NOT NULL,
	"params" jsonb NOT NULL,
	"metrics" jsonb NOT NULL,
	"config_hash" text,
	"notes" text
);
--> statement-breakpoint
ALTER TABLE "similarity_runs" ADD CONSTRAINT "similarity_runs_topic_run_id_topic_runs_id_fk" FOREIGN KEY ("topic_run_id") REFERENCES "public"."topic_runs"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "similarity_runs_created_at_idx" ON "similarity_runs" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "similarity_runs_topic_run_id_idx" ON "similarity_runs" USING btree ("topic_run_id");