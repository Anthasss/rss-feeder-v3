CREATE TYPE "public"."topic_method" AS ENUM('lda', 'lda_ga', 'full_llm');--> statement-breakpoint
CREATE TABLE "topic_runs" (
	"id" serial PRIMARY KEY NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"saran_count" integer NOT NULL,
	"num_topics" integer NOT NULL,
	"n_top_words" integer NOT NULL,
	"llm_model" text NOT NULL,
	"hyperparameters" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "topics" (
	"id" serial PRIMARY KEY NOT NULL,
	"run_id" integer NOT NULL,
	"method" "topic_method" NOT NULL,
	"topic_index" integer NOT NULL,
	"label" text NOT NULL,
	"interpretation" text NOT NULL,
	"keywords" text[] NOT NULL,
	"coherence_score" double precision,
	"doc_count" integer,
	CONSTRAINT "topics_run_id_method_topic_index_unique" UNIQUE("run_id","method","topic_index")
);
--> statement-breakpoint
ALTER TABLE "topics" ADD CONSTRAINT "topics_run_id_topic_runs_id_fk" FOREIGN KEY ("run_id") REFERENCES "public"."topic_runs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "topic_runs_created_at_idx" ON "topic_runs" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "topics_run_id_idx" ON "topics" USING btree ("run_id");--> statement-breakpoint
CREATE INDEX "topics_method_idx" ON "topics" USING btree ("method");